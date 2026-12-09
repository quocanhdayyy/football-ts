const assert = require('node:assert/strict');
const { startTestApi } = require('../helpers/api.cjs');
const { prisma } = require('../../src/config/prisma.ts');
const { createUser } = require('../../src/services/user.service.ts');

(async () => {
  const api = await startTestApi();
  const users = [], players = [], clubs = [], lists = [], requirements = [];
  const tag = `listapi${Date.now()}`;
  const password = 'PaginationTest123';
  try {
    for (const [index, role] of [[0, 'ADMIN'], [1, 'SCOUT'], [2, 'SCOUT']]) {
      users.push(await createUser({ username: `${tag}_${index}`, email: `${tag}_${index}@example.com`, password, role }));
    }
    const tokens = [];
    for (const user of users) tokens.push((await api.expect(200, 'POST', '/auth/login', { email: user.email, password })).accessToken);
    const [admin, a, b] = tokens;
    for (const [index, league] of [[0, 'Premier League'], [1, 'La Liga']]) {
      clubs.push(await prisma.club.create({ data: { name: `${tag} Club ${index}`, country: 'England', league, foundedYear: 2000 } }));
    }
    for (let i = 0; i < 24; i++) {
      players.push(await prisma.player.create({ data: {
        name: `${tag} Player ${String(i).padStart(2, '0')}`, dateOfBirth: new Date('2000-01-01'), nationality: 'England',
        position: i % 2 ? 'ST' : 'CM', marketValue: i === 0 ? null : '12345.67', height: 180, preferredFoot: 'RIGHT',
      } }));
    }
    const stats = [];
    for (const [index, season] of [[0, '2025/2026'], [1, '2025/2026'], [0, '2024/2025']]) {
      stats.push(await prisma.playerStats.create({ data: {
        playerId: players[index].id, season, appearances: 2, minutesPlayed: 180, goals: 0, assists: 0,
        yellowCards: 0, redCards: 0, tacklesWon: null, interceptions: null, keyPasses: null, passesCompleted: null, passesAttempted: null,
      } }));
    }
    for (const [index, league] of [[0, 'Premier League'], [1, 'La Liga']]) {
      await prisma.playerStatsMetrics.create({ data: {
        statsId: stats[index].id, method: 'TEST_ONLY', inputHash: 'a'.repeat(64), sourceHash: 'b'.repeat(64),
        values: {}, evidence: { leagues: [league] },
      } });
      await prisma.contract.create({ data: { playerId: players[index].id, clubId: clubs[index].id,
        startDate: new Date('2024-01-01'), endDate: new Date('2027-01-01'), salaryPerYear: '1234.56', status: index === 0 ? 'ACTIVE' : 'EXPIRED',
      } });
      await prisma.injuryHistory.create({ data: { playerId: players[index].id, injuryType: 'Test fixture', startDate: new Date('2025-01-01'), endDate: new Date('2025-01-03') } });
    }
    await prisma.playerClubSeason.createMany({ data: [
      { playerId: players[0].id, clubId: clubs[0].id, season: '2025/2026' },
      { playerId: players[0].id, clubId: clubs[1].id, season: '2025/2026' },
      { playerId: players[1].id, clubId: clubs[1].id, season: '2025/2026' },
    ] });
    for (const [owner, index] of [[users[1], 0], [users[1], 1], [users[2], 0]]) {
      requirements.push(await prisma.clubRequirement.create({ data: { userId: owner.id, clubId: clubs[index].id, position: index ? 'ST' : 'CM', minAge: 18, maxAge: 30, budget: 100000, salaryLimit: 5000, priority: 1 } }));
    }
    for (const [owner, index] of [[users[1], 0], [users[2], 1]]) {
      lists.push(await prisma.shortlist.create({ data: { userId: owner.id, name: `${tag} list ${index}` } }));
    }
    for (const [ownerIndex, playerIndex, requirementIndex] of [[0, 0, 0], [0, 1, 1], [1, 0, 2]]) {
      await prisma.shortlistItem.create({ data: { userId: lists[ownerIndex].userId, shortlistId: lists[ownerIndex].id, playerId: players[playerIndex].id, requirementId: requirements[requirementIndex].id } });
    }
    const page = async (url, token = admin) => {
      const result = await api.call('GET', url, undefined, token);
      assert.equal(result.status, 200, `${url}: ${JSON.stringify(result.body)}`);
      const { data, meta } = result.body;
      assert(Array.isArray(data));
      assert(meta && Number.isInteger(meta.total) && meta.total >= 0);
      assert(data.length <= meta.pageSize);
      return result.body;
    };
    const routes = ['clubs', 'players', 'player-stats', 'contracts', 'injury-history', 'users', 'club-requirements', 'shortlist-items', 'shortlist-lists', 'transfers', 'market-value-history', 'matching-inputs', 'player-data-verifications', 'notifications', 'scoring-configs', 'match-results', 'audit-logs', `shortlist-lists/${lists[0].id}/items`];
    for (const route of routes) {
      const first = await page(`/${route}`);
      assert.equal(first.meta.page, 1); assert.equal(first.meta.pageSize, 20);
      for (const query of ['page=0', 'page=-1', 'page=1.5', 'page=1&page=2', 'pageSize=101', 'pageSize=0', 'page=2147483647&pageSize=100', 'pageSize=20&pageSize=30', 'unsupported=true']) {
        await api.expect(400, 'GET', `/${route}?${query}`, undefined, admin);
      }
      const sized = await page(`/${route}?pageSize=1`);
      assert.equal(sized.meta.pageSize, 1);
      assert.equal(sized.meta.total, first.meta.total);
    }
    const first = await page(`/players?q=${tag.toUpperCase()}`);
    const second = await page(`/players?q=${tag}&page=2`);
    assert.equal(first.meta.total, 24); assert.equal(first.data.length, 20);
    assert.equal(second.meta.total, 24); assert.equal(second.data.length, 4);
    assert(!first.data.some(p => second.data.some(q => p.id === q.id)));
    assert.deepEqual([...first.data, ...second.data].map(p => p.id), players.map(p => p.id));
    assert.equal(first.data[0].marketValue, null); assert.equal(first.data[1].marketValue, '12345.67');
    assert.equal((await page(`/players?q=${tag}&position=rcm`)).meta.total, 12);
    const missing = await page(`/players?q=${tag}&page=99`);
    assert.deepEqual(missing.data, []); assert.equal(missing.meta.total, 24);
    assert.equal((await page(`/players?q=${tag}&league=Premier%20League`)).meta.total, 1);
    assert.equal((await page(`/players?q=${tag}&league=La%20Liga&position=CM`)).meta.total, 0);
    assert.equal((await page(`/players?q=${tag}&league=Premier%20League&season=2024%2F2025`)).meta.total, 0);
    assert.equal((await page(`/players?q=${tag}&season=2024%2F2025`)).meta.total, 1);
    assert.equal((await page(`/players?q=${tag}&clubId=${clubs[0].id}`)).meta.total, 1);
    assert.equal((await page(`/players?q=${tag}&clubId=${clubs[1].id}`)).meta.total, 2);
    assert.equal((await page(`/players?q=${tag}&clubId=${clubs[1].id}&league=Premier%20League&position=CM`)).meta.total, 1);
    assert.equal((await page(`/players?q=${tag}&clubId=${clubs[1].id}&season=2024%2F2025`)).meta.total, 0);
    for (const query of ['league=unknown', 'position=unknown', 'season=2025/2027', 'q=a&q=b', 'clubId=0', 'clubId=abc', 'clubId=1&clubId=2']) await api.expect(400, 'GET', `/players?${query}`, undefined, admin);
    assert.equal((await page(`/clubs?q=${tag}&league=premier%20league&country=england`)).meta.total, 1);
    const statList = await page(`/player-stats?playerId=${players[0].id}&season=2025%2F2026`);
    assert.equal(statList.meta.total, 1); assert.equal(statList.data[0].playerName, players[0].name);
    assert.equal(statList.data[0].tacklesWon, null); assert.equal(statList.data[0].passAccuracy, null);
    assert.equal(Object.hasOwn(statList.data[0], 'metrics'), false, 'Metrics provenance stays detail-only');
    assert.equal((await page(`/contracts?playerId=${players[0].id}&clubId=${clubs[0].id}&status=ACTIVE`)).meta.total, 1);
    assert.equal((await page(`/contracts?playerId=${players[0].id}&status=EXPIRED`)).meta.total, 0);
    assert.equal((await page(`/injury-history?playerId=${players[0].id}`)).data[0].daysMissed, 2);
    const userList = await page(`/users?q=${tag}&role=SCOUT`);
    assert.equal(userList.meta.total, 2); assert(userList.data.every(user => !Object.hasOwn(user, 'passwordHash')));
    await api.expect(403, 'GET', '/users?page=1', undefined, a);
    for (const url of ['/clubs', '/players', '/users', '/club-requirements', '/shortlist-items']) await api.expect(401, 'GET', url+'?page=0');
    assert.equal((await page(`/club-requirements?clubId=${clubs[0].id}&position=CM`, a)).meta.total, 1);
    assert.equal((await page(`/club-requirements?clubId=${clubs[0].id}&position=CM`, admin)).meta.total, 2);
    assert.equal((await page(`/shortlist-items?playerId=${players[0].id}`, a)).meta.total, 1);
    assert.equal((await page(`/shortlist-items?playerId=${players[0].id}`, admin)).meta.total, 2);
    assert.equal((await page(`/shortlist-items?requirementId=${requirements[0].id}`, b)).meta.total, 0);
    assert.equal((await page(`/shortlist-items?shortlistId=${lists[0].id}`, b)).meta.total, 0);
    await api.expect(404, 'GET', `/shortlist-lists/${lists[0].id}/items?page=1`, undefined, b);
    for (const route of ['/club-requirements', '/shortlist-items']) await api.expect(400, 'GET', `${route}?userId=${users[2].id}`, undefined, a);
    for (const [route, query] of [['/player-stats','playerId=0'], ['/player-stats','season=2025/2027'], ['/contracts','status=INVALID'], ['/injury-history','playerId=1&playerId=2'], ['/users','role=ROOT']]) {
      await api.expect(400, 'GET', `${route}?${query}`, undefined, admin);
    }
    console.log('PASS: All 18 list routes paginate, validate query parameters, preserve DTOs, filter correctly and isolate owners/counts.');
  } finally {
    const userIds = users.map(user => user.id), playerIds = players.map(player => player.id), clubIds = clubs.map(club => club.id);
    if (userIds.length) {
      await prisma.shortlistItem.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.shortlist.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.clubRequirement.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    if (playerIds.length) {
      await prisma.contract.deleteMany({ where: { playerId: { in: playerIds } } });
      await prisma.injuryHistory.deleteMany({ where: { playerId: { in: playerIds } } });
      await prisma.playerStats.deleteMany({ where: { playerId: { in: playerIds } } });
      await prisma.player.deleteMany({ where: { id: { in: playerIds } } });
    }
    if (clubIds.length) await prisma.club.deleteMany({ where: { id: { in: clubIds } } });
    await api.close(); await prisma.$disconnect();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
