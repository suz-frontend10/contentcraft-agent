import mongoose, { Schema, Document } from 'mongoose';

export interface DirectMessageDocument extends Document {
  id: string;
  threadKey: string;
  creatorId: string;
  senderId: string;
  senderName: string;
  senderRole: 'brand' | 'creator';
  text: string;
  timestamp: string;
  createdAt: Date;
}

const DirectMessageSchema = new Schema<DirectMessageDocument>(
  {
    id: { type: String, required: true, unique: true, index: true },
    threadKey: { type: String, required: true, index: true },
    creatorId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    senderName: { type: String, required: true },
    senderRole: { type: String, enum: ['brand', 'creator'], required: true },
    text: { type: String, required: true },
    timestamp: { type: String, required: true },
  },
  { timestamps: true }
);

export const DirectMessageModel =
  mongoose.models.DirectMessage ||
  mongoose.model<DirectMessageDocument>('DirectMessage', DirectMessageSchema);
