// ============================================================
//  Rate Limiter Middleware
// ============================================================
const { RateLimiterMemory } = require('rate-limiter-flexible');

const authLimiter = new RateLimiterMemory({
  keyPrefix: 'auth',
  points: 10,       // 10 attempts
  duration: 300,    // per 5 minutes
});

const apiLimiter = new RateLimiterMemory({
  keyPrefix: 'api',
  points: 300,      // 300 requests
  duration: 60,     // per minute
});

const walletLimiter = new RateLimiterMemory({
  keyPrefix: 'wallet',
  points: 20,
  duration: 60,
});

function makeMiddleware(limiter) {
  return async (req, res, next) => {
    try {
      await limiter.consume(req.ip);
      next();
    } catch {
      res.status(429).json({ error: 'Too many requests. Please slow down.' });
    }
  };
}

module.exports = {
  rateLimiter: {
    auth:   makeMiddleware(authLimiter),
    api:    makeMiddleware(apiLimiter),
    wallet: makeMiddleware(walletLimiter),
  }
};
