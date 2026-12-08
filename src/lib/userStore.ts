import crypto from 'crypto';
import { connectToDatabase } from './mongodb';
import { UserModel, IUser } from './models/User';
import { CreatorModel } from './models/Creator';
import { SessionModel } from './models/Session';
import { UserAccount, UserRole, Creator } from '../types';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  role: UserRole;
  avatar?: string;
  handle?: string;
  companyName?: string;
  specialization?: string;
  location?: string;
  tools?: string[];
  hourlyRate?: number;
  bio?: string;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MemorySessionRecord {
  userId: string;
  expiresAtMs: number;
  revoked?: boolean;
}

const DEFAULT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Persist in-memory user and session fallback maps across Next.js route bundles / HMR on globalThis
declare global {
  // eslint-disable-next-line no-var
  var gencraftMemoryUsers: Map<string, StoredUser> | undefined;
  // eslint-disable-next-line no-var
  var gencraftActiveSessions: Map<string, MemorySessionRecord> | undefined;
}

const memoryUsers: Map<string, StoredUser> =
  globalThis.gencraftMemoryUsers ?? (globalThis.gencraftMemoryUsers = new Map<string, StoredUser>());
const activeSessions: Map<string, MemorySessionRecord> =
  globalThis.gencraftActiveSessions ?? (globalThis.gencraftActiveSessions = new Map<string, MemorySessionRecord>()); // tokenHash -> { userId, expiresAtMs }

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function legacyHmacPassword(password: string, salt: string): string {
  return crypto.createHmac('sha256', salt).update(password).digest('hex');
}

