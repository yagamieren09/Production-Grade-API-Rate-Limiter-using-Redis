-- Token Bucket Algorithm Lua Script
-- KEYS[1] = bucket key
-- ARGV[1] = capacity (max tokens)
-- ARGV[2] = refill_rate (tokens per second)
-- ARGV[3] = requested_tokens (usually 1)
-- ARGV[4] = current_time (timestamp in seconds)
-- ARGV[5] = ttl (time to live in seconds)

local bucket_key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill_rate = tonumber(ARGV[2])
local requested_tokens = tonumber(ARGV[3])
local current_time = tonumber(ARGV[4])
local ttl = tonumber(ARGV[5])

-- Get current bucket state
local bucket_data = redis.call('HMGET', bucket_key, 'tokens', 'last_refill')
local tokens = tonumber(bucket_data[1])
local last_refill = tonumber(bucket_data[2])

-- Initialize bucket if it doesn't exist
if not tokens then
  tokens = capacity
  last_refill = current_time
end

-- Calculate tokens to add based on time elapsed
local time_elapsed = current_time - last_refill
local tokens_to_add = time_elapsed * refill_rate

-- Refill bucket
tokens = math.min(capacity, tokens + tokens_to_add)

-- Try to consume tokens
local allowed = 0
if tokens >= requested_tokens then
  tokens = tokens - requested_tokens
  allowed = 1
end

-- Update bucket state
redis.call('HMSET', bucket_key, 'tokens', tokens, 'last_refill', current_time)
redis.call('EXPIRE', bucket_key, ttl)

-- Return [allowed, remaining_tokens, time_until_refill]
local time_until_refill = 0
if allowed == 0 and refill_rate > 0 then
  time_until_refill = math.ceil((requested_tokens - tokens) / refill_rate)
end

return {allowed, math.floor(tokens), time_until_refill}
