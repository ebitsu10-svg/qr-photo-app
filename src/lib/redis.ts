import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

// Redis.fromEnv() auto-detects KV_REST_API_URL + KV_REST_API_TOKEN
// (set by Vercel Marketplace) or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
export const redis = Redis.fromEnv();

/**
 * Rate limiter: 200 upload requests per IP per 10 minutes. Guests on a venue's
 * Wi-Fi share one IP, and a large batch of photos takes several requests.
 * Used by the upload handler to prevent abuse.
 */
export const uploadRatelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(200, "10 m"),
  analytics: true,
  prefix: "ratelimit:upload",
});

/**
 * Rate limiter: 60 requests per IP per minute.
 * General API rate limit.
 */
export const apiRatelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(60, "1 m"),
  analytics: true,
  prefix: "ratelimit:api",
});

/**
 * Rate limiter: 5 sign-in attempts per email per 5 minutes.
 * Slows down credential stuffing / brute-force password guessing.
 */
export const signInRatelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, "5 m"),
  analytics: true,
  prefix: "ratelimit:signin",
});

/**
 * Rate limiter: 3 password-reset requests per email per hour.
 * Prevents reset-email flooding/harassment.
 */
export const passwordResetRatelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(3, "1 h"),
  analytics: true,
  prefix: "ratelimit:password-reset",
});
