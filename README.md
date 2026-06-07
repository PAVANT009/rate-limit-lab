# Rate Limit Lab

A small Express project for learning practical rate limiting.

It includes:

- Redis-backed token bucket limiter using an atomic Lua script
- Redis-backed fixed window limiter
- Route-specific policies for login, search, reports, and public API routes
- Standard `429 Too Many Requests` responses
- `X-RateLimit-*` and `Retry-After` headers

## Setup

```bash
npm install
copy .env.example .env
docker compose up -d
npm run dev
```

Start Redis locally before running the server. On Windows, if PowerShell blocks `npm`, use:

```powershell
npm.cmd install
docker compose up -d
npm.cmd run dev
```

## Routes

```text
POST /login        5/minute per IP
GET  /search       30/minute per user or IP
POST /reports      3/hour per user or IP
GET  /public-api   1000/day per API key
GET  /health       no limit
```

Identity examples:

```bash
curl http://localhost:3000/search -H "x-user-id: user_123"
curl http://localhost:3000/public-api -H "x-api-key: key_abc"
```

## Things to Try

1. Hit `/login` 6 times quickly and observe the `429`.
2. Use two different `x-user-id` values on `/search` and verify the limits are separate.
3. Run two server instances on different ports with the same Redis URL and verify limits are shared.
4. Change `TRUST_PROXY=true`, then test how `X-Forwarded-For` affects IP identity.
