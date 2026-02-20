const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { authenticate, authorize, generateToken } = require('../middleware/auth');
const configManager = require('../config/configManager');
const analyticsService = require('../services/analyticsService');
const tokenBucket = require('../algorithms/tokenBucket');
const slidingWindow = require('../algorithms/slidingWindow');
const redisManager = require('../redis');
const logger = require('../utils/logger');

/**
 * POST /admin/login
 * Admin login
 */
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Simple authentication (in production, use database)
    const adminUsername = process.env.ADMIN_USERNAME || 'admin';
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

    if (username !== adminUsername || password !== adminPassword) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid credentials'
      });
    }

    const token = generateToken({
      username,
      role: 'admin'
    });

    res.json({
      success: true,
      token,
      user: { username, role: 'admin' }
    });
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

/**
 * GET /admin/stats
 * Get global statistics
 */
router.get('/stats', authenticate, async (req, res) => {
  try {
    const [globalStats, hourlyStats, topAbusers, typeStats, rps] = await Promise.all([
      analyticsService.getGlobalStats(),
      analyticsService.getHourlyStats(24),
      analyticsService.getTopAbusers(10),
      analyticsService.getStatsByType(),
      analyticsService.getCurrentRPS()
    ]);

    res.json({
      success: true,
      data: {
        global: globalStats,
        hourly: hourlyStats,
        topAbusers,
        byType: typeStats,
        rps
      }
    });
  } catch (error) {
    logger.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

/**
 * GET /admin/rules
 * List all rate limit rules
 */
router.get('/rules', authenticate, async (req, res) => {
  try {
    const { type } = req.query;
    const rules = await configManager.listRules(type);

    res.json({
      success: true,
      data: rules
    });
  } catch (error) {
    logger.error('Error listing rules:', error);
    res.status(500).json({ error: 'Failed to list rules' });
  }
});

/**
 * GET /admin/rules/:type/:identifier
 * Get specific rule
 */
router.get('/rules/:type/:identifier', authenticate, async (req, res) => {
  try {
    const { type, identifier } = req.params;
    const rule = await configManager.getRule(identifier, type);

    res.json({
      success: true,
      data: rule
    });
  } catch (error) {
    logger.error('Error fetching rule:', error);
    res.status(500).json({ error: 'Failed to fetch rule' });
  }
});

/**
 * POST /admin/rules
 * Create or update rate limit rule
 */
router.post('/rules', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { type, identifier, rule } = req.body;

    if (!type || !identifier || !rule) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'type, identifier, and rule are required'
      });
    }

    const success = await configManager.setRule(identifier, type, rule);

    if (success) {
      res.json({
        success: true,
        message: 'Rule created/updated successfully'
      });
    } else {
      res.status(500).json({ error: 'Failed to create/update rule' });
    }
  } catch (error) {
    logger.error('Error creating rule:', error);
    res.status(500).json({ error: 'Failed to create rule' });
  }
});

/**
 * DELETE /admin/rules/:type/:identifier
 * Delete rate limit rule
 */
router.delete('/rules/:type/:identifier', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { type, identifier } = req.params;
    const success = await configManager.deleteRule(identifier, type);

    if (success) {
      res.json({
        success: true,
        message: 'Rule deleted successfully'
      });
    } else {
      res.status(500).json({ error: 'Failed to delete rule' });
    }
  } catch (error) {
    logger.error('Error deleting rule:', error);
    res.status(500).json({ error: 'Failed to delete rule' });
  }
});

/**
 * GET /admin/state/:type/:key
 * Get rate limiter state for a key
 */
router.get('/state/:type/:key', authenticate, async (req, res) => {
  try {
    const { type, key } = req.params;
    const rule = await configManager.getRule(key, type);

    let state = null;
    if (rule.algorithm === 'sliding_window') {
      state = await slidingWindow.getState(key);
    } else {
      state = await tokenBucket.getState(key);
    }

    res.json({
      success: true,
      data: {
        rule,
        state
      }
    });
  } catch (error) {
    logger.error('Error fetching state:', error);
    res.status(500).json({ error: 'Failed to fetch state' });
  }
});

/**
 * POST /admin/reset/:type/:key
 * Reset rate limiter for a key
 */
router.post('/reset/:type/:key', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { type, key } = req.params;
    const rule = await configManager.getRule(key, type);

    let success = false;
    if (rule.algorithm === 'sliding_window') {
      success = await slidingWindow.reset(key);
    } else {
      success = await tokenBucket.reset(key);
    }

    if (success) {
      res.json({
        success: true,
        message: 'Rate limiter reset successfully'
      });
    } else {
      res.status(500).json({ error: 'Failed to reset rate limiter' });
    }
  } catch (error) {
    logger.error('Error resetting rate limiter:', error);
    res.status(500).json({ error: 'Failed to reset' });
  }
});

/**
 * GET /admin/health
 * Health check
 */
router.get('/health', async (req, res) => {
  try {
    const redisConnected = redisManager.isConnected();
    const avgResponseTime = await analyticsService.getAverageResponseTime();

    res.json({
      success: true,
      status: 'healthy',
      redis: redisConnected ? 'connected' : 'disconnected',
      avgResponseTime: `${avgResponseTime}ms`,
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      status: 'unhealthy',
      error: error.message
    });
  }
});

/**
 * POST /admin/config/cache/clear
 * Clear config cache
 */
router.post('/config/cache/clear', authenticate, authorize('admin'), (req, res) => {
  try {
    configManager.clearCache();
    res.json({
      success: true,
      message: 'Config cache cleared'
    });
  } catch (error) {
    logger.error('Error clearing cache:', error);
    res.status(500).json({ error: 'Failed to clear cache' });
  }
});

/**
 * GET /admin/config
 * Get current configuration
 */
router.get('/config', authenticate, (req, res) => {
  res.json({
    success: true,
    data: {
      failMode: process.env.FAIL_MODE || 'open',
      defaultAlgorithm: process.env.DEFAULT_ALGORITHM || 'token_bucket',
      analyticsEnabled: process.env.ENABLE_ANALYTICS === 'true',
      redisConnected: redisManager.isConnected()
    }
  });
});

/**
 * POST /admin/analytics/reset
 * Reset analytics
 */
router.post('/analytics/reset', authenticate, authorize('admin'), async (req, res) => {
  try {
    const success = await analyticsService.reset();
    
    if (success) {
      res.json({
        success: true,
        message: 'Analytics reset successfully'
      });
    } else {
      res.status(500).json({ error: 'Failed to reset analytics' });
    }
  } catch (error) {
    logger.error('Error resetting analytics:', error);
    res.status(500).json({ error: 'Failed to reset analytics' });
  }
});

module.exports = router;
