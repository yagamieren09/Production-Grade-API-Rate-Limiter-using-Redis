-- Sliding Window Algorithm Lua Script
-- KEYS[1] = window key
-- ARGV[1] = limit (max requests)
-- ARGV[2] = window_size (in seconds)
-- ARGV[3] = current_time (timestamp in milliseconds)
-- ARGV[4] = unique_id (for this request)

local window_key = KEYS[1]
local limit = tonumber(ARGV[1])
local window_size = tonumber(ARGV[2])
local current_time = tonumber(ARGV[3])
local unique_id = ARGV[4]

-- Window start time
local window_start = current_time - (window_size * 1000)

-- Remove old entries outside the window
redis.call('ZREMRANGEBYSCORE', window_key, 0, window_start)

-- Count requests in current window
local request_count = redis.call('ZCARD', window_key)

-- Check if limit exceeded
local allowed = 0
local remaining = limit - request_count

if request_count < limit then
  -- Add current request
  redis.call('ZADD', window_key, current_time, unique_id)
  redis.call('EXPIRE', window_key, window_size + 1)
  allowed = 1
  remaining = limit - request_count - 1
end

-- Calculate reset time (oldest request + window)
local oldest_request = redis.call('ZRANGE', window_key, 0, 0, 'WITHSCORES')
local reset_time = current_time
if #oldest_request > 0 then
  reset_time = tonumber(oldest_request[2]) + (window_size * 1000)
end

-- Return [allowed, remaining, reset_time_ms]
return {allowed, remaining, reset_time}
