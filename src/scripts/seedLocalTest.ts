// Seed a "localhost" test merchant so the overlay can be tested manually against
// frontend/test/fixtures/mock-cart.html (served on http://localhost:8080).
// Run: npm run seed:localtest
import mongoose from 'mongoose';
import config from '../config';
import { WebsiteModel } from '../app/modules/couponextension/couponextension.model';

const HOSTS = ['localhost', '127.0.0.1'];

// couponTitle holds the CODE (that's what applyAllCoupons types into the field);
// couponText is the human description shown in the popup.
const COUPONS = [
  { couponTitle: 'SAVE5', couponText: '$5 off your order (works on the mock cart)' },
  { couponTitle: 'WELCOME10', couponText: '10% off first order (fails on the mock cart)' },
];

async function main() {
  await mongoose.connect(config.database_url as string);
  for (const host of HOSTS) {
    await WebsiteModel.updateOne(
      { url: host },
      {
        $set: {
          url: host,
          affiliateLink: 'http://localhost:8080/affiliate-landing.html',
          rate: 0.05,
          couponList: COUPONS,
        },
      },
      { upsert: true }
    );
  }
  console.log('Local test merchant seeded for:', HOSTS.join(', '));
  console.log('Coupons: SAVE5 (works), WELCOME10 (fails). Rate 5%, affiliate -> affiliate-landing.html');
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
