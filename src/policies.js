import { apiKeyIdentity, ipIdentity, userOrIpIdentity } from './identity.js';

export const policies = {
  login: {
    name: 'login',
    algorithm: 'fixed-window',
    identity: ipIdentity,
    limit: 5,
    windowMs: 60_000
  },
  search: {
    name: 'search',
    algorithm: 'token-bucket',
    identity: userOrIpIdentity,
    capacity: 30,
    refillRatePerSecond: 0.5
  },
  reports: {
    name: 'reports',
    algorithm: 'token-bucket',
    identity: userOrIpIdentity,
    capacity: 3,
    refillRatePerSecond: 3 / 3600
  },
  publicApi: {
    name: 'public-api',
    algorithm: 'fixed-window',
    identity: apiKeyIdentity,
    limit: 1000,
    windowMs: 24 * 60 * 60 * 1000
  }
};

