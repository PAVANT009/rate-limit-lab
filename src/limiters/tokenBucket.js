const tokenBucketScript = `
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill_per_ms = tonumber(ARGV[2])
local cost = tonumber(ARGV[3])
local now = tonumber(ARGV[4])
local ttl_ms = tonumber(ARGV[5])

local bucket = redis.call("HMGET", key, "tokens", "updated_at")
local tokens = tonumber(bucket[1])
local updated_at = tonumber(bucket[2])

if tokens == nil then
  tokens = capacity
  updated_at = now
end

local elapsed = math.max(0, now - updated_at)
tokens = math.min(capacity, tokens + (elapsed * refill_per_ms))

local allowed = 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
end

redis.call("HMSET", key, "tokens", tokens, "updated_at", now)
redis.call("PEXPIRE", key, ttl_ms)

local remaining = math.floor(tokens)
local retry_after_ms = 0
if allowed == 0 then
  retry_after_ms = math.ceil((cost - tokens) / refill_per_ms)
end

return { allowed, remaining, retry_after_ms }
`;

export async function tokenBucketLimit(redis, {
  key,
  capacity,
  refillRatePerSecond,
  cost = 1
}) {
  const refillPerMs = refillRatePerSecond / 1000;
  const now = Date.now();
  const ttlMs = Math.ceil((capacity / refillRatePerSecond) * 1000 * 2);

  const [allowedRaw, remainingRaw, retryAfterMsRaw] = await redis.eval(tokenBucketScript, {
    keys: [key],
    arguments: [
      String(capacity),
      String(refillPerMs),
      String(cost),
      String(now),
      String(ttlMs)
    ]
  });

  const retryAfterMs = Number(retryAfterMsRaw);

  return {
    allowed: Number(allowedRaw) === 1,
    limit: capacity,
    remaining: Number(remainingRaw),
    retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    resetTime: new Date(now + retryAfterMs)
  };
}

