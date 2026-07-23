import { Document, Types } from 'mongoose';

export const POINTS_PER_DOLLAR = 100;      // 1 pt = $0.01
export const MIN_ITEM_POINTS = 500;        // business floor: cheapest item >= $5.00

export enum GiftItemType {
  COURSE = 'COURSE',        // AI-generated digital course, cart-driven
  MEMBERSHIP = 'MEMBERSHIP', // free 3-month membership to our sites
  NFT = 'NFT',              // virtual good
  CRYPTO = 'CRYPTO',        // our cryptocurrency
  DONATION = 'DONATION',    // donation to our charities
}

export enum RedemptionStatus {
  PENDING = 'PENDING',
  FULFILLED = 'FULFILLED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}

export interface IGiftItem extends Document {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  imageUrl?: string;
  itemType: GiftItemType;
  pointsCost: number;            // MUST be >= MIN_ITEM_POINTS
  payload: Record<string, any>;  // shape depends on itemType
  isActive: boolean;
  stock?: number | null;         // null = unlimited
  matchKeywords?: string[];      // lowercased keywords for cart matching (COURSE)
  createdAt: Date;
  updatedAt: Date;
}

export interface IFulfillment {
  provider: string;
  externalRef?: string;
  detail?: Record<string, any>;
  fulfilledAt?: Date;
}

export interface IRedemption extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  itemId: Types.ObjectId;
  itemType: GiftItemType;
  itemTitleSnapshot: string;
  pointsSpent: number;
  dollarValue: number;
  status: RedemptionStatus;
  fulfillment: IFulfillment;
  balanceAfter: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICourseCategoryMap extends Document {
  category: string;
  keywords: string[];
  courseTitleTemplate: string;
  basePointsCost: number;
}

export enum CourseJobStatus {
  QUEUED = 'QUEUED',
  RUNNING = 'RUNNING',
  DONE = 'DONE',
  ERROR = 'ERROR',
}

export interface ICourseGenJob extends Document {
  _id: Types.ObjectId;
  category: string;
  keywords: string[];
  requestedByUserId?: Types.ObjectId;
  status: CourseJobStatus;
  giftItemId?: Types.ObjectId;
  result?: { syllabus: string; lessons: { title: string; body: string }[] };
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IResponse<T> {
  statusCode: number;
  success: boolean;
  data?: T;
  message?: string;
}
