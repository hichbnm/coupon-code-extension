// dev-mongo.js — run a local MongoDB on port 27017 with persistent data in ./.mongo-data.
// No system install needed (mongodb-memory-server downloads a portable mongod binary on
// first run). Use when you don't have Atlas or a local MongoDB:
//   node scripts/dev-mongo.js          (keep this terminal open)
// Then start the backend with:
//   DATABASE_URL=mongodb://127.0.0.1:27017/couponext npm run dev
const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');

const DB_PATH = path.join(__dirname, '..', '.mongo-data');

async function main() {
  fs.mkdirSync(DB_PATH, { recursive: true });
  const mongod = await MongoMemoryServer.create({
    instance: { port: 27017, dbPath: DB_PATH, storageEngine: 'wiredTiger' },
  });
  console.log('READY local MongoDB at', mongod.getUri());
  console.log('Data dir:', DB_PATH, '(persists across restarts)');
  console.log('Press Ctrl+C to stop.');
  const stop = async () => { await mongod.stop({ doCleanup: false }); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((e) => { console.error('dev-mongo failed:', e); process.exit(1); });
