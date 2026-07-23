import { z } from 'zod';

// Env schema. Validation is fail-soft: on parse failure we log the issues and fall back
// to raw values, so an existing working deployment is never broken by a new key. Set
// STRICT_ENV=true to make validation fail fast (recommended for production).
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().optional(),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_SIDE_URL: z.string().optional(),
  extension_sending_email: z.string().optional(),
  extension_email_app_pass: z.string().optional(),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().positive().default(10),
  JWT_SECRET: z.string().optional(),
  JWT_EXPIRES_IN: z.string().optional(),
  JWT_REFRESH_SECRET: z.string().optional(),
  JWT_REFRESH_EXPIRES_IN: z.string().optional(),
  AFFILIATE_PROVIDER: z.enum(['db', 'network']).default('db'),
  AFFILIATE_NETWORK_NAME: z.enum(['skimlinks', 'cj', 'impact', 'rakuten']).optional(),
  AFFILIATE_NETWORK_API_BASE_URL: z.string().optional(),
  AFFILIATE_NETWORK_API_KEY: z.string().optional(),
  AFFILIATE_NETWORK_PUBLISHER_ID: z.string().optional(),
  PRICE_INGESTION_INTERVAL_MIN: z.coerce.number().int().nonnegative().default(0), // 0 = disabled
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(raw: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(raw);
  if (parsed.success) return parsed.data;

  const strict = String(raw.STRICT_ENV || '').toLowerCase() === 'true';
  console.error('Environment validation issues:', parsed.error.flatten().fieldErrors);
  if (strict) throw new Error('Environment validation failed (STRICT_ENV=true).');

  // Fail-soft fallback: coerce the few numeric fields, keep everything else as-is.
  return {
    NODE_ENV: (raw.NODE_ENV as any) || 'development',
    DATABASE_URL: raw.DATABASE_URL,
    PORT: Number(raw.PORT) || 5000,
    CLIENT_SIDE_URL: raw.CLIENT_SIDE_URL,
    extension_sending_email: raw.extension_sending_email,
    extension_email_app_pass: raw.extension_email_app_pass,
    BCRYPT_SALT_ROUNDS: Number(raw.BCRYPT_SALT_ROUNDS) || 10,
    JWT_SECRET: raw.JWT_SECRET,
    JWT_EXPIRES_IN: raw.JWT_EXPIRES_IN,
    JWT_REFRESH_SECRET: raw.JWT_REFRESH_SECRET,
    JWT_REFRESH_EXPIRES_IN: raw.JWT_REFRESH_EXPIRES_IN,
    AFFILIATE_PROVIDER: (raw.AFFILIATE_PROVIDER as any) || 'db',
    AFFILIATE_NETWORK_NAME: raw.AFFILIATE_NETWORK_NAME as any,
    AFFILIATE_NETWORK_API_BASE_URL: raw.AFFILIATE_NETWORK_API_BASE_URL,
    AFFILIATE_NETWORK_API_KEY: raw.AFFILIATE_NETWORK_API_KEY,
    AFFILIATE_NETWORK_PUBLISHER_ID: raw.AFFILIATE_NETWORK_PUBLISHER_ID,
    PRICE_INGESTION_INTERVAL_MIN: Number(raw.PRICE_INGESTION_INTERVAL_MIN) || 0,
  };
}
