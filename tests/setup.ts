import { beforeEach, vi } from "vitest";

// Tests must never reach a real service, even where real settings exist (the
// Vercel build has production ones), so every setting is replaced here.
Object.assign(process.env, {
  AUTH_SECRET: "test-secret",
  AUTH_URL: "https://app.test",
  CRON_SECRET: "test-cron-secret",
  DATABASE_URL: "postgresql://test:test@db.invalid:5432/test",
  EMAIL_FROM: "noreply@app.test",
  R2_ACCESS_KEY_ID: "test",
  R2_ACCOUNT_ID: "test",
  R2_BUCKET_NAME: "test",
  R2_PUBLIC_URL: "https://photos.invalid",
  R2_SECRET_ACCESS_KEY: "test",
  RESEND_API_KEY: "test",
  STRIPE_PRO_ANNUAL_PRICE_ID: "price_year",
  STRIPE_PRO_PRICE_ID: "price_month",
  STRIPE_SECRET_KEY: "sk_test_fake",
  STRIPE_WEBHOOK_SECRET: "whsec_test",
});
for (const name of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "KV_URL", "REDIS_URL", "UPSTASH_REDIS_REST_URL"]) {
  delete process.env[name];
}

beforeEach(() => {
  vi.stubGlobal("fetch", async (url: unknown) => {
    throw new Error(`Unexpected network call in a test: ${String(url)}`);
  });
});
