export function normalizePart(value) {
  return String(value || 'unknown').replace(/[^a-zA-Z0-9:._-]/g, '_');
}

export function ipIdentity(req) {
  return `ip:${normalizePart(req.ip)}`;
}

export function userOrIpIdentity(req) {
  const userId = req.get('x-user-id');
  return userId ? `user:${normalizePart(userId)}` : ipIdentity(req);
}

export function apiKeyIdentity(req) {
  const apiKey = req.get('x-api-key');
  return apiKey ? `api-key:${normalizePart(apiKey)}` : ipIdentity(req);
}

