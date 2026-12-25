const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clinic-api-'));
process.env.TURSO_DATABASE_URL = `file:${path.join(dir, 'test.sqlite')}`;
process.env.JWT_SECRET = 'test-secret';
process.env.LOG_LEVEL = 'silent';
const { createDatabase } = require('../src/db');
const { createApp } = require('../src/app');

let server, db, base, student, staff;
async function call(method, url, { token, body } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json(), headers: res.headers };
}
const login = (username, password = 'pass1234') => call('POST', '/api/v1/auth/login', { body: { username, password } });

before(async () => {
  db = await createDatabase();
  const io = { emit() {}, to: () => io };
  server = createApp({ db, io }).listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  student = (await login('student1')).body.accessToken;
  staff = (await login('staff1')).body.accessToken;
});
after(() => {
  server.close();
  db.close();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* Windows may still hold the file */ }
});

test('login returns a token and role, and rejects a wrong password', async () => {
  const ok = await login('student1');
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.role, 'student');
  assert.equal(ok.body.user.password_hash, undefined);
  assert.equal((await login('student1', 'wrong')).status, 401);
});

test('resources are public, paginated and searchable; unknown id is 404', async () => {
  const page = await call('GET', '/api/v1/resources?page=2&limit=5');
  assert.equal(page.body.data.length, 5);
  assert.deepEqual(page.body.meta, { page: 2, limit: 5, total: 60, totalPages: 12 });
  const dental = await call('GET', '/api/v1/resources?q=dental');
  assert.ok(dental.body.meta.total > 0 && dental.body.data.every(r => r.name === 'Dental Clinic'));
  assert.equal((await call('GET', '/api/v1/resources?q=%25')).body.meta.total, 0);
  assert.equal((await call('GET', '/api/v1/resources/1')).status, 200);
  assert.equal((await call('GET', '/api/v1/resources/99999')).status, 404);
});

test('booking: 401, 403, 422, 201, then 409', async () => {
  const body = { resourceId: 1 };
  assert.equal((await call('POST', '/api/v1/bookings', { body })).status, 401);
  assert.equal((await call('POST', '/api/v1/bookings', { body, token: staff })).status, 403);
  assert.equal((await call('POST', '/api/v1/bookings', { body: {}, token: student })).status, 422);
  const created = await call('POST', '/api/v1/bookings', { body, token: student });
  assert.equal(created.status, 201);
  const conflict = await call('POST', '/api/v1/bookings', { body, token: student });
  assert.equal(conflict.status, 409);
  assert.match(conflict.body.message, /Slot already taken/);
  const mine = await call('GET', '/api/v1/bookings/mine', { token: student });
  assert.deepEqual(mine.body.data.map(b => b.id), [created.body.id]);
});

test('simultaneous requests for one place create exactly one booking', async () => {
  const results = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/api/v1/bookings', { body: { resourceId: 2 }, token: student })));
  assert.deepEqual(results.map(r => r.status).sort(), [201, ...Array(7).fill(409)]);
});

test('status changes are staff only and forward only', async () => {
  const { body: b } = await call('POST', '/api/v1/bookings', { body: { resourceId: 3 }, token: student });
  const patch = (status, token) => call('PATCH', `/api/v1/bookings/${b.id}/status`, { body: { status }, token });
  assert.equal((await patch('confirmed', student)).status, 403);
  assert.equal((await patch('completed', staff)).status, 409);
  assert.equal((await patch('confirmed', staff)).body.status, 'confirmed');
  assert.equal((await patch('pending', staff)).status, 409);
  assert.equal((await patch('completed', staff)).body.status, 'completed');
  assert.equal((await patch('nonsense', staff)).status, 422);
});

test('midterm routes still work', async () => {
  const signIn = await call('POST', '/api/auth/login', { body: { email: 'student@cui.edu.pk', password: 'Student123!' } });
  assert.equal(signIn.status, 200);
  const token = signIn.body.token;
  assert.equal((await call('GET', '/api/auth/me', { token })).body.user.role, 'student');
  assert.equal((await call('GET', '/api/clinic-slots', { token })).body.length, 60);
  const admin = (await call('POST', '/api/auth/login', { body: { email: 'admin@cui.edu.pk', password: 'Admin123!' } })).body.token;
  const slot = await call('POST', '/api/clinic-slots', { token: admin, body: { date: '2027-06-01', startTime: '09:00', endTime: '09:30', capacity: 1 } });
  assert.equal(slot.status, 201);
  assert.equal(slot.body.available, 1);
  const made = await call('POST', '/api/appointments', { token, body: { slotId: slot.body.id } });
  assert.equal(made.status, 201);
  assert.equal((await call('POST', '/api/appointments', { token, body: { slotId: slot.body.id } })).status, 409);
  assert.equal((await call('DELETE', `/api/clinic-slots/${slot.body.id}`, { token: admin })).status, 409);
  assert.equal((await call('GET', `/api/clinic-slots/${slot.body.id}/appointments`, { token: admin })).body.length, 1);
  assert.equal((await call('PATCH', `/api/appointments/${made.body.id}/status`, { token: admin, body: { status: 'confirmed' } })).status, 200);
  assert.equal((await call('PATCH', `/api/appointments/${made.body.id}/cancel`, { token })).body.status, 'cancelled');
  assert.equal((await call('PATCH', `/api/clinic-slots/${slot.body.id}`, { token: admin, body: { capacity: 3 } })).body.capacity, 3);
  assert.equal((await call('GET', '/api/appointments', { token })).status, 403);
  const registered = await call('POST', '/api/auth/register', { body: { name: 'New Student', email: 'new@example.com', password: 'longenough1' } });
  assert.equal(registered.status, 201);
});

test('correlation id is echoed and health reports the database', async () => {
  const res = await fetch(`${base}/api/health`, { headers: { 'x-correlation-id': 'abc-123' } });
  assert.equal(res.headers.get('x-correlation-id'), 'abc-123');
  assert.equal((await res.json()).database, 'up');
});
