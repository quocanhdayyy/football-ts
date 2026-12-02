const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../../src/app.ts').default;

async function startTestApi() {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  const base = `${origin}/api`;

  const call = async (method, path, body, token) => {
    const response = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined || method === 'GET' ? {} : { body: JSON.stringify(body) }),
    });
    const raw = await response.text();
    const payload = !raw ? null : response.headers.get('content-type')?.includes('application/json')
      ? JSON.parse(raw) : raw;
    return { status: response.status, body: payload };
  };

  const expect = async (status, method, path, body, token) => {
    const result = await call(method, path, body, token);
    assert.equal(result.status, status, `${method} ${path}: ${JSON.stringify(result.body).slice(0, 1200)}`);
    return result.body?.data;
  };

  const close = () => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  });
  return { origin, base, call, expect, close };
}

module.exports = { startTestApi };
