const organizationPath = '/api/core/organizations';
const organizationId = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const provider = '(?:openai|anthropic|gemini|deepseek|groq|mistral|openrouter|together|perplexity)';

const routes = [
  { pattern: /^\/api\/core\/organizations$/, methods: ['GET', 'POST'] },
  { pattern: new RegExp(`^${organizationPath}/${organizationId}/entitlements/check$`), methods: ['POST'] },
  { pattern: new RegExp(`^${organizationPath}/${organizationId}/byok/policy$`), methods: ['GET', 'PUT'] },
  { pattern: new RegExp(`^${organizationPath}/${organizationId}/byok/credentials$`), methods: ['GET'] },
  { pattern: new RegExp(`^${organizationPath}/${organizationId}/byok/credentials/${provider}$`), methods: ['PUT', 'DELETE'] },
  { pattern: new RegExp(`^${organizationPath}/${organizationId}/byok/generate/${provider}$`), methods: ['POST'] },
];

function coreUrl(baseUrl) {
  if (!baseUrl) return null;
  try {
    const url = new URL(baseUrl);
    if (url.username || url.password || url.search || url.hash) return null;
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) return null;
    return url.toString().replace(/\/$/, '');
  } catch { return null; }
}

export async function readCoreBody(request) {
  let raw = '';
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 64_000) return { status: 413, body: null };
  }
  try {
    const body = JSON.parse(raw);
    return body && typeof body === 'object' && !Array.isArray(body)
      ? { status: 200, body } : { status: 400, body: null };
  } catch { return { status: 400, body: null }; }
}

export async function forwardCoreRequest({ method, pathName, authorization, body, baseUrl, transport = fetch }) {
  const route = routes.find(item => item.pattern.test(pathName) && item.methods.includes(method));
  if (!route) return { status: 404, body: { error: 'Core route not found' } };

  const target = coreUrl(baseUrl);
  if (!target) return { status: 503, body: { error: 'Core API is not configured' } };

  const token = typeof authorization === 'string' && /^Bearer [A-Za-z0-9._~-]+$/.test(authorization)
    ? authorization : null;
  if (!token) return { status: 401, body: { error: 'Core authentication required' } };

  let payload;
  if (method === 'POST' || method === 'PUT') {
    if (body === null || typeof body !== 'object' || Array.isArray(body))
      return { status: 400, body: { error: 'Invalid JSON body' } };
    payload = JSON.stringify(body);
    if (payload.length > 64_000) return { status: 413, body: { error: 'Request body too large' } };
  }

  try {
    const response = await transport(`${target}${pathName.replace(/^\/api\/core/, '/v1')}`, {
      method,
      headers: { authorization: token, 'content-type': 'application/json' },
      ...(payload === undefined ? {} : { body: payload }),
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status === 204) return { status: 204, body: null };
    const raw = await response.text();
    if (raw.length > 1_000_000) return { status: 502, body: { error: 'Core response too large' } };
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch { return { status: 502, body: { error: 'Invalid Core response' } }; }
    return { status: response.status, body: parsed };
  } catch {
    return { status: 503, body: { error: 'Core API is unavailable' } };
  }
}
