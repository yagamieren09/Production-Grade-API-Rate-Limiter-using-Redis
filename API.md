# API Documentation

## Base URL
```
http://localhost:5000/api
```

## Authentication

Most admin endpoints require JWT authentication. Include the token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

---

## Admin Endpoints

### POST /admin/login
Authenticate and get JWT token.

**Request Body:**
```json
{
  "username": "admin",
  "password": "admin123"
}
```

**Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "username": "admin",
    "role": "admin"
  }
}
```

---

### GET /admin/stats
Get comprehensive statistics.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "data": {
    "global": {
      "totalRequests": 1500,
      "allowedRequests": 1350,
      "blockedRequests": 150,
      "blockRate": "10.00"
    },
    "hourly": [
      {
        "hour": "2024-01-29T10",
        "total": 100,
        "allowed": 90,
        "blocked": 10
      }
    ],
    "topAbusers": [
      {
        "type": "ip",
        "identifier": "192.168.1.100",
        "blockedRequests": 45
      }
    ],
    "byType": {
      "ip": { "total": 800, "allowed": 750, "blocked": 50 },
      "user": { "total": 500, "allowed": 450, "blocked": 50 },
      "apikey": { "total": 200, "allowed": 150, "blocked": 50 }
    },
    "rps": {
      "current": 15,
      "average": 12,
      "peak": 25
    }
  }
}
```

---

### GET /admin/rules
List all rate limit rules.

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `type` (optional): Filter by type (ip, user, apikey)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "type": "ip",
      "identifier": "192.168.1.1",
      "algorithm": "token_bucket",
      "limit": 100,
      "window": 60,
      "capacity": 100,
      "refillRate": 10,
      "burst": 20,
      "enabled": true
    }
  ]
}
```

---

### GET /admin/rules/:type/:identifier
Get specific rule.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "data": {
    "algorithm": "token_bucket",
    "limit": 100,
    "window": 60,
    "capacity": 100,
    "refillRate": 10,
    "burst": 20,
    "enabled": true
  }
}
```

---

### POST /admin/rules
Create or update rate limit rule.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "type": "ip",
  "identifier": "192.168.1.1",
  "rule": {
    "algorithm": "token_bucket",
    "limit": 100,
    "window": 60,
    "capacity": 100,
    "refillRate": 10,
    "burst": 20,
    "enabled": true
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Rule created/updated successfully"
}
```

---

### DELETE /admin/rules/:type/:identifier
Delete rate limit rule.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "message": "Rule deleted successfully"
}
```

---

### GET /admin/state/:type/:key
Get current rate limiter state for a key.

**Headers:** `Authorization: Bearer <token>`

**Response (Token Bucket):**
```json
{
  "success": true,
  "data": {
    "rule": {
      "algorithm": "token_bucket",
      "capacity": 100,
      "refillRate": 10
    },
    "state": {
      "tokens": 85.5,
      "lastRefill": 1706529600,
      "key": "ratelimit:tb:192.168.1.1"
    }
  }
}
```

**Response (Sliding Window):**
```json
{
  "success": true,
  "data": {
    "rule": {
      "algorithm": "sliding_window",
      "limit": 100,
      "window": 60
    },
    "state": {
      "count": 15,
      "requests": [
        {
          "id": "1706529600000-uuid",
          "timestamp": 1706529600000
        }
      ],
      "key": "ratelimit:sw:192.168.1.1",
      "currentTime": 1706529660000
    }
  }
}
```

---

### POST /admin/reset/:type/:key
Reset rate limiter for a key.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "message": "Rate limiter reset successfully"
}
```

---

### GET /admin/health
Health check endpoint.

**Response:**
```json
{
  "success": true,
  "status": "healthy",
  "redis": "connected",
  "avgResponseTime": "3.45ms",
  "uptime": 12345.67,
  "timestamp": "2024-01-29T10:30:00.000Z"
}
```

---

### GET /admin/config
Get current configuration.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "data": {
    "failMode": "open",
    "defaultAlgorithm": "token_bucket",
    "analyticsEnabled": true,
    "redisConnected": true
  }
}
```

---

### POST /admin/config/cache/clear
Clear configuration cache.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "message": "Config cache cleared"
}
```

---

### POST /admin/analytics/reset
Reset all analytics data.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "message": "Analytics reset successfully"
}
```

---

## Test Endpoints

### GET /test/public
Public endpoint with IP rate limiting.

**Response:**
```json
{
  "success": true,
  "message": "Public endpoint accessed successfully",
  "timestamp": "2024-01-29T10:30:00.000Z",
  "ip": "192.168.1.1"
}
```

**Response Headers:**
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 99
X-RateLimit-Reset: 2024-01-29T10:31:00.000Z
X-RateLimit-Algorithm: token_bucket
```

---

### GET /test/user
User-specific rate limiting (requires optional auth).

**Headers (optional):** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "message": "User endpoint accessed successfully",
  "user": { "id": 123, "role": "user" },
  "timestamp": "2024-01-29T10:30:00.000Z"
}
```

---

### GET /test/apikey
API key rate limiting.

**Headers:** `X-API-Key: your-api-key`

**Response:**
```json
{
  "success": true,
  "message": "API key endpoint accessed successfully",
  "apiKey": "your-api-key",
  "timestamp": "2024-01-29T10:30:00.000Z"
}
```

---

### GET /test/multi
Multiple rate limiters (IP + User).

**Response:**
```json
{
  "success": true,
  "message": "Multi-limiter endpoint accessed successfully",
  "ip": "192.168.1.1",
  "user": null,
  "timestamp": "2024-01-29T10:30:00.000Z"
}
```

---

### POST /test/heavy
Simulates heavy operation.

**Response:**
```json
{
  "success": true,
  "message": "Heavy operation completed",
  "timestamp": "2024-01-29T10:30:00.000Z"
}
```

---

### GET /test/unlimited
Endpoint without rate limiting.

**Response:**
```json
{
  "success": true,
  "message": "Unlimited endpoint - no rate limiting",
  "timestamp": "2024-01-29T10:30:00.000Z"
}
```

---

### GET /test/info
Information about test endpoints.

**Response:**
```json
{
  "success": true,
  "message": "Rate limiter test endpoints",
  "endpoints": [...]
}
```

---

## Rate Limit Response (429)

When rate limit is exceeded:

**Status Code:** `429 Too Many Requests`

**Headers:**
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 2024-01-29T10:31:00.000Z
Retry-After: 60
```

**Response Body:**
```json
{
  "error": "Too Many Requests",
  "message": "Rate limit exceeded. Please try again later.",
  "limit": 100,
  "remaining": 0,
  "resetTime": "2024-01-29T10:31:00.000Z",
  "retryAfter": 60
}
```

---

## Error Responses

### 401 Unauthorized
```json
{
  "error": "Unauthorized",
  "message": "No authorization header provided"
}
```

### 403 Forbidden
```json
{
  "error": "Forbidden",
  "message": "Insufficient permissions"
}
```

### 404 Not Found
```json
{
  "error": "Not Found",
  "message": "The requested endpoint does not exist",
  "path": "/api/invalid"
}
```

### 500 Internal Server Error
```json
{
  "error": "Internal Server Error",
  "message": "An unexpected error occurred"
}
```
