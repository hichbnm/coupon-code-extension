import { model, Schema, Types } from 'mongoose';
import { diskType, userRoles } from '../../../constant';
import config from '../../../config';
import { object } from 'zod';
import { IWebsite, ICoupon, IPrice, IProduct, IReferralLink, IAffiliateClick, ICartUpload } from './couponextension.interface';

const couponSchema: Schema = new Schema({
    couponTitle : { type: String },
    couponText : { type: String },
    couponDiscountType : { type: Number },
    couponDiscount : { type: Number },
    },{
        timestamps: { createdAt: false, updatedAt: 'timestamp' } // Use 'timestamp' for updatedAt
    });

const priceSchema: Schema = new Schema({
    price : { type: Number },
    productTitle : { type : String },
    webUrl : { type : String },
    productUrl : { type: String },
    productImageUrl : {type : String},
    currency: {type: String}
  },{
    timestamps: { createdAt: false, updatedAt: 'timestamp' } // Use 'timestamp' for updatedAt
  });

priceSchema.index({ productTitle: 'text' });

const productSchema: Schema = new Schema({
    productUrl : { type: String, unique: true },
    productTitle : { type: String },
    productImageUrl : { type: String },
    websiteUrl: { type: String },
    price: { type: Number },
    currency: {type: String}
  },{
    timestamps: { createdAt: false, updatedAt: 'timestamp' } // Use 'timestamp' for updatedAt
  });

const webSchema: Schema = new Schema <IWebsite> (
    {
        url : {
            type: String,
            unique: true 
        },
        cartPageHitRegex : {
            type: String
        },
        sameWebsiteCheckRegex : {
            type: String
        },
        productPageHitRegex : {
            type: String
        },
        productLinkFetchRegex : {
            type: String
        },
        cartPageInputCouponDiv : {
            type: String
        },
        cartPageApplyCouponButtonDiv : {
            type: String
        },
        cartPageTotalAmountDiv : {
            type: String
        },
        cartPageTotalAmountFetchRegex : {
            type: String
        },
        currency : {
            type: String
        },
        affiliateLink : {
            type: String
        },
        rate : {
            type: Number,
            default: 0
        },
        productPagePriceSelector : {
            type: String
        },
        couponList : [couponSchema]
    },{
        timestamps: { createdAt: false, updatedAt: 'timestamp' } // Use 'timestamp' for updatedAt
      }
);

// Create the referral link schema
const referralLinkSchema = new Schema<IReferralLink>({
    title: {
      type: String
    },
    link: {
      type: String,
      required: true,
      unique: true, // Ensure each link is unique
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  });

export const productModel = model<IProduct>("productCollection", productSchema);
export const WebsiteModel = model<IWebsite>('websiteCollection', webSchema);
export const productPriceModel = model<IPrice>('priceCollection', priceSchema);
export const referralLinkModel = model<IReferralLink>('refferalLinkCollection', referralLinkSchema);

// Affiliate click schema (simple)
const affiliateClickSchema = new Schema<IAffiliateClick>({
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  domain: { type: String, required: true },
  productUrl: { type: String },
  affiliateUrl: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

export const affiliateClickModel = model<IAffiliateClick>('affiliateClickCollection', affiliateClickSchema);

// Cart upload schema — only item name/price/currency + timestamp are stored.
const cartUploadSchema = new Schema<ICartUpload>({
  email: { type: String },
  installId: { type: String },
  items: [{ name: String, price: Number, currency: String }],
  timestamp: { type: Date, default: Date.now }
});

export const cartUploadModel = model<ICartUpload>('cartUploadCollection', cartUploadSchema);
