// The /api/v1 contract from the final exam paper.
const express = require('express');
const bcrypt = require('bcryptjs');
const { signToken, authenticate, allow } = require('./auth');

const SLOT_SQL = `SELECT s.*, (SELECT COUNT(*) FROM appointments a
  WHERE a.slot_id=s.id AND a.status IN ('pending','confirmed')) AS booked FROM clinic_slots s`;
const BOOKING_SQL = `SELECT a.*, s.clinic_name, s.slot_date, s.start_time, s.end_time,
  u.name AS student_name, u.username AS student_username
  FROM appointments a JOIN clinic_slots s ON s.id=a.slot_id JOIN users u ON u.id=a.student_id`;

const toResource = row => ({
  id: row.id, name: row.clinic_name, date: row.slot_date, startTime: row.start_time, endTime: row.end_time,
  capacity: row.capacity, booked: row.booked, available: Math.max(0, row.capacity - row.booked),
});
const utc = value => `${value.replace(' ', 'T')}Z`;
const toBooking = row => ({
  id: row.id, resourceId: row.slot_id, status: row.status,
  createdAt: utc(row.created_at), updatedAt: utc(row.updated_at),
  resource: { id: row.slot_id, name: row.clinic_name, date: row.slot_date, startTime: row.start_time, endTime: row.end_time },
});
const toStaffBooking = row => ({ ...toBooking(row), student: { name: row.student_name, username: row.student_username } });

const parseId = value => (/^[1-9]\d{0,9}$/.test(String(value)) ? Number(value) : null);
const clamp = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n > 0 ? Math.min(n, max) : fallback;
};

module.exports = function createV1Router({ db, bookings, onSlotChanged, onStatusChanged }) {
  const router = express.Router();

  router.post('/auth/login', async (req, res) => {
    const { username, password } = req.body;
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password)
      return res.status(422).json({ error: 'VALIDATION_ERROR', message: 'Username and password are required.' });
    const user = await db.prepare('SELECT * FROM users WHERE username=?').get(username.trim().toLowerCase());
    if (!user || !bcrypt.compareSync(password, user.password_hash))
      return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Username or password is incorrect.' });
    const safe = { id: user.id, username: user.username, name: user.name, email: user.email, role: user.role };
    res.json({ accessToken: signToken(safe), user: safe });
  });

  router.get('/resources', async (req, res) => {
    const limit = clamp(req.query.limit, 9, 100);
    const page = clamp(req.query.page, 1, 1_000_000);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    const where = `WHERE s.is_active=1 AND (s.clinic_name LIKE ? ESCAPE '\\' OR s.slot_date LIKE ? ESCAPE '\\' OR s.start_time LIKE ? ESCAPE '\\')`;
    const args = [like, like, like];
    const [count, rows] = await Promise.all([
      db.prepare(`SELECT COUNT(*) AS n FROM clinic_slots s ${where}`).get(...args),
      db.prepare(`${SLOT_SQL} ${where} ORDER BY s.slot_date,s.start_time,s.id LIMIT ? OFFSET ?`).all(...args, limit, (page - 1) * limit),
    ]);
    res.json({
      data: rows.map(toResource),
      meta: { page, limit, total: count.n, totalPages: Math.max(1, Math.ceil(count.n / limit)) },
    });
  });

  router.get('/resources/:id', async (req, res) => {
    const id = parseId(req.params.id);
    const row = id && await db.prepare(`${SLOT_SQL} WHERE s.id=? AND s.is_active=1`).get(id);
    if (!row) return res.status(404).json({ error: 'NOT_FOUND', message: 'Clinic slot not found.' });
    res.json(toResource(row));
  });

  router.post('/bookings', authenticate, allow('student'), async (req, res) => {
    const slotId = parseId(req.body.resourceId);
    if (!slotId) return res.status(422).json({ error: 'VALIDATION_ERROR', message: 'A valid resourceId is required.' });
    const result = await bookings.book(slotId, req.user.sub);
    if (result.kind === 'not_found')
      return res.status(422).json({ error: 'SLOT_NOT_FOUND', message: 'This clinic slot does not exist.' });
    if (result.kind === 'conflict')
      return res.status(409).json({ error: 'SLOT_ALREADY_TAKEN', message: 'Slot already taken. Please choose another clinic slot.' });
    await onSlotChanged(slotId, 'booked');
    res.status(201).json(toBooking(await db.prepare(`${BOOKING_SQL} WHERE a.id=?`).get(result.appointment.id)));
  });

  router.get('/bookings/mine', authenticate, allow('student'), async (req, res) => {
    const rows = await db.prepare(`${BOOKING_SQL} WHERE a.student_id=? ORDER BY a.id DESC`).all(req.user.sub);
    res.json({ data: rows.map(toBooking) });
  });

  // Not in the exam table: the staff dashboard needs every appointment.
  router.get('/bookings', authenticate, allow('staff', 'admin'), async (req, res) => {
    const rows = await db.prepare(`${BOOKING_SQL} ORDER BY a.id DESC LIMIT 200`).all();
    res.json({ data: rows.map(toStaffBooking) });
  });

  router.patch('/bookings/:id/status', authenticate, allow('staff', 'admin'), async (req, res) => {
    const id = parseId(req.params.id);
    const { status } = req.body;
    if (!['pending', 'confirmed', 'completed'].includes(status))
      return res.status(422).json({ error: 'VALIDATION_ERROR', message: 'Status must be confirmed or completed.' });
    const result = id ? await bookings.advance(id, status) : { kind: 'not_found' };
    if (result.kind === 'not_found') return res.status(404).json({ error: 'NOT_FOUND', message: 'Appointment not found.' });
    if (result.kind === 'invalid')
      return res.status(409).json({ error: 'INVALID_STATE_TRANSITION', message: `Cannot change a ${result.current} appointment to ${status}. Allowed flow: pending, confirmed, completed.` });
    await onStatusChanged(result.appointment);
    res.json(toStaffBooking(await db.prepare(`${BOOKING_SQL} WHERE a.id=?`).get(id)));
  });

  return router;
};
