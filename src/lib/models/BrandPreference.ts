import mongoose, { Schema, Document, Model } from 'mongoose';
import { BrandPreferenceRecord } from '../../types/agent';

export interface IBrandPreference extends Document, Omit<BrandPreferenceRecord, 'updatedAt'> {
  updatedAt: Date;
}

const BrandPreferenceSchema = new Schema<IBrandPreference>(
  {
    brandId: { type: String, required: true, unique: true, index: true },
    brandName: { type: String, required: true },
    preferredCollabType: { type: String, enum: ['paid', 'barter'] },
    preferredLanguages: { type: [String], default: [] },
    preferredLocations: { type: [String], default: [] },
    preferredNiches: { type: [String], default: [] },
    typicalBudgetInr: { type: Number },
    defaultUsageRights: { type: String },
    preferredCreatorIds: { type: [String], default: [] },
    excludedCreatorIds: { type: [String], default: [] },
    pastCampaignCount: { type: Number, default: 0 },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
  }
);

export const BrandPreferenceModel: Model<IBrandPreference> =
  mongoose.models.BrandPreference ||
  mongoose.model<IBrandPreference>('BrandPreference', BrandPreferenceSchema);
