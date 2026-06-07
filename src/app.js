import express from 'express';
import { config } from './config.js';
import { rateLimiter } from './middleware/rateLimiter.js';
import { policies } from './policies.js';

export function createApp({ redis }) {
  const app = express();

  app.set('trust proxy', config.trustProxy);
  app.use(express.json());

  app.get('/health', (req, res) => {
    res.json({ ok: true });
  });

  app.post('/login', rateLimiter({ redis, policy: policies.login }), (req, res) => {
    res.json({ ok: true, route: 'login' });
  });

  app.get('/search', rateLimiter({ redis, policy: policies.search }), (req, res) => {
    res.json({ ok: true, route: 'search', query: req.query.q || null });
  });

  app.post('/reports', rateLimiter({ redis, policy: policies.reports }), (req, res) => {
    res.status(202).json({ ok: true, route: 'reports', status: 'queued' });
  });

  app.get('/public-api', rateLimiter({ redis, policy: policies.publicApi }), (req, res) => {
    res.json({ ok: true, route: 'public-api' });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }

    return res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  });

  return app;
}

