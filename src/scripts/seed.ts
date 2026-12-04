import { connectToDatabase } from '../lib/mongodb';
import { CreatorModel } from '../lib/models/Creator';
import { BriefModel } from '../lib/models/Brief';
import { MatchResultModel } from '../lib/models/MatchResult';
import { EngagementModel } from '../lib/models/Engagement';
import { DeliverableVersionModel } from '../lib/models/DeliverableVersion';
import { VersionFeedbackModel } from '../lib/models/VersionFeedback';
import { DeliveryCheckModel } from '../lib/models/DeliveryCheck';
import { AuditLogModel } from '../lib/models/AuditLog';
import { computeCreatorMatch } from '../lib/matching';
import { MOCK_CREATORS, INITIAL_BRIEFS } from '../data/mockData';
import { demoContactedEngagement } from '../lib/engagementStore';

export const SEED_CREATORS = MOCK_CREATORS;
export const SEED_BRIEFS = INITIAL_BRIEFS.slice(0, 2).map((b) => ({
  ...b,
  createdAt: b.createdAt && !Number.isNaN(Date.parse(b.createdAt)) ? new Date(b.createdAt) : new Date(),
}));

export async function seedDatabase() {
  console.log('Connecting to database for seeding...');
  const conn = await connectToDatabase();
  
  if (!conn) {
    console.warn('Database connection unavailable. Seeding skipped; app will rely on runtime seed objects.');
    return;
  }

  try {
    // 1. Clear existing seed collections
    await CreatorModel.deleteMany({});
    await BriefModel.deleteMany({});
    await MatchResultModel.deleteMany({});
    await EngagementModel.deleteMany({});
    await DeliverableVersionModel.deleteMany({});
    await VersionFeedbackModel.deleteMany({});
    await DeliveryCheckModel.deleteMany({});
    await AuditLogModel.deleteMany({});

    console.log('Cleared existing collections.');

    // 2. Insert Creators
    const createdCreators = await CreatorModel.insertMany(MOCK_CREATORS);
    console.log(`Successfully seeded ${createdCreators.length} Creators.`);

    // 3. Insert Briefs
    const createdBriefs = await BriefModel.insertMany(SEED_BRIEFS);
    console.log(`Successfully seeded ${createdBriefs.length} Briefs.`);

    // 4. Precompute & Insert Match Results for NovaPhone demo brief
    const demoBrief: any = createdBriefs[0];
    if (demoBrief) {
      const matchRecords = MOCK_CREATORS.map(creator => {
        const match = computeCreatorMatch(demoBrief as any, creator as any);
        return {
          briefId: demoBrief.id,
          creatorId: creator.id,
          semanticScore: match.categories.semanticScore,
          skillScore: match.categories.skillScore,
          toolScore: match.categories.toolScore,
          contentTypeScore: match.categories.contentTypeScore,
          formatScore: match.categories.formatScore,
          commercialScore: match.categories.commercialScore,
          experienceScore: match.categories.experienceScore,
          finalScore: match.finalScore,
          reasons: match.reasons,
        };
      });

      await MatchResultModel.insertMany(matchRecords);
      console.log(`Precomputed ${matchRecords.length} MatchResult records for NovaPhone Demo Brief.`);
    }

    // 5. Seed Pre-configured Round 2 Engagement with Version History & Delivery Checks
    const seedEngagementId = 'eng-demo-kaveri-novaphone';
    await EngagementModel.create({
      id: seedEngagementId,
      briefId: 'brief-novaphone-demo',
      brandId: 'user-brand-kaveri',
      brandName: 'Kaveri Creative Studios',
      brandAvatar: 'https://api.dicebear.com/7.x/identicon/svg?seed=KaveriStudios',
      creatorId: 'creator-1',
      creatorName: 'Karthik Subramanian',
      creatorAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=KarthikSubramanian&gender=male&hairColor=000000&facialHairProbability=60&accessoriesProbability=20',
      projectTitle: 'NovaPhone 15s Vertical Launch Reel (9:16)',
      proposedBudget: '₹6,50,000',
      status: 'FINAL_REVIEW',
      licensingStatus: 'COMPATIBLE',
      message: 'Direct creator collaboration for 15s 9:16 Instagram launch Reel with Paid Partnership & whitelisting rights.',
      milestones: [
        { title: 'Storyboard & Rough Reel V1 Delivery', amount: '₹3,25,000', status: 'In Escrow' },
        { title: 'Final 9:16 Reel, Story Frames & Usage Rights', amount: '₹3,25,000', status: 'Pending' }
      ],
      agreedTerms: {
        confirmedBudget: '₹6,50,000',
        confirmedDeadline: '3 Days',
        maxRevisionRounds: 2,
        licensingTerms: {
          commercialScope: 'Full Buyout',
          territory: 'Worldwide',
          durationMonths: 12,
          channels: ['Paid Advertising', 'Organic Social', 'Digital / Web'],
          exclusivity: 'Category Exclusive',
          derivativeRights: true,
        },
        scopeSummary: '15-second vertical 9:16 master cut with full worldwide commercial buyout rights.'
      },
      currentVersionNumber: 2,
      maxRevisions: 2,
      revisionsUsed: 1,
      createdAt: new Date(Date.now() - 3600 * 1000 * 24),
      updatedAt: new Date(),
    });

    // 5b. Seed Pending CONTACTED Proposal for Creator Workspace decision test
    await EngagementModel.create({
      id: demoContactedEngagement.id,
      briefId: demoContactedEngagement.briefId,
      brandId: demoContactedEngagement.brandId,
      brandName: demoContactedEngagement.brandName,
      brandAvatar: demoContactedEngagement.brandAvatar,
      creatorId: demoContactedEngagement.creatorId,
      creatorName: demoContactedEngagement.creatorName,
      creatorAvatar: demoContactedEngagement.creatorAvatar,
      projectTitle: demoContactedEngagement.projectTitle,
      proposedBudget: demoContactedEngagement.proposedBudget,
      status: demoContactedEngagement.status,
      licensingStatus: demoContactedEngagement.licensingStatus,
      message: demoContactedEngagement.message,
      milestones: demoContactedEngagement.milestones,
      agreedTerms: demoContactedEngagement.agreedTerms,
      currentVersionNumber: demoContactedEngagement.currentVersionNumber,
      maxRevisions: demoContactedEngagement.maxRevisions,
      revisionsUsed: demoContactedEngagement.revisionsUsed,
      createdAt: new Date(demoContactedEngagement.createdAt),
      updatedAt: new Date(demoContactedEngagement.updatedAt),
    });

    // Version 1 (30s duration -> failed check)
    await DeliverableVersionModel.create({
      id: `ver-${seedEngagementId}-v1`,
      engagementId: seedEngagementId,
      versionNumber: 1,
      fileUrl: 'https://storage.gencraft.ai/engagements/novaphone_v1_30s_rough.mp4',
      fileName: 'novaphone_launch_v1_30s_rough.mp4',
      fileSize: 28400000,
      fileChecksum: 'a71b3e9481284e892c908df389281a8c9837f19b28374e',
      uploaderId: 'creator-1',
      uploaderName: 'Karthik Subramanian',
      submittedAt: new Date(Date.now() - 3600 * 1000 * 12),
      generationNotes: 'Uploaded initial 30s rough Reel cut filmed on Sony FX3 for brand pacing review.',
      status: 'REVISION_REQUESTED',
      mediaMetadata: {
        format: 'mp4',
        width: 1080,
        height: 1920,
        aspectRatio: '9:16',
        durationSeconds: 30,
        fileSizeBytes: 28400000,
        isDecodable: true,
      }
    });

    // Delivery Check for V1 (FAIL on duration)
    await DeliveryCheckModel.create({
      id: `chk-${seedEngagementId}-v1`,
      versionId: `ver-${seedEngagementId}-v1`,
      engagementId: seedEngagementId,
      overallStatus: 'FAIL',
      checks: [
        {
          id: 'chk-decodable',
          name: 'Media Decodability & Container Integrity',
          requirement: 'Valid, uncorrupted MP4 media stream',
          actual: 'MP4 (Container: isom)',
          status: 'PASS',
          message: 'Media header is clean, intact, and decodable.',
          isBlocking: false,
        },
        {
          id: 'chk-ratio',
          name: 'Aspect Ratio & Orientation',
          requirement: 'Strict 9:16',
          actual: '9:16 (1080×1920px)',
          status: 'PASS',
          message: 'Aspect ratio matches target 9:16 specification.',
          isBlocking: true,
        },
        {
          id: 'chk-duration',
          name: 'Video Duration Constraint',
          requirement: 'Maximum 15s runtime',
          actual: '30s runtime',
          status: 'FAIL',
          message: 'Asset duration (30s) exceeds the required maximum limit of 15s by 15.0s.',
          isBlocking: true,
        }
      ],
      extractedMetadata: {
        format: 'mp4',
        width: 1080,
        height: 1920,
        aspectRatio: '9:16',
        durationSeconds: 30,
        fileSizeBytes: 28400000,
        isDecodable: true,
      },
      inspectedAt: new Date(Date.now() - 3600 * 1000 * 12),
      actionableGuidance: 'Fix the duration violation: re-edit and trim to 15 seconds maximum.'
    });

    // Version-Specific Feedback on V1
    await VersionFeedbackModel.create({
      id: `fb-${seedEngagementId}-1`,
      engagementId: seedEngagementId,
      versionId: `ver-${seedEngagementId}-v1`,
      authorId: 'user-brand-kaveri',
      authorName: 'Kaveri Creative Studios',
      authorRole: 'brand',
      timestampOffset: 12.0,
      comment: 'Color grade and unboxing hook look great, but runtime is 30s. Please trim to exactly 15s for Instagram Reels.',
      resolved: true,
      resolvedAt: new Date(Date.now() - 3600 * 1000 * 4),
      resolvedInVersion: 2,
      createdAt: new Date(Date.now() - 3600 * 1000 * 10),
    });

    // Version 2 (15s duration -> PASS)
    await DeliverableVersionModel.create({
      id: `ver-${seedEngagementId}-v2`,
      engagementId: seedEngagementId,
      versionNumber: 2,
      fileUrl: 'https://storage.gencraft.ai/engagements/novaphone_v2_15s_master.mp4',
      fileName: 'novaphone_launch_v2_15s_master.mp4',
      fileSize: 14200000,
      fileChecksum: 'f3910b847192847c928374981729384729182374912',
      uploaderId: 'creator-1',
      uploaderName: 'Karthik Subramanian',
      submittedAt: new Date(Date.now() - 3600 * 1000 * 4),
      generationNotes: 'Tightened edit in Premiere Pro to 15.0s flat with a faster 3s unboxing hook and captions.',
      status: 'UNDER_REVIEW',
      mediaMetadata: {
        format: 'mp4',
        width: 1080,
        height: 1920,
        aspectRatio: '9:16',
        durationSeconds: 15,
        fileSizeBytes: 14200000,
        isDecodable: true,
      }
    });

    // Delivery Check for V2 (PASS)
    await DeliveryCheckModel.create({
      id: `chk-${seedEngagementId}-v2`,
      versionId: `ver-${seedEngagementId}-v2`,
      engagementId: seedEngagementId,
      overallStatus: 'PASS',
      checks: [
        {
          id: 'chk-decodable',
          name: 'Media Decodability & Container Integrity',
          requirement: 'Valid, uncorrupted MP4 media stream',
          actual: 'MP4 (Container: isom)',
          status: 'PASS',
          message: 'Media header is clean, intact, and decodable.',
          isBlocking: false,
        },
        {
          id: 'chk-ratio',
          name: 'Aspect Ratio & Orientation',
          requirement: 'Strict 9:16',
          actual: '9:16 (1080×1920px)',
          status: 'PASS',
          message: 'Aspect ratio matches target 9:16 specification.',
          isBlocking: true,
        },
        {
          id: 'chk-duration',
          name: 'Video Duration Constraint',
          requirement: 'Maximum 15s runtime',
          actual: '15.0s runtime',
          status: 'PASS',
          message: 'Duration (15.0s) is strictly within the 15s threshold.',
          isBlocking: true,
        }
      ],
      extractedMetadata: {
        format: 'mp4',
        width: 1080,
        height: 1920,
        aspectRatio: '9:16',
        durationSeconds: 15,
        fileSizeBytes: 14200000,
        isDecodable: true,
      },
      inspectedAt: new Date(Date.now() - 3600 * 1000 * 4),
      actionableGuidance: 'All automated physical delivery checks passed. Deliverable is ready for Brand Creative Director sign-off.'
    });

    // Seed Audit Log
    await AuditLogModel.create({
      id: `audit-${seedEngagementId}-init`,
      engagementId: seedEngagementId,
      briefId: 'brief-novaphone-demo',
      action: 'ENGAGEMENT_INITIALIZED',
      actorId: 'user-brand-kaveri',
      actorName: 'Kaveri Creative Studios',
      actorRole: 'brand',
      details: {
        projectTitle: 'NovaPhone 15s Vertical Launch Film (Holographic Series)',
        budget: '₹6,50,000',
        creatorId: 'creator-1',
      },
      createdAt: new Date(Date.now() - 3600 * 1000 * 24),
    });

    console.log('🎉 Database seeding completed cleanly with Round 2 Engagement, Versions, and Checks!');
  } catch (err) {
    console.error('Error during database seed execution:', err);
  }
}

// Execute if run directly via CLI (tsx src/scripts/seed.ts)
if (require.main === module) {
  seedDatabase().then(() => {
    process.exit(0);
  }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
