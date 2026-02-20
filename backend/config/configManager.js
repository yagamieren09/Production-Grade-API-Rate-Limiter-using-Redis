const redisManager = require('../redis');
const logger = require('../utils/logger');

class ConfigManager {
  constructor() {
    this.cache = new Map();
    this.CHANNEL = 'ratelimit:config:updates';
  }

  /**
   * Initialize config manager and subscribe to updates
   */
  async init() {
    try {
      // Subscribe to config updates
      const subscriber = redisManager.getSubscriber();
      await subscriber.subscribe(this.CHANNEL);
      
      subscriber.on('message', (channel, message) => {
        if (channel === this.CHANNEL) {
          this.handleConfigUpdate(message);
        }
      });

      logger.info('Config manager initialized');
    } catch (error) {
      logger.error('Error initializing config manager:', error);
    }
  }

  /**
   * Handle config update message
   */
  handleConfigUpdate(message) {
    try {
      const update = JSON.parse(message);
      logger.info('Config update received:', update);
      
      // Clear cache to force reload
      if (update.key) {
        this.cache.delete(update.key);
      } else {
        this.cache.clear();
      }
    } catch (error) {
      logger.error('Error handling config update:', error);
    }
  }

  /**
   * Get rate limit rule for a key
   */
  async getRule(identifier, type = 'ip') {
    const cacheKey = `${type}:${identifier}`;
    
    // Check cache
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    try {
      const redis = redisManager.getClient();
      const ruleKey = `ratelimit:rules:${type}:${identifier}`;
      
      // Try specific rule
      let rule = await redis.hgetall(ruleKey);
      
      // If no specific rule, try default for type
      if (!rule || Object.keys(rule).length === 0) {
        const defaultKey = `ratelimit:rules:${type}:default`;
        rule = await redis.hgetall(defaultKey);
      }
      
      // If still no rule, use hardcoded defaults
      if (!rule || Object.keys(rule).length === 0) {
        rule = this.getDefaultRule(type);
      } else {
        // Parse numeric values
        rule = {
          algorithm: rule.algorithm || 'token_bucket',
          limit: parseInt(rule.limit) || 100,
          window: parseInt(rule.window) || 60,
          capacity: parseInt(rule.capacity) || 100,
          refillRate: parseFloat(rule.refillRate) || 10,
          burst: parseInt(rule.burst) || 20,
          enabled: rule.enabled === 'true' || rule.enabled === true
        };
      }
      
      // Cache the rule
      this.cache.set(cacheKey, rule);
      
      return rule;
    } catch (error) {
      logger.error('Error getting rule:', error);
      return this.getDefaultRule(type);
    }
  }

  /**
   * Get default rule for type
   */
  getDefaultRule(type) {
    const defaults = {
      ip: {
        algorithm: 'token_bucket',
        limit: 100,
        window: 60,
        capacity: 100,
        refillRate: 10,
        burst: 20,
        enabled: true
      },
      user: {
        algorithm: 'sliding_window',
        limit: 1000,
        window: 3600,
        capacity: 1000,
        refillRate: 100,
        burst: 50,
        enabled: true
      },
      apikey: {
        algorithm: 'token_bucket',
        limit: 5000,
        window: 3600,
        capacity: 5000,
        refillRate: 500,
        burst: 100,
        enabled: true
      }
    };

    return defaults[type] || defaults.ip;
  }

  /**
   * Set rate limit rule
   */
  async setRule(identifier, type, rule) {
    try {
      const redis = redisManager.getClient();
      const ruleKey = `ratelimit:rules:${type}:${identifier}`;
      
      await redis.hmset(ruleKey, rule);
      
      // Publish update
      await this.publishUpdate({ type, identifier, action: 'set' });
      
      // Clear cache
      this.cache.delete(`${type}:${identifier}`);
      
      logger.info(`Rule set for ${type}:${identifier}`);
      return true;
    } catch (error) {
      logger.error('Error setting rule:', error);
      return false;
    }
  }

  /**
   * Delete rate limit rule
   */
  async deleteRule(identifier, type) {
    try {
      const redis = redisManager.getClient();
      const ruleKey = `ratelimit:rules:${type}:${identifier}`;
      
      await redis.del(ruleKey);
      
      // Publish update
      await this.publishUpdate({ type, identifier, action: 'delete' });
      
      // Clear cache
      this.cache.delete(`${type}:${identifier}`);
      
      logger.info(`Rule deleted for ${type}:${identifier}`);
      return true;
    } catch (error) {
      logger.error('Error deleting rule:', error);
      return false;
    }
  }

  /**
   * List all rules
   */
  async listRules(type = null) {
    try {
      const redis = redisManager.getClient();
      const pattern = type 
        ? `ratelimit:rules:${type}:*` 
        : 'ratelimit:rules:*';
      
      const keys = await redis.keys(pattern);
      const rules = [];
      
      for (const key of keys) {
        const rule = await redis.hgetall(key);
        const parts = key.split(':');
        rules.push({
          type: parts[2],
          identifier: parts.slice(3).join(':'),
          ...rule
        });
      }
      
      return rules;
    } catch (error) {
      logger.error('Error listing rules:', error);
      return [];
    }
  }

  /**
   * Publish config update
   */
  async publishUpdate(update) {
    try {
      const publisher = redisManager.getPublisher();
      await publisher.publish(this.CHANNEL, JSON.stringify(update));
    } catch (error) {
      logger.error('Error publishing update:', error);
    }
  }

  /**
   * Clear all cached rules
   */
  clearCache() {
    this.cache.clear();
    logger.info('Config cache cleared');
  }
}

module.exports = new ConfigManager();
