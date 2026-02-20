const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const redisManager = require('../redis');
const logger = require('../utils/logger');

class SlidingWindow {
  constructor() {
    this.luaScript = fs.readFileSync(
      path.join(__dirname, '../lua/sliding_window.lua'),
      'utf8'
    );
  }

  /**
   * Check rate limit using sliding window algorithm
   * @param {string} key - Rate limit key
   * @param {Object} config - Rate limit configuration
   * @returns {Object} - { allowed, remaining, resetTime }
   */
  async check(key, config) {
    const {
      limit = 100,
      window = 60, // seconds
      ttl = 3600
    } = config;

    const redisKey = `ratelimit:sw:${key}`;
    const currentTime = Date.now();
    const uniqueId = `${currentTime}-${uuidv4()}`;

    try {
      const redis = redisManager.getClient();
      
      const result = await redis.eval(
        this.luaScript,
        1,
        redisKey,
        limit,
        window,
        currentTime,
        uniqueId
      );

      const [allowed, remaining, resetTime] = result;

      return {
        allowed: allowed === 1,
        remaining: Math.max(0, remaining),
        resetTime: parseInt(resetTime),
        limit: limit,
        algorithm: 'sliding_window'
      };
    } catch (error) {
      logger.error('Sliding window check failed:', error);
      
      // Fail-open or fail-closed based on config
      const failOpen = process.env.FAIL_MODE === 'open';
      
      return {
        allowed: failOpen,
        remaining: failOpen ? limit : 0,
        resetTime: Date.now() + (window * 1000),
        limit: limit,
        algorithm: 'sliding_window',
        error: true
      };
    }
  }

  /**
   * Get current window state
   */
  async getState(key) {
    const redisKey = `ratelimit:sw:${key}`;
    
    try {
      const redis = redisManager.getClient();
      const currentTime = Date.now();
      
      // Get all requests in current window
      const requests = await redis.zrangebyscore(
        redisKey,
        '-inf',
        '+inf',
        'WITHSCORES'
      );
      
      if (!requests || requests.length === 0) {
        return null;
      }

      // Parse requests
      const requestList = [];
      for (let i = 0; i < requests.length; i += 2) {
        requestList.push({
          id: requests[i],
          timestamp: parseInt(requests[i + 1])
        });
      }

      return {
        count: requestList.length,
        requests: requestList,
        key: redisKey,
        currentTime
      };
    } catch (error) {
      logger.error('Error getting window state:', error);
      return null;
    }
  }

  /**
   * Reset window
   */
  async reset(key) {
    const redisKey = `ratelimit:sw:${key}`;
    
    try {
      const redis = redisManager.getClient();
      await redis.del(redisKey);
      return true;
    } catch (error) {
      logger.error('Error resetting window:', error);
      return false;
    }
  }

  /**
   * Get request count in window
   */
  async getCount(key, windowStart = 0) {
    const redisKey = `ratelimit:sw:${key}`;
    
    try {
      const redis = redisManager.getClient();
      const count = await redis.zcount(redisKey, windowStart, '+inf');
      return count;
    } catch (error) {
      logger.error('Error getting request count:', error);
      return 0;
    }
  }
}

module.exports = new SlidingWindow();