// Password hashing using Node built-in scrypt KDF (N=16384, r=8, p=1) with per-user salt
export function hashPassword(password: string, salt: string): string {
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${derived.toString('hex')}`;
}

export function verifyPassword(password: string, salt: string, storedHash: string): { valid: boolean; needsRehash: boolean } {
  if (!storedHash || !salt) return { valid: false, needsRehash: false };

  if (storedHash.startsWith('scrypt$')) {
    const expectedHex = storedHash.slice('scrypt$'.length);
    const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expectedBuf.length) return { valid: false, needsRehash: false };
    return { valid: crypto.timingSafeEqual(derived, expectedBuf), needsRehash: false };
  }

  // Backward-compatible constant-time verification for legacy HMAC-SHA256 hashes
  const legacyComputed = Buffer.from(legacyHmacPassword(password, salt), 'hex');
  const legacyStored = Buffer.from(storedHash, 'hex');
  if (legacyComputed.length !== legacyStored.length) return { valid: false, needsRehash: false };
  const valid = crypto.timingSafeEqual(legacyComputed, legacyStored);
  return { valid, needsRehash: valid };
}

export function generateSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function generateSessionToken(userId: string, ttlMs = DEFAULT_SESSION_TTL_MS): string {
  const token = `gencraft_sess_${crypto.randomBytes(24).toString('hex')}`;
  const tokenHash = hashSessionToken(token);
  const expiresAtMs = Date.now() + ttlMs;
  activeSessions.set(tokenHash, { userId, expiresAtMs });
  return token;
}

export async function generateSessionTokenAsync(userId: string, ttlMs = DEFAULT_SESSION_TTL_MS): Promise<string> {
  const token = generateSessionToken(userId, ttlMs);
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + ttlMs);

  try {
    const conn = await connectToDatabase();
    if (conn) {
      await SessionModel.create({
        tokenHash,
        userId,
        expiresAt,
      });
    }
  } catch (err) {
    console.warn('MongoDB session persist warning (memory fallback retained):', err);
  }

  return token;
}

export function getSessionUserId(token: string): string | undefined {
  const tokenHash = hashSessionToken(token);
  const rec = activeSessions.get(tokenHash);
  if (!rec || rec.revoked || rec.expiresAtMs <= Date.now()) {
    if (rec && rec.expiresAtMs <= Date.now()) activeSessions.delete(tokenHash);
    return undefined;
  }
  return rec.userId;
}

export async function getSessionUserIdAsync(token: string): Promise<string | undefined> {
  if (!token || typeof token !== 'string') return undefined;
  const tokenHash = hashSessionToken(token);

  try {
    const conn = await connectToDatabase();
    if (conn) {
      const dbSess = await SessionModel.findOne({ tokenHash }).lean();
      if (dbSess) {
        if (dbSess.revokedAt || new Date(dbSess.expiresAt).getTime() <= Date.now()) {
          activeSessions.delete(tokenHash);
          return undefined;
        }
        activeSessions.set(tokenHash, {
          userId: dbSess.userId,
          expiresAtMs: new Date(dbSess.expiresAt).getTime(),
        });
        return dbSess.userId;
      }
      const memFallback = getSessionUserId(token);
      if (memFallback) return memFallback;
      return undefined;
    }
  } catch (err) {
    console.warn('MongoDB session lookup warning:', err);
  }

  return getSessionUserId(token);
}

export function invalidateSession(token: string): void {
  const tokenHash = hashSessionToken(token);
  activeSessions.set(tokenHash, { userId: '', expiresAtMs: 0, revoked: true });
  activeSessions.delete(tokenHash);
}

export async function invalidateSessionAsync(token: string): Promise<void> {
  if (!token) return;
  const tokenHash = hashSessionToken(token);
  activeSessions.delete(tokenHash);

  try {
    const conn = await connectToDatabase();
    if (conn) {
      await SessionModel.updateOne(
        { tokenHash },
        { $set: { revokedAt: new Date() } }
      );
    }
  } catch (err) {
    console.warn('MongoDB session revoke warning:', err);
  }
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  Array.from(activeSessions.entries()).forEach(([hash, rec]) => {
    if (rec.userId === userId) activeSessions.delete(hash);
  });
  try {
    const conn = await connectToDatabase();
    if (conn) {
      await SessionModel.updateMany(
        { userId, revokedAt: { $exists: false } },
        { $set: { revokedAt: new Date() } }
      );
    }
  } catch (err) {
    console.warn('MongoDB revokeAllUserSessions warning:', err);
  }
}

// Normalize email
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// RFC-compliant email format check
export function isValidEmailFormat(email: string): boolean {
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
  return emailRegex.test(email.trim());
}

// Password strength policy
export function validatePasswordPolicy(password: string): { valid: boolean; reason?: string } {
  if (!password || password.length < 6) {
    return { valid: false, reason: 'Password must be at least 6 characters long.' };
  }
  return { valid: true };
}

// Initialize default seed users in memory
function ensureSeedUsers() {
  if (memoryUsers.size === 0) {
    const salt1 = generateSalt();
    memoryUsers.set('campaigns@kaveristudios.in', {
      id: 'user-brand-kaveri',
      name: 'Kaveri Creative Studios',
      email: 'campaigns@kaveristudios.in',
      passwordHash: hashPassword('GenCraft@2026', salt1),
      salt: salt1,
      role: 'brand',
      avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=120&q=80',
      handle: '@kaveri_studios',
      companyName: 'Kaveri Creative Studios (Bengaluru & Delhi)',
      isVerified: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const salt2 = generateSalt();
    memoryUsers.set('karthik@karthiksubramanian.ai', {
      id: 'creator-1',
      name: 'Karthik Subramanian',
      email: 'karthik@karthiksubramanian.ai',
      passwordHash: hashPassword('GenCraft@2026', salt2),
      salt: salt2,
      role: 'creator',
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=KarthikSubramanian&gender=male&hairColor=000000&facialHairProbability=60&accessoriesProbability=20',
      handle: '@karthik.reels',
      specialization: 'Automotive & Tech Reels Creator',
      hourlyRate: 12500,
      location: 'Bengaluru, Karnataka',
      tools: ['Instagram Reels', 'Premiere Pro', 'Sony Alpha 4K', 'Sound Design'],
      isVerified: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }
}

// Register a new user
export async function registerUser(params: {
  id?: string;
  name: string;
  email: string;
  password: string;
  confirmPassword?: string;
  role: UserRole;
  avatar?: string;
  handle?: string;
  companyName?: string;
  specialization?: string;
  location?: string;
  tools?: string[];
  hourlyRate?: number;
  bio?: string;
}): Promise<{ success: boolean; user?: UserAccount; token?: string; error?: string }> {
  ensureSeedUsers();

  const { name, email, password, confirmPassword, role } = params;

  // 1. Validation
  if (!name || !name.trim()) {
    return { success: false, error: 'Name is required.' };
  }

  if (!email || !isValidEmailFormat(email)) {
    return { success: false, error: 'A valid email address is required.' };
  }

  if (role !== 'creator' && role !== 'brand') {
    return { success: false, error: 'Invalid account role. Allowed registration roles are "creator" or "brand".' };
  }

  const passCheck = validatePasswordPolicy(password);
  if (!passCheck.valid) {
    return { success: false, error: passCheck.reason };
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    return { success: false, error: 'Passwords do not match. Please verify your password confirmation.' };
  }

  const normEmail = normalizeEmail(email);

  // 2. Duplicate Check
  const existingMemory = memoryUsers.get(normEmail);
  if (existingMemory) {
    return { success: false, error: 'An account with this email address already exists.' };
  }

  try {
    const isConnected = await connectToDatabase();
    if (isConnected) {
      const existingDb = await UserModel.findOne({ email: normEmail });
      if (existingDb) {
        return { success: false, error: 'An account with this email address already exists.' };
      }
    }
  } catch (err) {
    // Continue with in-memory store
  }

  // 3. Create Account
  const salt = generateSalt();
  const passwordHash = hashPassword(password, salt);
  const userId = params.id?.trim() || `user-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();

  const defaultAvatar = params.avatar || `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(name)}`;
  const cleanHandle = params.handle?.trim() || `@${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

  const stored: StoredUser = {
    id: userId,
    name: name.trim(),
    email: normEmail,
    passwordHash,
    salt,
    role,
    avatar: defaultAvatar,
    handle: cleanHandle,
    companyName: role === 'brand' ? (params.companyName || `${name} Studios`) : undefined,
    specialization: role === 'creator' ? (params.specialization || 'Instagram Content Creator') : undefined,
    location: params.location || 'India',
    tools: params.tools || (role === 'creator' ? ['Instagram Reels', 'Instagram Stories', 'UGC Video'] : undefined),
    hourlyRate: params.hourlyRate || (role === 'creator' ? 9500 : undefined),
    bio: params.bio,
    isVerified: true,
    createdAt: now,
    updatedAt: now,
  };

  memoryUsers.set(normEmail, stored);

  // Persist to MongoDB if connected
  try {
    const isConnected = await connectToDatabase();
    if (isConnected) {
      await UserModel.create({
        ...stored,
        createdAt: new Date(now),
        updatedAt: new Date(now),
      });

      if (role === 'creator') {
        await CreatorModel.findOneAndUpdate(
          { id: stored.id },
          {
            id: stored.id,
            name: stored.name,
            handle: stored.handle || `@${stored.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}.ai`,
            avatar: stored.avatar || defaultAvatar,
            specialization: stored.specialization || 'Instagram Reels & UGC Creator',
            bio: stored.bio || 'Instagram content creator crafting Reels, Carousels, and authentic brand collaborations.',
            location: stored.location || 'Bengaluru, India',
            languages: ['English'],
            skills: ['Instagram Reels', 'Brand Storytelling'],
            tools: stored.tools || ['Instagram Reels', 'Instagram Stories'],
            hourlyRate: stored.hourlyRate || 9500,
            avgTurnaround: '48 Hours',
            availability: true,
            availableNow: true,
            isVerified: false,
            rating: 5.0,
            reviewCount: 0,
            completedProjects: 0,
            portfolio: [],
            isUserCreated: true,
            createdAt: new Date(now),
            updatedAt: new Date(now),
          },
          { upsert: true, new: true }
        );
      }
    }
  } catch (err) {
    console.warn('MongoDB user/creator create fallback to memory:', err);
  }

  const userAccount: UserAccount = {
    id: stored.id,
    name: stored.name,
    email: stored.email,
    role: stored.role,
    avatar: stored.avatar || defaultAvatar,
    handle: stored.handle || cleanHandle,
    companyName: stored.companyName,
    specialization: stored.specialization,
    location: stored.location,
    tools: stored.tools,
    hourlyRate: stored.hourlyRate,
    bio: stored.bio,
    isVerified: stored.isVerified,
  };

  const token = await generateSessionTokenAsync(stored.id);
  return { success: true, user: userAccount, token };
}

// Authenticate user with email and password
export async function loginUser(
  email: string,
  password: string
): Promise<{ success: boolean; user?: UserAccount; token?: string; error?: string }> {
  ensureSeedUsers();

  if (!email || !password) {
    return { success: false, error: 'Email and password are required.' };
  }

  const normEmail = normalizeEmail(email);

  let stored = memoryUsers.get(normEmail);

  if (!stored) {
    try {
      const isConnected = await connectToDatabase();
      if (isConnected) {
        const dbUser = await UserModel.findOne({ email: normEmail });
        if (dbUser) {
          stored = {
            id: dbUser.id,
            name: dbUser.name,
            email: dbUser.email,
            passwordHash: dbUser.passwordHash,
            salt: dbUser.salt,
            role: dbUser.role,
            avatar: dbUser.avatar,
            handle: dbUser.handle,
            companyName: dbUser.companyName,
            specialization: dbUser.specialization,
            location: dbUser.location,
            tools: dbUser.tools,
            hourlyRate: dbUser.hourlyRate,
            bio: dbUser.bio,
            isVerified: dbUser.isVerified,
            createdAt: dbUser.createdAt.toISOString(),
            updatedAt: dbUser.updatedAt.toISOString(),
          };
          memoryUsers.set(normEmail, stored);
        }
      }
    } catch (err) {
      console.warn('MongoDB user lookup fallback to memory:', err);
    }
  }

  if (!stored) {
    return { success: false, error: 'Invalid email or password. Please check your credentials.' };
  }

  const pwCheck = verifyPassword(password, stored.salt, stored.passwordHash);
  if (!pwCheck.valid) {
    return { success: false, error: 'Invalid email or password. Please check your credentials.' };
  }

  // Transparently upgrade legacy HMAC-SHA256 hash to scrypt on successful login
  if (pwCheck.needsRehash) {
    const newSalt = generateSalt();
    const newHash = hashPassword(password, newSalt);
    stored.salt = newSalt;
    stored.passwordHash = newHash;
    memoryUsers.set(normEmail, stored);
    try {
      const isConnected = await connectToDatabase();
      if (isConnected) {
        await UserModel.updateOne(
          { id: stored.id },
          { $set: { passwordHash: newHash, salt: newSalt, updatedAt: new Date() } }
        );
      }
    } catch {}
  }

  const userAccount: UserAccount = {
    id: stored.id,
    name: stored.name,
    email: stored.email,
    role: stored.role,
    avatar: stored.avatar || `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(stored.name)}`,
    handle: stored.handle || `@${stored.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
    companyName: stored.companyName,
    specialization: stored.specialization,
    location: stored.location,
    tools: stored.tools,
    hourlyRate: stored.hourlyRate,
    bio: stored.bio,
    isVerified: stored.isVerified,
  };

  const token = await generateSessionTokenAsync(stored.id);
  return { success: true, user: userAccount, token };
}

