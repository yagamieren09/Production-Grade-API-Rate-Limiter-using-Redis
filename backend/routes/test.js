const express = require('express');
const router = express.Router();
const { ipRateLimiter, userRateLimiter, apiKeyRateLimiter, multiLimiter } = require('../middleware/rateLimiter');
const { optionalAuth } = require('../middleware/auth');

/**
 * GET /test/public
 * Public endpoint with IP rate limiting
 */
router.get('/public', ipRateLimiter(), (req, res) => {
  res.json({
    success: true,
    message: 'Public endpoint accessed successfully',
    timestamp: new Date().toISOString(),
    ip: req.ip
  });
});

/**
 * GET /test/burst
 * Test burst handling
 */
router.get('/burst', ipRateLimiter(), (req, res) => {
  res.json({
    success: true,
    message: 'Burst test endpoint',
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /test/user
 * User-specific rate limiting
 */
router.get('/user', optionalAuth, userRateLimiter(), (req, res) => {
  res.json({
    success: true,
    message: 'User endpoint accessed successfully',
    user: req.user,
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /test/apikey
 * API key rate limiting
 */
router.get('/apikey', apiKeyRateLimiter(), (req, res) => {
  res.json({
    success: true,
    message: 'API key endpoint accessed successfully',
    apiKey: req.apiKey,
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /test/multi
 * Multiple rate limiters (IP + User)
 */
router.get('/multi', 
  optionalAuth,
  multiLimiter(
    ipRateLimiter(),
    userRateLimiter()
  ),
  (req, res) => {
    res.json({
      success: true,
      message: 'Multi-limiter endpoint accessed successfully',
      ip: req.ip,
      user: req.user,
      timestamp: new Date().toISOString()
    });
  }
);

/**
 * POST /test/heavy
 * Endpoint simulating heavy operation
 */
router.post('/heavy', ipRateLimiter(), async (req, res) => {
  // Simulate processing
  await new Promise(resolve => setTimeout(resolve, 100));
  
  res.json({
    success: true,
    message: 'Heavy operation completed',
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /test/unlimited
 * Endpoint without rate limiting
 */
router.get('/unlimited', (req, res) => {
  res.json({
    success: true,
    message: 'Unlimited endpoint - no rate limiting',
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /test/custom
 * Custom rate limit configuration
 */
router.get('/custom',
  ipRateLimiter({
    keyGenerator: (req) => `custom:${req.ip}`,
    whitelist: ['127.0.0.1', '::1'],
    handler: (req, res, next, result) => {
      res.status(429).json({
        error: 'Custom rate limit exceeded',
        message: 'You have made too many requests. Please slow down.',
        retryAfter: Math.ceil((result.resetTime - Date.now()) / 1000)
      });
    }
  }),
  (req, res) => {
    res.json({
      success: true,
      message: 'Custom rate limit endpoint',
      timestamp: new Date().toISOString()
    });
  }
);

/**
 * GET /test/info
 * Get rate limit info without consuming quota
 */
router.get('/info', (req, res) => {
  res.json({
    success: true,
    message: 'Rate limiter test endpoints',
    endpoints: [
      {
        path: '/test/public',
        description: 'Public endpoint with IP rate limiting',
        rateLimit: 'Based on IP'
      },
      {
        path: '/test/burst',
        description: 'Test burst handling',
        rateLimit: 'Based on IP with burst support'
      },
      {
        path: '/test/user',
        description: 'User-specific rate limiting',
        rateLimit: 'Based on authenticated user'
      },
      {
        path: '/test/apikey',
        description: 'API key rate limiting',
        rateLimit: 'Based on API key'
      },
      {
        path: '/test/multi',
        description: 'Multiple rate limiters',
        rateLimit: 'IP + User combined'
      },
      {
        path: '/test/heavy',
        description: 'Heavy operation simulation',
        rateLimit: 'Based on IP'
      },
      {
        path: '/test/unlimited',
        description: 'No rate limiting',
        rateLimit: 'None'
      }
    ]
  });
});

module.exports = router;
