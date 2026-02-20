const redisManager = require('../redis');
const logger = require('../utils/logger');

class AnalyticsService {
  constructor() {
    this.enabled = process.env.ENABLE_ANALYTICS === 'true';
  }

  /**
   * Record a rate limit check
   */
  async recordCheck(data) {
    if (!this.enabled) return;

    const {
      key,
      type,
      allowed,
      algorithm,
      timestamp = Date.now()
    } = data;

    try {
      const redis = redisManager.getClient();
      const hour = new Date(timestamp).toISOString().slice(0, 13); // YYYY-MM-DDTHH
      
      // Increment counters
      const pipeline = redis.pipeline();
      
      // Global counters
      pipeline.hincrby('analytics:global', 'total_requests', 1);
      if (allowed) {
        pipeline.hincrby('analytics:global', 'allowed_requests', 1);
      } else {
        pipeline.hincrby('analytics:global', 'blocked_requests', 1);
      }
      
      // Hourly counters
      pipeline.hincrby(`analytics:hourly:${hour}`, 'total', 1);
      pipeline.hincrby(`analytics:hourly:${hour}`, allowed ? 'allowed' : 'blocked', 1);
      pipeline.expire(`analytics:hourly:${hour}`, 7 * 24 * 3600); // 7 days
      
      // Per-type counters
      pipeline.hincrby(`analytics:type:${type}`, 'total', 1);
      pipeline.hincrby(`analytics:type:${type}`, allowed ? 'allowed' : 'blocked', 1);
      
      // Per-algorithm counters
      pipeline.hincrby(`analytics:algorithm:${algorithm}`, 'total', 1);
      
      // Track top abusers (blocked requests)
      if (!allowed) {
        pipeline.zincrby('analytics:top_abusers', 1, `${type}:${key}`);
      }
      
      // Track request rate (requests per second)
      const second = Math.floor(timestamp / 1000);
      pipeline.incr(`analytics:rps:${second}`);
      pipeline.expire(`analytics:rps:${second}`, 300); // 5 minutes
      
      await pipeline.exec();
    } catch (error) {
      logger.error('Error recording analytics:', error);
    }
  }

  /**
   * Get global statistics
   */
  async getGlobalStats() {
    try {
      const redis = redisManager.getClient();
      const stats = await redis.hgetall('analytics:global');
      
      return {
        totalRequests: parseInt(stats.total_requests) || 0,
        allowedRequests: parseInt(stats.allowed_requests) || 0,
        blockedRequests: parseInt(stats.blocked_requests) || 0,
        blockRate: stats.total_requests 
          ? ((parseInt(stats.blocked_requests) || 0) / parseInt(stats.total_requests) * 100).toFixed(2)
          : 0
      };
    } catch (error) {
      logger.error('Error getting global stats:', error);
      return null;
    }
  }

  /**
   * Get hourly statistics for the last N hours
   */
  async getHourlyStats(hours = 24) {
    try {
      const redis = redisManager.getClient();
      const stats = [];
      const now = new Date();
      
      for (let i = 0; i < hours; i++) {
        const date = new Date(now - i * 3600000);
        const hour = date.toISOString().slice(0, 13);
        const data = await redis.hgetall(`analytics:hourly:${hour}`);
        
        stats.unshift({
          hour,
          total: parseInt(data.total) || 0,
          allowed: parseInt(data.allowed) || 0,
          blocked: parseInt(data.blocked) || 0
        });
      }
      
      return stats;
    } catch (error) {
      logger.error('Error getting hourly stats:', error);
      return [];
    }
  }

  /**
   * Get top abusers
   */
  async getTopAbusers(limit = 10) {
    try {
      const redis = redisManager.getClient();
      const abusers = await redis.zrevrange('analytics:top_abusers', 0, limit - 1, 'WITHSCORES');
      
      const result = [];
      for (let i = 0; i < abusers.length; i += 2) {
        const [type, identifier] = abusers[i].split(':');
        result.push({
          type,
          identifier,
          blockedRequests: parseInt(abusers[i + 1])
        });
      }
      
      return result;
    } catch (error) {
      logger.error('Error getting top abusers:', error);
      return [];
    }
  }

  /**
   * Get statistics by type
   */
  async getStatsByType() {
    try {
      const redis = redisManager.getClient();
      const types = ['ip', 'user', 'apikey'];
      const stats = {};
      
      for (const type of types) {
        const data = await redis.hgetall(`analytics:type:${type}`);
        stats[type] = {
          total: parseInt(data.total) || 0,
          allowed: parseInt(data.allowed) || 0,
          blocked: parseInt(data.blocked) || 0
        };
      }
      
      return stats;
    } catch (error) {
      logger.error('Error getting stats by type:', error);
      return {};
    }
  }

  /**
   * Get current requests per second
   */
  async getCurrentRPS() {
    try {
      const redis = redisManager.getClient();
      const now = Math.floor(Date.now() / 1000);
      const counts = [];
      
      // Get last 10 seconds
      for (let i = 0; i < 10; i++) {
        const count = await redis.get(`analytics:rps:${now - i}`);
        counts.push(parseInt(count) || 0);
      }
      
      // Average RPS
      const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
      
      return {
        current: counts[0],
        average: Math.round(avg),
        peak: Math.max(...counts)
      };
    } catch (error) {
      logger.error('Error getting RPS:', error);
      return { current: 0, average: 0, peak: 0 };
    }
  }

  /**
   * Reset all analytics
   */
  async reset() {
    try {
      const redis = redisManager.getClient();
      const keys = await redis.keys('analytics:*');
      
      if (keys.length > 0) {
        await redis.del(...keys);
      }
      
      logger.info('Analytics reset');
      return true;
    } catch (error) {
      logger.error('Error resetting analytics:', error);
      return false;
    }
  }

  /**
   * Record response time
   */
  async recordResponseTime(duration) {
    if (!this.enabled) return;

    try {
      const redis = redisManager.getClient();
      await redis.lpush('analytics:response_times', duration);
      await redis.ltrim('analytics:response_times', 0, 999); // Keep last 1000
    } catch (error) {
      logger.error('Error recording response time:', error);
    }
  }

  /**
   * Get average response time
   */
  async getAverageResponseTime() {
    try {
      const redis = redisManager.getClient();
      const times = await redis.lrange('analytics:response_times', 0, -1);
      
      if (times.length === 0) return 0;
      
      const sum = times.reduce((a, b) => a + parseFloat(b), 0);
      return (sum / times.length).toFixed(2);
    } catch (error) {
      logger.error('Error getting average response time:', error);
      return 0;
    }
  }
}

module.exports = new AnalyticsService();
