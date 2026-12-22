import type { Request, Response, NextFunction } from "express";

import { createRateLimiter } from "synth.kitchen-shared";

const limiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxPerWindow: parseInt(process.env.RATE_LIMIT_MAX ?? "3", 10),
});

export function codeRateLimit(req: Request, res: Response, next: NextFunction) {
  const email =
    typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";

  const result = limiter.check(email || "unknown");
  if (result.allowed === false) {
    res.set("Retry-After", String(result.retryAfter));
    res.status(429).json({ error: "Too many requests.", retryAfter: result.retryAfter });
    return;
  }
  next();
}

const verifyLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxPerWindow: parseInt(process.env.VERIFY_RATE_LIMIT_MAX ?? "10", 10),
});

export function verifyCodeRateLimit(req: Request, res: Response, next: NextFunction) {
  // app-side companion to the nginx login zone (WO-1): distributed IPs get
  // caught here; wrong codes already burn the code itself (single-use delete)
  const result = verifyLimiter.check(req.ip ?? "unknown");
  if (result.allowed === false) {
    res.set("Retry-After", String(result.retryAfter));
    res.status(429).json({ error: "Too many requests.", retryAfter: result.retryAfter });
    return;
  }
  next();
}

const analyticsLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxPerWindow: parseInt(process.env.ANALYTICS_RATE_LIMIT_MAX ?? "120", 10),
});

export function analyticsIngestLimit(req: Request, res: Response, next: NextFunction) {
  const result = analyticsLimiter.check(req.ip ?? "unknown");
  if (result.allowed === false) {
    res.set("Retry-After", String(result.retryAfter));
    res.status(429).json({ error: "Too many requests.", retryAfter: result.retryAfter });
    return;
  }
  next();
}
