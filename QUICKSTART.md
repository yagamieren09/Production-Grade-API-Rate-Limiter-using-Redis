# Quick Start Guide

## 🚀 5-Minute Setup

### Option 1: Docker (Fastest)

```bash
# 1. Clone and enter directory
git clone <repo-url>
cd instant-api-limiter

# 2. Start everything
docker-compose up -d

# 3. Access the dashboard
# Open http://localhost:3000
# Login: admin / admin123
```

That's it! 🎉

### Option 2: Manual Setup

```bash
# 1. Install dependencies
cd backend && npm install
cd ../frontend && npm install

# 2. Setup environment
cp backend/.env.example backend/.env

# 3. Start Redis
redis-server

# 4. Start backend (new terminal)
cd backend && npm start

# 5. Start frontend (new terminal)
cd frontend && npm run dev
```

---

## 🧪 Test It Out

### 1. Test Basic Rate Limiting

```bash
# Make requests (replace with your rate limit)
for i in {1..110}; do
  curl http://localhost:5000/api/test/public
  echo ""
done

# You should see 429 responses after the limit
```

### 2. Check Rate Limit Headers

```bash
curl -v http://localhost:5000/api/test/public

# Look for these headers:
# X-RateLimit-Limit: 100
# X-RateLimit-Remaining: 99
# X-RateLimit-Reset: ...
```

### 3. View Dashboard

1. Open http://localhost:3000
2. Login with `admin` / `admin123`
3. See real-time statistics and charts
4. View blocked requests

### 4. Create Custom Rule

```bash
# Get JWT token
TOKEN=$(curl -X POST http://localhost:5000/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' \
  | jq -r '.token')

# Create rule for specific IP
curl -X POST http://localhost:5000/api/admin/rules \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "ip",
    "identifier": "192.168.1.100",
    "rule": {
      "algorithm": "token_bucket",
      "limit": 50,
      "window": 60,
      "capacity": 50,
      "refillRate": 5,
      "burst": 10,
      "enabled": true
    }
  }'
```

### 5. Run Load Test

```bash
cd backend
node tests/load-test.js
```

---

## 📚 Next Steps

1. Read the full [README.md](README.md)
2. Check [API.md](API.md) for complete API documentation
3. Configure your rate limits via the dashboard
4. Integrate into your application

---

## 🔧 Common Issues

### Port Already in Use
```bash
# Check what's using port 5000
lsof -i :5000

# Kill the process or change PORT in .env
```

### Redis Connection Failed
```bash
# Check if Redis is running
redis-cli ping
# Should respond: PONG

# Start Redis
redis-server
```

### Cannot Access Dashboard
```bash
# Check if frontend is running
curl http://localhost:3000

# Check Docker logs
docker-compose logs frontend
```

---

## 💡 Pro Tips

1. **Use Token Bucket** for APIs with burst traffic
2. **Use Sliding Window** for strict rate enforcement
3. **Enable Analytics** to track abuse patterns
4. **Set up alerts** for high block rates
5. **Use fail-open mode** for better availability
6. **Whitelist** trusted IPs to bypass limits

---

## 🎯 Use Cases

### API Gateway
```javascript
app.use('/api', ipRateLimiter());
```

### User Dashboard
```javascript
app.use('/dashboard', userRateLimiter());
```

### Third-Party Integration
```javascript
app.use('/webhook', apiKeyRateLimiter());
```

### Sensitive Endpoints
```javascript
app.post('/payment', 
  multiLimiter(
    ipRateLimiter(),
    userRateLimiter()
  )
);
```

---

**Need help?** Check the full documentation or open an issue on GitHub.
