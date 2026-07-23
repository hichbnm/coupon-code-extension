// Seed the free-gift store: course category map + sample catalog items.
// Idempotent (upserts by natural key). Run: npm run seed:freegifts
import mongoose from 'mongoose';
import config from '../config';
import { GiftItemModel, CourseCategoryMapModel } from '../app/modules/freegift/freegift.model';
import { GiftItemType, MIN_ITEM_POINTS } from '../app/modules/freegift/freegift.interface';

const CATEGORY_MAP = [
  { category: 'electronics', keywords: ['laptop', 'phone', 'headphones', 'camera', 'monitor', 'charger', 'earbuds', 'tablet'], courseTitleTemplate: 'Mastering {category}: a smart buyer’s guide', basePointsCost: 500 },
  { category: 'fitness', keywords: ['dumbbell', 'yoga', 'treadmill', 'protein', 'running', 'shoe', 'gym', 'bike'], courseTitleTemplate: 'Get Fit: your {category} starter course', basePointsCost: 500 },
  { category: 'kitchen', keywords: ['blender', 'knife', 'cookware', 'pan', 'coffee', 'mixer', 'kettle'], courseTitleTemplate: 'Cook Like a Pro: {category} essentials', basePointsCost: 500 },
  { category: 'fashion', keywords: ['dress', 'jacket', 'jeans', 'sneaker', 'watch', 'bag', 'shirt'], courseTitleTemplate: 'Style 101: build your {category} wardrobe', basePointsCost: 500 },
  { category: 'gaming', keywords: ['console', 'controller', 'gpu', 'keyboard', 'mouse', 'headset', 'game'], courseTitleTemplate: 'Level Up: the {category} mastery course', basePointsCost: 600 },
];

const CATALOG = [
  { title: '3-Month Premium Membership', itemType: GiftItemType.MEMBERSHIP, pointsCost: 900, description: 'Free 3-month membership to our sites.', payload: { site: 'couponsaver.pro', months: 3 } },
  { title: 'CouponSaver NFT (Collector Edition)', itemType: GiftItemType.NFT, pointsCost: 1500, description: 'A limited virtual collectible.', payload: { collection: 'CouponSaver', chain: 'polygon', tokenTemplateId: 'cs-001' }, stock: 100 },
  { title: '500 SAVE Coins', itemType: GiftItemType.CRYPTO, pointsCost: 500, description: 'Our cryptocurrency, credited to your wallet.', payload: { token: 'SAVE', amount: 500 } },
  { title: 'Donate to Feeding Kids Charity', itemType: GiftItemType.DONATION, pointsCost: 500, description: 'We donate on your behalf.', payload: { charityId: 'feeding-kids', charityName: 'Feeding Kids' } },
];

async function seed() {
  for (const c of CATEGORY_MAP) {
    await CourseCategoryMapModel.updateOne({ category: c.category }, { $set: c }, { upsert: true });
  }
  for (const item of CATALOG) {
    if (item.pointsCost < MIN_ITEM_POINTS) throw new Error(`${item.title} below $5 floor`);
    await GiftItemModel.updateOne({ title: item.title }, { $set: { ...item, isActive: true } }, { upsert: true });
  }
  return { categories: CATEGORY_MAP.length, items: CATALOG.length };
}

async function main() {
  await mongoose.connect(config.database_url as string);
  const r = await seed();
  console.log(`Free-gift seed complete: ${JSON.stringify(r)}`);
  await mongoose.disconnect();
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
export { seed };
