import { Server } from 'http';
import mongoose from 'mongoose';
import app from './app';
import config from './config/index';
import { startPriceIngestionJob } from './app/modules/priceIngestion/priceIngestion.job';

let server: Server;
const HOST = '0.0.0.0';

async function main() {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(config.database_url as string, {
      serverSelectionTimeoutMS: 10000, // fail fast on bad Atlas allowlist/auth
    });
    console.log('Database is connected');

    // Bind to config.port (Railway and other PaaS inject a dynamic PORT).
    server = app.listen(config.port, HOST, () => {
      console.log(`Application listening on port ${config.port}`);
    });

    startPriceIngestionJob();

    mongoose.connection.on('error', (err) => console.error('MongoDB connection error:', err));
  } catch (error) {
    console.error('Failed to connect database:', error);
    process.exit(1);
  }
}

main();
