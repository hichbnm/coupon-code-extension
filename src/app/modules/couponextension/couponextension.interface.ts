import {Model, Schema, Types } from 'mongoose';

export type ICoupon = {
    couponTitle ?: string;
    couponText : string;
    couponDiscountType ?: number;
    couponDiscount ?: number;
};

export type IPrice = {
    price : number ,
    timestamp : string,
    productTitle : string,
    productUrl : string,
    webUrl : string,
    currency: string,
    productImageUrl : string
}

export type IProduct = {
    productUrl : string,
    productTitle : string,
    productImageUrl : string,
    websiteUrl: string,
    price: number,
    currency: string,
    timestamp: string
};


export type IWebsite = {
    url: string;
    cartPageHitRegex: string;
    sameWebsiteCheckRegex: string;
    productPageHitRegex: string;
    productLinkFetchRegex: string;
    cartPageInputCouponDiv: string;
    cartPageApplyCouponButtonDiv: string;
    cartPageTotalAmountDiv: string;
    cartPageTotalAmountFetchRegex: string;
    currency: string;
    couponList: ICoupon[];
};

// Define the interface for the referral link document
export interface IReferralLink extends Document {
    title: string;
    link: string;           // The referral link URL
    productUrl: string; // Reference to the associated product
    createdAt: Date;       // Timestamp of when the referral link was created
    updatedAt: Date;       // Timestamp of when the referral link was last updated
}


export type IProductWatchListPayload = Partial<IProduct> & {
    userid : string;
};

export type IAddCouponPayload = Partial<ICoupon> & {
    websiteUrl: string;
};

