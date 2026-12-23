import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

export type TrackingEventDocument = HydratedDocument<TrackingEvent>;

// Stored in MongoDB because analytics events are high-volume and carry flexible metadata
@Schema({ collection: 'events', timestamps: { createdAt: true, updatedAt: false } })
export class TrackingEvent {
  @Prop({ required: true, index: true })
  eventName: string;

  @Prop({ type: Number, default: null, index: true })
  userId: number | null;

  @Prop({ type: String, default: null })
  userEmail: string | null;

  @Prop({ type: String, default: null })
  userRole: string | null;

  @Prop({ required: true })
  path: string;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  metadata: Record<string, any>;

  @Prop({ type: String, default: '' })
  userAgent: string;

  createdAt: Date;
}

export const TrackingEventSchema = SchemaFactory.createForClass(TrackingEvent);

// Index for fast recent-first queries
TrackingEventSchema.index({ createdAt: -1 });
