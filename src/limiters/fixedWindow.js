const fixedWindowScript = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local ttl = redis.call("PTTL", KEYS[1])
return { current, ttl }
`;

export async function fixedWindowLimit(redis, { key, limit, windowMs }) {
  const [currentRaw, ttlRaw] = await redis.eval(fixedWindowScript, {
    keys: [key],
    arguments: [String(windowMs)]
  });

  const current = Number(currentRaw);
  const ttl = Number(ttlRaw);
  const resetMs = Date.now() + Math.max(ttl, 0);
  const remaining = Math.max(limit - current, 0);

  return {
    allowed: current <= limit,
    limit,
    remaining,
    retryAfterSeconds: current > limit ? Math.ceil(ttl / 1000) : 0,
    resetTime: new Date(resetMs)
  };
}

