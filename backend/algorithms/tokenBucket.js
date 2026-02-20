const fs = require('fs');
const path = require('path');
const redisManager = require('../redis');
const logger = require('../utils/logger');

class TokenBucket {
  constructor() {
    this.luaScript = fs.readFileSync(
      path.join(__dirname, '../lua/token_bucket.lua'),
      'utf8'
    );
  }

  /**
   * Check rate limit using token bucket algorithm
   * @param {string} key - Rate limit key
   * @param {Object} config - Rate limit configuration
   * @returns {Object} - { allowed, remaining, resetTime }
   */
  async check(key, config) {
    const {
      capacity = 100,
      refillRate = 10, // tokens per second
      cost = 1,
      ttl = 3600
    } = config;

    const redisKey = `ratelimit:tb:${key}`;
    const currentTime = Math.floor(Date.now() / 1000);

    try {
      const redis = redisManager.getClient();
      
      const result = await redis.eval(
        this.luaScript,
        1,
        redisKey,
        capacity,
        refillRate,
        cost,
        currentTime,
        ttl
      );

      const [allowed, remaining, timeUntilRefill] = result;

      return {
        allowed: allowed === 1,
        remaining: Math.max(0, remaining),
        resetTime: Date.now() + (timeUntilRefill * 1000),
        limit: capacity,
        algorithm: 'token_bucket'
      };
    } catch (error) {
      logger.error('Token bucket check failed:', error);
      
      // Fail-open or fail-closed based on config
      const failOpen = process.env.FAIL_MODE === 'open';
      
      return {
        allowed: failOpen,
        remaining: failOpen ? capacity : 0,
        resetTime: Date.now() + 60000,
        limit: capacity,
        algorithm: 'token_bucket',
        error: true
      };
    }
  }

  /**
   * Get current bucket state
   */
  async getState(key) {
    const redisKey = `ratelimit:tb:${key}`;
    
    try {
      const redis = redisManager.getClient();
      const data = await redis.hmget(redisKey, 'tokens', 'last_refill');
      
      if (!data[0]) {
        return null;
      }

      return {
        tokens: parseFloat(data[0]),
        lastRefill: parseInt(data[1]),
        key: redisKey
      };
    } catch (error) {
      logger.error('Error getting bucket state:', error);
      return null;
    }
  }

  /**
   * Reset bucket
   */
  async reset(key) {
    const redisKey = `ratelimit:tb:${key}`;
    
    try {
      const redis = redisManager.getClient();
      await redis.del(redisKey);
      return true;
    } catch (error) {
      logger.error('Error resetting bucket:', error);
      return false;
    }
  }

  /**
   * Manually refill bucket
   */
  async refill(key, tokens) {
    const redisKey = `ratelimit:tb:${key}`;
    const currentTime = Math.floor(Date.now() / 1000);
    
    try {
      const redis = redisManager.getClient();
      await redis.hmset(redisKey, 'tokens', tokens, 'last_refill', currentTime);
      return true;
    } catch (error) {
      logger.error('Error refilling bucket:', error);
      return false;
    }
  }
}

module.exports = new TokenBucket();
