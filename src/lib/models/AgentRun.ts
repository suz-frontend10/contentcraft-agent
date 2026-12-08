import mongoose, { Schema, Model } from 'mongoose';
import { AgentRunRecord } from '../../types/agent';

const AgentRunSchema = new Schema<AgentRunRecord>(
  {
    id: { type: String, required: true, unique: true, index: true },
    brandId: { type: String, required: true, index: true },
    brandName: { type: String, required: true },
    campaignId: { type: String, required: true, index: true },
    originalObjective: { type: String, required: true },
    requirements: { type: Schema.Types.Mixed, required: true },
    clarifications: { type: [Schema.Types.Mixed] as any, default: [] },
    executionPlan: { type: [String], default: [] },
    completedSteps: { type: [String], default: [] },
    status: {
      type: String,
      enum: [
        'DRAFT',
        'CLARIFICATION_REQUIRED',
        'PLANNING',
        'SEARCHING',
        'EVALUATING',
        'OPTIMIZING',
        'AWAITING_APPROVAL',
        'EXECUTING',
        'MONITORING',
        'REPLANNING',
        'COMPLETED',
        'BLOCKED',
        'FAILED',
        'CANCELLED',
      ],
      default: 'DRAFT',
      index: true,
    },
    statusReason: { type: String },
    toolExecutions: { type: [Schema.Types.Mixed] as any, default: [] },
    timeline: { type: [Schema.Types.Mixed] as any, default: [] },
    selectedCreators: { type: [Schema.Types.Mixed] as any, default: [] },
    excludedCreators: { type: [Schema.Types.Mixed] as any, default: [] },
    budgetAllocation: { type: Schema.Types.Mixed, required: true },
    pendingApprovals: { type: [Schema.Types.Mixed] as any, default: [] },
    events: { type: [Schema.Types.Mixed] as any, default: [] },
    draftBriefs: { type: [Schema.Types.Mixed] as any, default: [] },
    draftOutreachMessages: { type: [Schema.Types.Mixed] as any, default: [] },
    metrics: { type: Schema.Types.Mixed, default: {} },
    replanCount: { type: Number, default: 0 },
    needsReplan: { type: Boolean, default: false, index: true },
    errors: { type: [String], default: [] },
  },
  {
    timestamps: true,
    suppressReservedKeysWarning: true,
  }
);

export const AgentRunModel: Model<AgentRunRecord> =
  mongoose.models.AgentRun || mongoose.model<AgentRunRecord>('AgentRun', AgentRunSchema);
