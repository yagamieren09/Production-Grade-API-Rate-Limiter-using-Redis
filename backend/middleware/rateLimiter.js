const tokenBucket = require('../algorithms/tokenBucket');
const slidingWindow = require('../algorithms/slidingWindow');
const configManager = require('../config/configManager');
const analyticsService = require('../services/analyticsService');
const logger = require('../utils/logger');

/**
 * Rate Limiter Middleware Factory
 */
function createRateLimiter(options = {}) {
  const {
    keyGenerator = (req) => req.ip,
    type = 'ip',
    skip = () => false,
    handler = null,
    whitelist = [],
    blacklist = []
  } = options;

  return async (req, res, next) => {
    const startTime = Date.now();

    try {
      // Skip if condition met
      if (skip(req)) {
        return next();
      }

      // Generate rate limit key
      const key = typeof keyGenerator === 'function' 
        ? keyGenerator(req) 
        : keyGenerator;

      if (!key) {
        logger.warn('Rate limiter: No key generated');
        return next();
      }

      // Check whitelist
      if (whitelist.length > 0 && whitelist.includes(key)) {
        return next();
      }

      // Check blacklist
      if (blacklist.length > 0 && blacklist.includes(key)) {
        return sendRateLimitResponse(res, {
          allowed: false,
          remaining: 0,
          resetTime: Date.now() + 3600000,
          limit: 0,
          message: 'Access denied'
        });
      }

      // Get rate limit rule
      const rule = await configManager.getRule(key, type);

      if (!rule.enabled) {
        return next();
      }

      // Select algorithm
      const algorithm = rule.algorithm === 'sliding_window' 
        ? slidingWindow 
        : tokenBucket;

      // Check rate limit
      const result = await algorithm.check(key, rule);

      // Record analytics
      await analyticsService.recordCheck({
        key,
        type,
        allowed: result.allowed,
        algorithm: rule.algorithm,
        timestamp: Date.now()
      });

      // Set rate limit headers
      res.setHeader('X-RateLimit-Limit', result.limit);
      res.setHeader('X-RateLimit-Remaining', result.remaining);
      res.setHeader('X-RateLimit-Reset', new Date(result.resetTime).toISOString());
      res.setHeader('X-RateLimit-Algorithm', result.algorithm);

      if (result.allowed) {
        // Record response time
        res.on('finish', () => {
          const duration = Date.now() - startTime;
          analyticsService.recordResponseTime(duration);
        });

        return next();
      } else {
        // Rate limit exceeded
        const retryAfter = Math.ceil((result.resetTime - Date.now()) / 1000);
        res.setHeader('Retry-After', retryAfter);

        if (handler) {
          return handler(req, res, next, result);
        }

        return sendRateLimitResponse(res, result);
      }
    } catch (error) {
      logger.error('Rate limiter error:', error);

      // Fail-open or fail-closed
      const failOpen = process.env.FAIL_MODE === 'open';

      if (failOpen) {
        return next();
      } else {
        return res.status(503).json({
          error: 'Service temporarily unavailable',
          message: 'Rate limiter service error'
        });
      }
    }
  };
}

/**
 * Send rate limit exceeded response
 */
function sendRateLimitResponse(res, result) {
  const retryAfter = Math.ceil((result.resetTime - Date.now()) / 1000);

  return res.status(429).json({
    error: 'Too Many Requests',
    message: result.message || 'Rate limit exceeded. Please try again later.',
    limit: result.limit,
    remaining: result.remaining,
    resetTime: new Date(result.resetTime).toISOString(),
    retryAfter: retryAfter > 0 ? retryAfter : 0
  });
}

/**
 * Multiple rate limiters (IP + User)
 */
function multiLimiter(...limiters) {
  return async (req, res, next) => {
    for (const limiter of limiters) {
      await new Promise((resolve, reject) => {
        limiter(req, res, (err) => {
          if (err) reject(err);
          else resolve();
        });
      }).catch((err) => {
        throw err;
      });
    }
    next();
  };
}

/**
 * IP-based rate limiter
 */
function ipRateLimiter(options = {}) {
  return createRateLimiter({
    keyGenerator: (req) => req.ip || req.connection.remoteAddress,
    type: 'ip',
    ...options
  });
}

/**
 * User-based rate limiter
 */
function userRateLimiter(options = {}) {
  return createRateLimiter({
    keyGenerator: (req) => req.user?.id || req.userId,
    type: 'user',
    skip: (req) => !req.user && !req.userId,
    ...options
  });
}

/**
 * API key-based rate limiter
 */
function apiKeyRateLimiter(options = {}) {
  return createRateLimiter({
    keyGenerator: (req) => req.headers['x-api-key'] || req.query.apiKey,
    type: 'apikey',
    skip: (req) => !req.headers['x-api-key'] && !req.query.apiKey,
    ...options
  });
}

module.exports = {
  createRateLimiter,
  multiLimiter,
  ipRateLimiter,
  userRateLimiter,
  apiKeyRateLimiter
};
