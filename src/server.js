import { createApp } from './app.js';
import { config } from './config.js';
import { createRedisClient } from './redisClient.js';

const redis = createRedisClient();
await redis.connect();

const app = createApp({ redis });

const server = app.listen(config.port, () => {
  console.log(`Rate Limit Lab listening on http://localhost:${config.port}`);
});

async function shutdown() {
  server.close(async () => {
    await redis.quit();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

