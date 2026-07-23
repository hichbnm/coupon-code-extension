import { model, Schema } from 'mongoose';
import {
  IGiftItem, IRedemption, ICourseCategoryMap, ICourseGenJob,
  GiftItemType, RedemptionStatus, CourseJobStatus, MIN_ITEM_POINTS,
} from './freegift.interface';

const giftItemSchema = new Schema<IGiftItem>({
  title: { type: String, required: true },
  description: { type: String },
  imageUrl: { type: String },
  itemType: { type: String, enum: Object.values(GiftItemType), required: true },
  pointsCost: { type: Number, required: true, min: [MIN_ITEM_POINTS, `Minimum item cost is ${MIN_ITEM_POINTS} points ($5.00)`] },
  payload: { type: Schema.Types.Mixed, default: {} },
  isActive: { type: Boolean, default: true },
  stock: { type: Number, default: null },
  matchKeywords: { type: [String], default: [], index: true },
}, { timestamps: true });

// Defensive $5 floor at the document level (service also guards).
giftItemSchema.pre('validate', function (next) {
  if ((this as any).pointsCost < MIN_ITEM_POINTS) {
    return next(new Error(`pointsCost must be >= ${MIN_ITEM_POINTS} (min $5.00)`));
  }
  next();
});

const fulfillmentSchema = new Schema({
  provider: { type: String, required: true },
  externalRef: { type: String },
  detail: { type: Schema.Types.Mixed },
  fulfilledAt: { type: Date },
}, { _id: false });

const redemptionSchema = new Schema<IRedemption>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  itemId: { type: Schema.Types.ObjectId, ref: 'giftItemCollection', required: true },
  itemType: { type: String, enum: Object.values(GiftItemType), required: true },
  itemTitleSnapshot: { type: String, required: true },
  pointsSpent: { type: Number, required: true },
  dollarValue: { type: Number, required: true },
  status: { type: String, enum: Object.values(RedemptionStatus), default: RedemptionStatus.PENDING },
  fulfillment: { type: fulfillmentSchema, required: true },
  balanceAfter: { type: Number, required: true },
}, { timestamps: true });

const courseCategoryMapSchema = new Schema<ICourseCategoryMap>({
  category: { type: String, required: true, unique: true },
  keywords: { type: [String], default: [], index: true },
  courseTitleTemplate: { type: String, required: true },
  basePointsCost: { type: Number, required: true, min: MIN_ITEM_POINTS },
});

const courseGenJobSchema = new Schema<ICourseGenJob>({
  category: { type: String, required: true },
  keywords: { type: [String], default: [] },
  requestedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
  status: { type: String, enum: Object.values(CourseJobStatus), default: CourseJobStatus.QUEUED },
  giftItemId: { type: Schema.Types.ObjectId, ref: 'giftItemCollection' },
  result: { type: Schema.Types.Mixed },
  error: { type: String },
}, { timestamps: true });

export const GiftItemModel = model<IGiftItem>('giftItemCollection', giftItemSchema);
export const RedemptionModel = model<IRedemption>('redemptionCollection', redemptionSchema);
export const CourseCategoryMapModel = model<ICourseCategoryMap>('courseCategoryMapCollection', courseCategoryMapSchema);
export const CourseGenJobModel = model<ICourseGenJob>('courseGenJobCollection', courseGenJobSchema);
