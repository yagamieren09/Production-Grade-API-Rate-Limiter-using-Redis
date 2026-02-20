const axios = require('axios');

const BASE_URL = process.env.API_URL || 'http://localhost:5000';

// Test configuration
const TESTS = {
  burst: {
    name: 'Burst Test',
    endpoint: '/api/test/public',
    concurrent: 50,
    total: 100
  },
  sustained: {
    name: 'Sustained Load Test',
    endpoint: '/api/test/public',
    concurrent: 10,
    total: 500,
    delay: 100
  },
  multi: {
    name: 'Multiple IPs Test',
    endpoint: '/api/test/public',
    ips: 10,
    requestsPerIp: 20
  }
};

class LoadTester {
  constructor() {
    this.results = {
      total: 0,
      success: 0,
      rateLimited: 0,
      errors: 0,
      responseTimes: []
    };
  }

  async makeRequest(endpoint, headers = {}) {
    const start = Date.now();
    try {
      const response = await axios.get(`${BASE_URL}${endpoint}`, { headers });
      const duration = Date.now() - start;
      this.results.responseTimes.push(duration);
      this.results.total++;
      
      if (response.status === 200) {
        this.results.success++;
        return { success: true, status: 200, duration };
      }
    } catch (error) {
      const duration = Date.now() - start;
      this.results.total++;
      
      if (error.response?.status === 429) {
        this.results.rateLimited++;
        return { success: false, status: 429, duration };
      } else {
        this.results.errors++;
        return { success: false, status: error.response?.status || 500, duration };
      }
    }
  }

  async burstTest(config) {
    console.log(`\n🚀 Running ${config.name}...`);
    console.log(`   Concurrent: ${config.concurrent}, Total: ${config.total}`);
    
    const batches = Math.ceil(config.total / config.concurrent);
    
    for (let i = 0; i < batches; i++) {
      const batchSize = Math.min(config.concurrent, config.total - (i * config.concurrent));
      const promises = [];
      
      for (let j = 0; j < batchSize; j++) {
        promises.push(this.makeRequest(config.endpoint));
      }
      
      await Promise.all(promises);
      process.stdout.write(`\r   Progress: ${Math.min((i + 1) * config.concurrent, config.total)}/${config.total}`);
    }
    
    console.log('\n');
  }

  async sustainedTest(config) {
    console.log(`\n🔥 Running ${config.name}...`);
    console.log(`   Concurrent: ${config.concurrent}, Total: ${config.total}, Delay: ${config.delay}ms`);
    
    const batches = Math.ceil(config.total / config.concurrent);
    
    for (let i = 0; i < batches; i++) {
      const batchSize = Math.min(config.concurrent, config.total - (i * config.concurrent));
      const promises = [];
      
      for (let j = 0; j < batchSize; j++) {
        promises.push(this.makeRequest(config.endpoint));
      }
      
      await Promise.all(promises);
      process.stdout.write(`\r   Progress: ${Math.min((i + 1) * config.concurrent, config.total)}/${config.total}`);
      
      if (config.delay && i < batches - 1) {
        await new Promise(resolve => setTimeout(resolve, config.delay));
      }
    }
    
    console.log('\n');
  }

  async multiIpTest(config) {
    console.log(`\n🌐 Running ${config.name}...`);
    console.log(`   IPs: ${config.ips}, Requests per IP: ${config.requestsPerIp}`);
    
    const promises = [];
    
    for (let i = 0; i < config.ips; i++) {
      const ip = `192.168.1.${i + 1}`;
      
      for (let j = 0; j < config.requestsPerIp; j++) {
        promises.push(
          this.makeRequest(config.endpoint, { 'X-Forwarded-For': ip })
        );
      }
    }
    
    await Promise.all(promises);
    console.log('');
  }

  printResults() {
    const avgResponseTime = this.results.responseTimes.reduce((a, b) => a + b, 0) / this.results.responseTimes.length;
    const successRate = (this.results.success / this.results.total * 100).toFixed(2);
    const rateLimitedRate = (this.results.rateLimited / this.results.total * 100).toFixed(2);
    
    console.log('\n📊 Test Results:');
    console.log('─'.repeat(50));
    console.log(`   Total Requests:      ${this.results.total}`);
    console.log(`   Successful:          ${this.results.success} (${successRate}%)`);
    console.log(`   Rate Limited:        ${this.results.rateLimited} (${rateLimitedRate}%)`);
    console.log(`   Errors:              ${this.results.errors}`);
    console.log(`   Avg Response Time:   ${avgResponseTime.toFixed(2)}ms`);
    console.log(`   Min Response Time:   ${Math.min(...this.results.responseTimes)}ms`);
    console.log(`   Max Response Time:   ${Math.max(...this.results.responseTimes)}ms`);
    console.log('─'.repeat(50) + '\n');
  }

  reset() {
    this.results = {
      total: 0,
      success: 0,
      rateLimited: 0,
      errors: 0,
      responseTimes: []
    };
  }
}

async function main() {
  console.log('🧪 Rate Limiter Load Testing Suite');
  console.log(`🎯 Target: ${BASE_URL}\n`);

  const tester = new LoadTester();

  // Test 1: Burst
  await tester.burstTest(TESTS.burst);
  tester.printResults();
  tester.reset();

  // Wait before next test
  console.log('⏳ Waiting 10 seconds before next test...\n');
  await new Promise(resolve => setTimeout(resolve, 10000));

  // Test 2: Sustained Load
  await tester.sustainedTest(TESTS.sustained);
  tester.printResults();
  tester.reset();

  // Wait before next test
  console.log('⏳ Waiting 10 seconds before next test...\n');
  await new Promise(resolve => setTimeout(resolve, 10000));

  // Test 3: Multiple IPs
  await tester.multiIpTest(TESTS.multi);
  tester.printResults();

  console.log('✅ All tests completed!\n');
}

// Run tests
main().catch(console.error);
