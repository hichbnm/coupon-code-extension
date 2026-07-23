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
    affiliateLink?: string;
    rate?: number;
    productPagePriceSelector?: string;
};

// Cart items uploaded for free-gift matching. Only name/price/currency/timestamp — never the whole page.
export interface ICartUpload extends Document {
    email?: string;
    installId?: string;
    items: { name: string; price: number; currency?: string }[];
    timestamp: Date;
}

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

// Affiliate click tracking
export interface IAffiliateClick extends Document {
    userId?: string;
    domain: string;
    productUrl?: string;
    affiliateUrl: string;
    createdAt: Date;
}

