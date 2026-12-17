const { startTestApi } = require('../helpers/api.cjs');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/config/prisma.ts');

(async () => {
  const { call, close } = await startTestApi();
  const tag = Date.now();
  const password = 'RegisterTestPass123';
  const email = `register_${tag}@example.com`;
  try {
    // Successful sign-up returns a usable session and always a SCOUT.
    const created = await call('POST', '/auth/register', { username: `Reg_${tag}`, email: `  ${email.toUpperCase()} `, password });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const session = created.body.data;
    assert.match(session.accessToken, /^[a-f0-9]{64}$/);
    assert.equal(session.tokenType, 'Bearer');
    assert.equal(session.user.role, 'SCOUT');
    assert.equal(session.user.email, email);
    assert.equal(session.user.username, `reg_${tag}`);
    assert.equal('passwordHash' in session.user, false);

    const me = await call('GET', '/auth/me', undefined, session.accessToken);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.id, session.user.id);
    assert.equal((await call('POST', '/auth/login', { email, password })).status, 200);

    // A self-registered account has SCOUT permissions only.
    assert.equal((await call('GET', '/players', undefined, session.accessToken)).status, 200);
    assert.equal((await call('GET', '/users', undefined, session.accessToken)).status, 403);
    assert.equal((await call('POST', '/clubs', {}, session.accessToken)).status, 403);

    // Role cannot be chosen; nothing is created.
    const escalate = await call('POST', '/auth/register', { username: `admin_${tag}`, email: `admin_${tag}@example.com`, password, role: 'ADMIN' });
    assert.equal(escalate.status, 400);
    assert.equal(await prisma.user.count({ where: { email: `admin_${tag}@example.com` } }), 0);

    // Duplicate email/username, invalid input.
    assert.equal((await call('POST', '/auth/register', { username: `other_${tag}`, email, password })).status, 409);
    assert.equal((await call('POST', '/auth/register', { username: `reg_${tag}`, email: `other_${tag}@example.com`, password })).status, 409);
    for (const body of [
      {},
      { username: 'ab', email: `x_${tag}@example.com`, password },
      { username: `x_${tag}`, email: 'not-an-email', password },
      { username: `x_${tag}`, email: `x_${tag}@example.com`, password: 'short' },
      { username: `x_${tag}`, email: `x_${tag}@example.com` },
    ]) assert.equal((await call('POST', '/auth/register', body)).status, 400, JSON.stringify(body));

    // 10 attempts per hour per IP, counted apart from login.
    let limited;
    for (let i = 0; i < 12 && !limited; i++) {
      const result = await call('POST', '/auth/register', {});
      if (result.status === 429) limited = result;
    }
    assert(limited, 'register must be rate limited');
    assert.equal((await call('POST', '/auth/login', { email, password })).status, 200, 'register limit must not block login');

    console.log('PASS: Public register creates SCOUT with session; role injection blocked; duplicates 409; invalid input 400; separate rate limit.');
  } finally {
    await prisma.user.deleteMany({ where: { email: { in: [email, `admin_${tag}@example.com`] } } });
    await close();
    await prisma.$disconnect();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
