const express = require('express');
const crypto = require('crypto');
const path = require('path');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const NodeCache = require('node-cache');
const pino = require('pino');
const { signToken, authenticate, allow } = require('./auth');
const { createBookingService } = require('./bookings');
const createV1Router = require('./v1');

const logger = pino({ level: process.env.LOG_LEVEL || 'info', base: { service: 'clinic-api' } });

// io is the Socket.IO server, or a no-op where sockets are unavailable (Vercel).
function createApp({ db, io }) {
  const app = express();
  const bookings = createBookingService(db);
  const cache = new NodeCache({ stdTTL: Number(process.env.CACHE_TTL_SECONDS || 60), checkperiod: 0 });

  app.use((req,res,next) => {
    const given = req.get('x-correlation-id');
    const correlationId = given && /^[\w.:-]{1,128}$/.test(given) ? given : crypto.randomUUID();
    const started = Date.now();
    res.set('x-correlation-id', correlationId);
    req.log = logger.child({ correlationId });
    req.log.info({ method:req.method, path:req.path }, 'request received');
    res.on('finish', () => req.log.info({ method:req.method, path:req.path, status:res.statusCode, durationMs:Date.now()-started }, 'request completed'));
    next();
  });
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000' }));
  app.use(express.json());
  app.use((req,res,next) => { req.body ??= {}; next(); });
  app.use(express.static(path.join(__dirname, '..', 'public')));

  const activeCountSql = `SELECT COUNT(*) AS n FROM appointments
    WHERE slot_id=? AND status IN ('pending','confirmed')`;
  async function slotView(row) {
    const booked = (await db.prepare(activeCountSql).get(row.id)).n;
    return { ...row, is_active: Boolean(row.is_active), booked, available: Math.max(0, row.capacity - booked) };
  }
  function invalidateSlots(slotId) {
    cache.del('clinic-slots:active:v1');
    if (slotId) cache.del(`clinic-slot:${slotId}`);
  }
  async function emitAvailability(slot, action) {
    const view = await slotView(slot);
    const payload = { slotId: slot.id, date: slot.slot_date, startTime: slot.start_time,
      availableCount: view.available, action };
    io.emit('availability:changed', payload);
    if (view.available === 0) io.emit('slot:taken', { slotId: slot.id, date: slot.slot_date, startTime: slot.start_time, remaining: 0 });
  }

  async function onStatusChanged(appointment) {
    invalidateSlots(appointment.slot_id);
    io.to(`user:${appointment.student_id}`).emit('appointment:updated',{appointmentId:appointment.id,status:appointment.status,updatedAt:appointment.updated_at});
  }
  async function onSlotChanged(slotId, action) {
    invalidateSlots(slotId);
    await emitAvailability(await db.prepare('SELECT * FROM clinic_slots WHERE id=?').get(slotId), action);
  }

  app.get('/api/health', async (req,res) => {
    try {
      await db.prepare('SELECT 1 AS ok').get();
      res.json({ status:'ok', service:'CUI Clinic Booking API', database:'up' });
    } catch (err) {
      req.log.error({ err }, 'database check failed');
      res.status(503).json({ status:'error', service:'CUI Clinic Booking API', database:'down' });
    }
  });

  app.use('/api/v1', createV1Router({ db, bookings, onSlotChanged, onStatusChanged }));

  // Public self-registration is restricted to student accounts. Staff/admin accounts
  // must be provisioned by an administrator rather than chosen during sign-up.
  app.post('/api/auth/register', async (req,res) => {
    const { name, email, password } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (cleanName.length < 2 || cleanName.length > 80)
      return res.status(400).json({ error:'VALIDATION_ERROR', message:'Name must be between 2 and 80 characters.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 160)
      return res.status(400).json({ error:'VALIDATION_ERROR', message:'Enter a valid email address.' });
    if (typeof password !== 'string' || password.length < 8 || password.length > 72)
      return res.status(400).json({ error:'VALIDATION_ERROR', message:'Password must be at least 8 characters.' });
    const existing = await db.prepare('SELECT id FROM users WHERE email=?').get(cleanEmail);
    if (existing) return res.status(409).json({ error:'EMAIL_ALREADY_REGISTERED', message:'An account with this email already exists. Please sign in.' });
    try {
      const passwordHash = bcrypt.hashSync(password, 10);
      const info = await db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)')
        .run(cleanName, cleanEmail, passwordHash, 'student');
      const safeUser = { id:info.lastInsertRowid, name:cleanName, email:cleanEmail, role:'student' };
      return res.status(201).json({ token:signToken(safeUser), user:safeUser });
    } catch (error) {
      if (String(error.message).toLowerCase().includes('unique'))
        return res.status(409).json({ error:'EMAIL_ALREADY_REGISTERED', message:'An account with this email already exists. Please sign in.' });
      throw error;
    }
  });

  app.post('/api/auth/login', async (req,res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error:'VALIDATION_ERROR', message:'Email and password are required.' });
    const user = await db.prepare('SELECT id,name,email,password_hash,role FROM users WHERE email=?').get(String(email).toLowerCase().trim());
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error:'INVALID_CREDENTIALS', message:'Email or password is incorrect.' });
    }
    const safeUser = { id:user.id, name:user.name, email:user.email, role:user.role };
    res.json({ token:signToken(safeUser), user:safeUser });
  });

  app.get('/api/auth/me', authenticate, async (req,res) => {
    const user = await db.prepare('SELECT id,name,email,role FROM users WHERE id=?').get(req.user.sub);
    if (!user) return res.status(401).json({ error:'INVALID_USER' });
    res.json({ user });
  });

  // Catalogue A: students may read; staff/admin have full CRUD.
  app.get('/api/clinic-slots', authenticate, async (req,res) => {
    const cached = cache.get('clinic-slots:active:v1');
    if (cached) return res.set('X-Cache','HIT').json(cached);
    const rows = await db.prepare('SELECT * FROM clinic_slots WHERE is_active=1 ORDER BY slot_date,start_time').all();
    const result = await Promise.all(rows.map(slotView));
    cache.set('clinic-slots:active:v1', result);
    res.set('X-Cache','MISS').json(result);
  });
  app.get('/api/clinic-slots/:id', authenticate, async (req,res) => {
    const key = `clinic-slot:${req.params.id}`;
    let row = cache.get(key);
    if (!row) {
      row = await db.prepare('SELECT * FROM clinic_slots WHERE id=? AND is_active=1').get(req.params.id);
      if (!row) return res.status(404).json({ error:'NOT_FOUND' });
      row = await slotView(row); cache.set(key,row);
      return res.set('X-Cache','MISS').json(row);
    }
    res.set('X-Cache','HIT').json(row);
  });
  app.post('/api/clinic-slots', authenticate, allow('staff','admin'), async (req,res) => {
    const { clinicName='CUI Clinic', date, startTime, endTime, capacity } = req.body || {};
    if (!date || !startTime || !endTime || startTime >= endTime || !Number.isInteger(Number(capacity)) || Number(capacity)<1)
      return res.status(400).json({ error:'VALIDATION_ERROR', message:'Provide a date, valid time range and positive integer capacity.' });
    const info = await db.prepare(`INSERT INTO clinic_slots(clinic_name,slot_date,start_time,end_time,capacity,created_by)
      VALUES(?,?,?,?,?,?)`).run(clinicName,date,startTime,endTime,Number(capacity),req.user.sub);
    invalidateSlots();
    const row = await db.prepare('SELECT * FROM clinic_slots WHERE id=?').get(info.lastInsertRowid);
    await emitAvailability(row,'created');
    res.status(201).json(await slotView(row));
  });
  app.patch('/api/clinic-slots/:id', authenticate, allow('staff','admin'), async (req,res) => {
    const old = await db.prepare('SELECT * FROM clinic_slots WHERE id=? AND is_active=1').get(req.params.id);
    if (!old) return res.status(404).json({ error:'NOT_FOUND' });
    const date = req.body.date ?? old.slot_date;
    const startTime = req.body.startTime ?? old.start_time;
    const endTime = req.body.endTime ?? old.end_time;
    const capacity = Number(req.body.capacity ?? old.capacity);
    const booked = (await db.prepare(activeCountSql).get(old.id)).n;
    if (startTime >= endTime || !Number.isInteger(capacity) || capacity < 1 || capacity < booked)
      return res.status(400).json({ error:'VALIDATION_ERROR', message:'Invalid slot values; capacity cannot be below current bookings.' });
    await db.prepare(`UPDATE clinic_slots SET slot_date=?,start_time=?,end_time=?,capacity=? WHERE id=?`)
      .run(date,startTime,endTime,capacity,old.id);
    invalidateSlots(old.id);
    const row = await db.prepare('SELECT * FROM clinic_slots WHERE id=?').get(old.id);
    await emitAvailability(row,'updated');
    res.json(await slotView(row));
  });
  app.delete('/api/clinic-slots/:id', authenticate, allow('staff','admin'), async (req,res) => {
    const row = await db.prepare('SELECT * FROM clinic_slots WHERE id=? AND is_active=1').get(req.params.id);
    if (!row) return res.status(404).json({ error:'NOT_FOUND' });
    const booked = (await db.prepare(activeCountSql).get(row.id)).n;
    if (booked > 0) return res.status(409).json({ error:'SLOT_HAS_ACTIVE_APPOINTMENTS', message:'Cancel or complete active appointments before removing this slot.' });
    await db.prepare('UPDATE clinic_slots SET is_active=0 WHERE id=?').run(row.id);
    invalidateSlots(row.id);
    await emitAvailability({ ...row, is_active:0 },'deleted');
    res.status(204).end();
  });

  // Booking B: capacity check + insert are atomic (see bookings.js); over-capacity returns 409.
  app.post('/api/appointments', authenticate, allow('student'), async (req,res) => {
    const slotId = Number(req.body.slotId);
    if (!Number.isInteger(slotId) || slotId<1) return res.status(400).json({ error:'VALIDATION_ERROR', message:'A valid slotId is required.' });
    const result = await bookings.book(slotId, req.user.sub);
    if (result.kind==='not_found') return res.status(404).json({ error:'SLOT_NOT_FOUND' });
    if (result.kind==='conflict') return res.status(409).json({ error:'SLOT_ALREADY_TAKEN', message:'This clinic slot has no remaining capacity.' });
    invalidateSlots(slotId);
    io.emit('availability:changed', { slotId, availableCount: (await slotView(result.slot)).available, action:'booked' });
    const currentSlot = await db.prepare('SELECT * FROM clinic_slots WHERE id=?').get(slotId);
    if ((await slotView(currentSlot)).available===0) io.emit('slot:taken',{slotId,date:currentSlot.slot_date,startTime:currentSlot.start_time,remaining:0});
    io.to(`user:${req.user.sub}`).emit('appointment:updated', { appointmentId:result.appointment.id,status:'pending',updatedAt:result.appointment.updated_at });
    res.status(201).json(result.appointment);
  });

  app.get('/api/appointments/mine', authenticate, allow('student'), async (req,res) => {
    const rows = await db.prepare(`SELECT a.*, s.clinic_name,s.slot_date,s.start_time,s.end_time
      FROM appointments a JOIN clinic_slots s ON s.id=a.slot_id
      WHERE a.student_id=? ORDER BY a.created_at DESC`).all(req.user.sub);
    res.json(rows);
  });
  app.get('/api/appointments', authenticate, allow('staff','admin'), async (req,res) => {
    const rows = await db.prepare(`SELECT a.*,u.name AS student_name,u.email AS student_email,
      s.clinic_name,s.slot_date,s.start_time,s.end_time
      FROM appointments a JOIN users u ON u.id=a.student_id
      JOIN clinic_slots s ON s.id=a.slot_id ORDER BY a.created_at DESC`).all();
    res.json(rows);
  });
  app.get('/api/clinic-slots/:id/appointments', authenticate, allow('staff','admin'), async (req,res) => {
    const slot = await db.prepare('SELECT id FROM clinic_slots WHERE id=?').get(req.params.id);
    if (!slot) return res.status(404).json({ error:'SLOT_NOT_FOUND' });
    const rows = await db.prepare(`SELECT a.*,u.name AS student_name,u.email AS student_email
      FROM appointments a JOIN users u ON u.id=a.student_id
      WHERE a.slot_id=? ORDER BY a.created_at DESC`).all(req.params.id);
    res.json(rows);
  });
  app.get('/api/appointments/:id', authenticate, async (req,res) => {
    const row = await db.prepare(`SELECT a.*,u.name AS student_name,s.slot_date,s.start_time,s.end_time
      FROM appointments a JOIN users u ON u.id=a.student_id JOIN clinic_slots s ON s.id=a.slot_id
      WHERE a.id=?`).get(req.params.id);
    if (!row) return res.status(404).json({ error:'NOT_FOUND' });
    if (req.user.role==='student' && row.student_id!==req.user.sub)
      return res.status(403).json({ error:'FORBIDDEN', message:'You may only view your own appointment.' });
    res.json(row);
  });
  app.patch('/api/appointments/:id/cancel', authenticate, allow('student'), async (req,res) => {
    const row = await db.prepare('SELECT * FROM appointments WHERE id=?').get(req.params.id);
    if (!row) return res.status(404).json({ error:'NOT_FOUND' });
    if (row.student_id!==req.user.sub) return res.status(403).json({ error:'FORBIDDEN' });
    if (!['pending','confirmed'].includes(row.status))
      return res.status(409).json({ error:'INVALID_STATE_TRANSITION', message:'This appointment cannot be cancelled.' });
    await db.prepare(`UPDATE appointments SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(row.id);
    invalidateSlots(row.slot_id);
    const updated = await db.prepare('SELECT * FROM appointments WHERE id=?').get(row.id);
    const slot = await db.prepare('SELECT * FROM clinic_slots WHERE id=?').get(row.slot_id);
    await emitAvailability(slot,'cancelled');
    io.to(`user:${req.user.sub}`).emit('appointment:updated',{appointmentId:row.id,status:'cancelled',updatedAt:updated.updated_at});
    res.json(updated);
  });
  app.patch('/api/appointments/:id/status', authenticate, allow('staff','admin'), async (req,res) => {
    const result = await bookings.advance(req.params.id, req.body.status);
    if (result.kind==='not_found') return res.status(404).json({ error:'NOT_FOUND' });
    if (result.kind==='invalid')
      return res.status(409).json({ error:'INVALID_STATE_TRANSITION', message:'Allowed flow is pending → confirmed → completed; owner may cancel pending/confirmed.' });
    await onStatusChanged(result.appointment);
    res.json(result.appointment);
  });

  app.use((err,req,res,next) => {
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error:'BAD_REQUEST', message:'The request body could not be read.' });
    (req.log || logger).error({ err }, 'unhandled error');
    res.status(500).json({ error:'INTERNAL_SERVER_ERROR', message:'An unexpected server error occurred.' });
  });
  return app;
}
module.exports = { createApp, logger };
