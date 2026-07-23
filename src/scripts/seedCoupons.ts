// Bulk-load coupon codes (and affiliate link/rate) per merchant into WebsiteModel.
// Idempotent: re-running never duplicates a coupon already present for a domain.
// Run: npm run seed:coupons
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import config from '../config';
import { WebsiteModel } from '../app/modules/couponextension/couponextension.model';

interface SeedMerchant {
  url: string;
  affiliateLink?: string;
  rate?: number;
  coupons: { couponTitle: string; couponText: string; couponDiscountType?: number; couponDiscount?: number }[];
}

function loadSeed(): SeedMerchant[] {
  // Read from the source tree (cwd = repo root when run via npm), since tsc does not
  // copy JSON into dist/.
  const p = path.join(process.cwd(), 'src', 'scripts', 'data', 'coupons.seed.json');
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

async function seedCoupons(data: SeedMerchant[] = loadSeed()): Promise<{ merchants: number; couponsUpserted: number }> {
  let couponsUpserted = 0;
  for (const merchant of data) {
    // ensure the website record exists with affiliate fields
    await WebsiteModel.updateOne(
      { url: merchant.url },
      {
        $setOnInsert: { url: merchant.url, couponList: [] },
        $set: {
          ...(merchant.affiliateLink !== undefined ? { affiliateLink: merchant.affiliateLink } : {}),
          ...(merchant.rate !== undefined ? { rate: merchant.rate } : {}),
        },
      },
      { upsert: true }
    );
    // add each coupon only if its code isn't already present (dedupe on couponText)
    const site = await WebsiteModel.findOne({ url: merchant.url });
    const existing = new Set((site?.couponList || []).map((c: any) => c.couponText));
    const toAdd = merchant.coupons.filter((c) => !existing.has(c.couponText));
    if (toAdd.length) {
      await WebsiteModel.updateOne({ url: merchant.url }, { $push: { couponList: { $each: toAdd } } });
      couponsUpserted += toAdd.length;
    }
  }
  return { merchants: data.length, couponsUpserted };
}

async function main() {
  await mongoose.connect(config.database_url as string);
  const result = await seedCoupons();
  console.log(`Coupon seed complete: ${JSON.stringify(result)}`);
  await mongoose.disconnect();
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
export { seedCoupons };
