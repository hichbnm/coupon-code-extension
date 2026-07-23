import { z } from 'zod';

const couponSchemaValidation = z.object({
  body: z.object({
    websiteUrl: z.string({ required_error: 'Website URL is required' }).min(1,'Website URL is required'),
    couponTitle: z.string().min(1,'Coupon title is required').optional(),
    // legacy misspelled field accepted as alias
    couponTtile: z.string().min(1,'Coupon title is required').optional(),
    couponText: z.string().optional(),
    couponDiscountType: z.number().optional(),
    couponDiscount: z.number().optional(),
    userId: z.string().optional()
  })
  .refine(d => !!(d.couponTitle || d.couponTtile), { message: 'Coupon title is required', path:['couponTitle'] })
  .transform(d => ({
    ...d,
    couponTitle: d.couponTitle || d.couponTtile,
  })),
});

const priceSchemaValidation = z.object({
  body: z.object({
    price: z
      .number({
        required_error: 'Price is required',
      })
      .positive('Price must be a positive number'),
    productTitle: z
      .string({
        required_error: 'Product title is required',
      })
      .min(1, 'Product title is required'),
    webUrl: z
      .string()
      .optional(),
    productUrl: z
      .string({
        required_error: 'Product URL is required',
      }),
    productImageUrl: z
      .string()
      .optional(),
    currency: z
      .string({
        required_error: 'Currency is required',
      })
      .min(1, 'Currency is required'),
  }).strict(),
});

const productSchemaValidation = z.object({
  body: z.object({
    productUrl: z
      .string({
        required_error: 'Product URL is required',
      }),
    productTitle: z
      .string({
        required_error: 'Product title is required',
      })
      .min(1, 'Product title is required'),
    productImageUrl: z
      .string()
      .optional(),
    websiteUrl: z
      .string()
      .optional(),
    price: z
      .number({
        required_error: 'Price is required',
      })
      .positive('Price must be a positive number'),
    currency: z
      .string({
        required_error: 'Currency is required',
      })
      .min(1, 'Currency is required'),
  }).strict(),
});

const webSchemaValidation = z.object({
  body: z.object({
    url: z
      .string({
        required_error: 'Website URL is required',
      })
      .min(1, 'Website URL is required'),
    cartPageHitRegex: z
      .string({
        required_error: 'Cart page hit regex is required',
      })
      .min(1, 'Cart page hit regex is required'),
    sameWebsiteCheckRegex: z
      .string({
        required_error: 'Same website check regex is required',
      })
      .min(1, 'Same website check regex is required'),
    productPageHitRegex: z
      .string({
        required_error: 'Product page hit regex is required',
      })
      .min(1, 'Product page hit regex is required'),
    productLinkFetchRegex: z
      .string({
        required_error: 'Product link fetch regex is required',
      })
      .min(1, 'Product link fetch regex is required'),
    cartPageInputCouponDiv: z
      .string({
        required_error: 'Cart page input coupon div is required',
      })
      .min(1, 'Cart page input coupon div is required'),
    cartPageApplyCouponButtonDiv: z
      .string({
        required_error: 'Cart page apply coupon button div is required',
      })
      .min(1, 'Cart page apply coupon button div is required'),
    cartPageTotalAmountDiv: z
      .string({
        required_error: 'Cart page total amount div is required',
      })
      .min(1, 'Cart page total amount div is required'),
    cartPageTotalAmountFetchRegex: z
      .string({
        required_error: 'Cart page total amount fetch regex is required',
      })
      .min(1, 'Cart page total amount fetch regex is required'),
    currency: z
      .string({
        required_error: 'Currency is required',
      })
      .min(1, 'Currency is required'),
    couponList: z
      .array(z.object({
        couponTitle: z
          .string({
            required_error: 'Coupon title is required',
          })
          .min(1, 'Coupon title is required'),
        couponText: z
          .string({
            required_error: 'Coupon text is required',
          })
          .min(1, 'Coupon text is required'),
        couponDiscountType: z
          .number({
            required_error: 'Coupon discount type is required',
          })
          .min(1, 'Coupon discount type is required'),
        couponDiscount: z
          .number({
            required_error: 'Coupon discount is required',
          })
          .min(1, 'Coupon discount is required'),
      }))
      .min(1, 'At least one coupon is required'),
  }).strict(),
});


export const CouponExtensionValidation = {
  webSchemaValidation,
  productSchemaValidation,
  priceSchemaValidation,
  couponSchemaValidation
};