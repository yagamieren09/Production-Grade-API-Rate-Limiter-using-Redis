const Redis = require('ioredis');
const logger = require('./utils/logger');

class RedisManager {
  constructor() {
    this.client = null;
    this.subscriber = null;
    this.publisher = null;
    this.connected = false;
  }

  async connect() {
    try {
      const config = {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        db: parseInt(process.env.REDIS_DB) || 0,
        retryStrategy: (times) => {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        lazyConnect: true
      };

      // Main client
      this.client = new Redis(config);
      
      // Pub/Sub clients (separate connections)
      this.subscriber = new Redis(config);
      this.publisher = new Redis(config);

      // Connect all clients
      await Promise.all([
        this.client.connect(),
        this.subscriber.connect(),
        this.publisher.connect()
      ]);

      this.setupEventHandlers();
      this.connected = true;
      
      logger.info('Redis connected successfully');
      return true;
    } catch (error) {
      logger.error('Redis connection failed:', error);
      this.connected = false;
      throw error;
    }
  }

  setupEventHandlers() {
    this.client.on('error', (err) => {
      logger.error('Redis Client Error:', err);
      this.connected = false;
    });

    this.client.on('reconnecting', () => {
      logger.info('Redis Client reconnecting...');
    });

    this.client.on('ready', () => {
      logger.info('Redis Client ready');
      this.connected = true;
    });

    this.subscriber.on('error', (err) => {
      logger.error('Redis Subscriber Error:', err);
    });

    this.publisher.on('error', (err) => {
      logger.error('Redis Publisher Error:', err);
    });
  }

  isConnected() {
    return this.connected && this.client && this.client.status === 'ready';
  }

  async disconnect() {
    try {
      await Promise.all([
        this.client?.quit(),
        this.subscriber?.quit(),
        this.publisher?.quit()
      ]);
      this.connected = false;
      logger.info('Redis disconnected');
    } catch (error) {
      logger.error('Error disconnecting Redis:', error);
    }
  }

  getClient() {
    return this.client;
  }

  getSubscriber() {
    return this.subscriber;
  }

  getPublisher() {
    return this.publisher;
  }

  // Execute Lua script
  async evalScript(script, numKeys, ...args) {
    if (!this.isConnected()) {
      throw new Error('Redis not connected');
    }
    return this.client.eval(script, numKeys, ...args);
  }

  // Atomic operations
  async multi(commands) {
    if (!this.isConnected()) {
      throw new Error('Redis not connected');
    }
    const pipeline = this.client.multi();
    commands.forEach(cmd => pipeline[cmd.method](...cmd.args));
    return pipeline.exec();
  }
}

// Singleton instance
const redisManager = new RedisManager();

module.exports = redisManager;
