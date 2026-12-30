import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { forwardCoreRequest, readCoreBody } from '../src/services/lyriq_core_bridge.js';

const id = 'ba6653e8-60a2-41f2-8ae4-a805e4901e86';
const baseUrl = 'https://core.example/functions/v1/lyriq-core-api';
const calls = [];
const transport = async (url, init) => {
  calls.push({ url, init });
  return new Response(JSON.stringify({ allowed: false, value: null }), { status: 200 });
};

const options = { baseUrl, authorization: 'Bearer test-user-token', transport };
assert.deepEqual(await forwardCoreRequest({ ...options, method: 'GET', pathName: '/api/core/organizations', authorization: '' }),
  { status: 401, body: { error: 'Core authentication required' } });
assert.deepEqual(await forwardCoreRequest({ ...options, method: 'GET', pathName: '/api/core/organizations/other', body: null }),
  { status: 404, body: { error: 'Core route not found' } });
assert.deepEqual(await forwardCoreRequest({ ...options, method: 'PUT', pathName: `/api/core/organizations/${id}/byok/credentials/gemini`, body: { apiKey: 'x'.repeat(64) }, baseUrl: 'http://evil.example' }),
  { status: 503, body: { error: 'Core API is not configured' } });
assert.equal(calls.length, 0);

const result = await forwardCoreRequest({ ...options, method: 'POST', pathName: `/api/core/organizations/${id}/entitlements/check`, body: { product: 'agent-center', feature: 'agent.create' } });
assert.deepEqual(result, { status: 200, body: { allowed: false, value: null } });
assert.equal(calls[0].url, `${baseUrl}/v1/organizations/${id}/entitlements/check`);
assert.equal(calls[0].init.headers.authorization, 'Bearer test-user-token');
assert.deepEqual(JSON.parse(calls[0].init.body), { product: 'agent-center', feature: 'agent.create' });

const denied = await forwardCoreRequest({ ...options, method: 'GET', pathName: `/api/core/organizations/${id}/byok/credentials`, transport: async () => new Response('{"error":"Forbidden"}', { status: 403 }) });
assert.deepEqual(denied, { status: 403, body: { error: 'Forbidden' } });
assert.equal((await forwardCoreRequest({ ...options, method: 'DELETE', pathName: `/api/core/organizations/${id}/byok/credentials/gemini`, transport: async () => new Response(null, { status: 204 }) })).status, 204);
assert.equal((await forwardCoreRequest({ ...options, method: 'GET', pathName: '/api/core/organizations', transport: async () => { throw new Error('offline'); } })).status, 503);
assert.deepEqual(await readCoreBody(Readable.from(['{"apiKey":"secret"}'])), { status: 200, body: { apiKey: 'secret' } });
assert.equal((await readCoreBody(Readable.from(['bad json']))).status, 400);
assert.equal((await readCoreBody(Readable.from(['x'.repeat(64_001)]))).status, 413);

console.log('Core bridge checks passed');
