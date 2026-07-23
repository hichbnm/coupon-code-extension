import dotenv from 'dotenv';
import path from 'path';
import { loadEnv } from './env.validation';

dotenv.config({ path: path.join(process.cwd(), '.env') });
const env = loadEnv();

export default {
  env: env.NODE_ENV,
  database_url: env.DATABASE_URL,
  port: env.PORT, // number; server.ts binds to this (Railway injects PORT)
  extension_url: env.CLIENT_SIDE_URL,
  extension_sending_email: env.extension_sending_email,
  extension_email_app_pass: env.extension_email_app_pass,
  jwt: {
    bcrypt_salt_rounds: env.BCRYPT_SALT_ROUNDS,
    expires_in: env.JWT_EXPIRES_IN,
    secret: env.JWT_SECRET,
    refresh_secret: env.JWT_REFRESH_SECRET,
    refresh_expires_in: env.JWT_REFRESH_EXPIRES_IN,
  },
  affiliate: {
    provider: env.AFFILIATE_PROVIDER, // 'db' | 'network'
    network: env.AFFILIATE_NETWORK_NAME ? {
      network: env.AFFILIATE_NETWORK_NAME,
      apiBaseUrl: env.AFFILIATE_NETWORK_API_BASE_URL ?? '',
      apiKey: env.AFFILIATE_NETWORK_API_KEY ?? '',
      publisherId: env.AFFILIATE_NETWORK_PUBLISHER_ID ?? '',
      timeoutMs: 5000,
    } : undefined,
  },
  priceIngestion: {
    intervalMin: env.PRICE_INGESTION_INTERVAL_MIN, // 0 = disabled
  },
};