// Find user by ID (synchronous from memory)
export function getUserById(id: string): UserAccount | undefined {
  const usersList = Array.from(memoryUsers.values());
  for (const stored of usersList) {
    if (stored.id === id) {
      return {
        id: stored.id,
        name: stored.name,
        email: stored.email,
        role: stored.role,
        avatar: stored.avatar || `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(stored.name)}`,
        handle: stored.handle || `@${stored.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        companyName: stored.companyName,
        specialization: stored.specialization,
        location: stored.location,
        tools: stored.tools,
        hourlyRate: stored.hourlyRate,
        bio: stored.bio,
        isVerified: stored.isVerified,
      };
    }
  }
  return undefined;
}

// Find user by ID asynchronously with MongoDB query fallback
export async function getUserByIdAsync(id: string): Promise<UserAccount | undefined> {
  const cached = getUserById(id);
  if (cached) return cached;

  try {
    const isConnected = await connectToDatabase();
    if (isConnected) {
      const dbUser = await UserModel.findOne({ id }).lean();
      if (dbUser) {
        const stored: StoredUser = {
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
          passwordHash: dbUser.passwordHash,
          salt: dbUser.salt,
          role: dbUser.role as UserRole,
          avatar: dbUser.avatar,
          handle: dbUser.handle,
          companyName: dbUser.companyName,
          specialization: dbUser.specialization,
          location: dbUser.location,
          tools: dbUser.tools,
          hourlyRate: dbUser.hourlyRate,
          bio: dbUser.bio,
          isVerified: dbUser.isVerified,
          createdAt: dbUser.createdAt ? new Date(dbUser.createdAt).toISOString() : new Date().toISOString(),
          updatedAt: dbUser.updatedAt ? new Date(dbUser.updatedAt).toISOString() : new Date().toISOString(),
        };
        memoryUsers.set(stored.email, stored);
        return {
          id: stored.id,
          name: stored.name,
          email: stored.email,
          role: stored.role,
          avatar: stored.avatar || `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(stored.name)}`,
          handle: stored.handle || `@${stored.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
          companyName: stored.companyName,
          specialization: stored.specialization,
          location: stored.location,
          tools: stored.tools,
          hourlyRate: stored.hourlyRate,
          bio: stored.bio,
          isVerified: stored.isVerified,
        };
      }
    }
  } catch (err) {
    console.warn('MongoDB getUserByIdAsync fallback warning:', err);
  }

  return undefined;
}
