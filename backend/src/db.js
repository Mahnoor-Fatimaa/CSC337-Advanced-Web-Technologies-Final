// Storage adapter. The midterm used sql.js and rewrote a file after every
// change; Vercel functions have no persistent disk, so the same SQLite schema
// now runs on libSQL: a local file in development, a hosted database online.
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

function openClient() {
  const url = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL;
  if (url && !url.startsWith('file:')) {
    // Pure-JavaScript client: no native binary to bundle on Vercel.
    return require('@libsql/client/web').createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  if (process.env.VERCEL) throw new Error('TURSO_DATABASE_URL must be set on Vercel.');
  const file = url ? url.slice('file:'.length) : path.join(__dirname, '..', 'data', 'clinic-booking.sqlite');
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  return require('@libsql/client').createClient({ url: `file:${path.resolve(file)}` });
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('student','staff','admin')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS clinic_slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    clinic_name TEXT NOT NULL DEFAULT 'CUI Clinic',
    slot_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    capacity INTEGER NOT NULL CHECK(capacity > 0),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK(start_time < end_time)
  )`,
  `CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_id INTEGER NOT NULL REFERENCES clinic_slots(id),
    student_id INTEGER NOT NULL REFERENCES users(id),
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK(status IN ('pending','confirmed','completed','cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  'CREATE INDEX IF NOT EXISTS idx_slots_date ON clinic_slots(slot_date, start_time)',
  'CREATE INDEX IF NOT EXISTS idx_appointments_slot_status ON appointments(slot_id, status)',
  'CREATE INDEX IF NOT EXISTS idx_appointments_student ON appointments(student_id, status)',
];

// The two accounts named in the exam paper.
const EXAM_USERS = [
  ['student1', 'Student One', 'student1@cui.edu.pk', 'pass1234', 'student'],
  ['staff1', 'Staff One', 'staff1@cui.edu.pk', 'pass1234', 'staff'],
];
// Midterm demo accounts. Their passwords are published in the midterm README
// and one is an admin, so they are never created on a deployed server.
const MIDTERM_USERS = [
  ['student', 'Demo Student', 'student@cui.edu.pk', 'Student123!', 'student'],
  ['staff', 'Demo Staff', 'staff@cui.edu.pk', 'Staff123!', 'staff'],
  ['admin', 'Demo Admin', 'admin@cui.edu.pk', 'Admin123!', 'admin'],
];

function seedSlots() {
  const clinics = ['General Physician', 'Dental Clinic', 'Eye Clinic', 'Physiotherapy', 'Counselling', 'Nutrition Clinic'];
  const times = [['09:00', '09:30'], ['10:00', '10:30'], ['11:30', '12:00'], ['14:00', '14:30']];
  const slots = [];
  const day = new Date(Date.UTC(2027, 0, 4));
  while (slots.length < 60) {
    const weekday = day.getUTCDay();
    if (weekday !== 0 && weekday !== 6) {
      for (let i = 0; i < 2; i++) {
        const n = slots.length;
        const [start, end] = times[(n + Math.floor(n / 4)) % times.length];
        slots.push([clinics[n % clinics.length], day.toISOString().slice(0, 10), start, end, n % 5 === 4 ? 2 : 1]);
      }
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return slots;
}

async function createDatabase() {
  const client = openClient();
  async function execute(sql, args = []) {
    const result = await client.execute({ sql, args });
    return {
      rows: result.rows.map(row => Object.fromEntries(result.columns.map(c => [c, row[c]]))),
      changes: result.rowsAffected,
      lastInsertRowid: Number(result.lastInsertRowid ?? 0),
    };
  }
  // Same prepare().get/all/run shape as the midterm adapter, but asynchronous.
  const db = {
    prepare: sql => ({
      get: async (...args) => (await execute(sql, args)).rows[0],
      all: async (...args) => (await execute(sql, args)).rows,
      run: (...args) => execute(sql, args),
    }),
    close: () => client.close(),
  };

  await client.batch(SCHEMA, 'write');

  const users = process.env.NODE_ENV === 'production' ? EXAM_USERS : [...EXAM_USERS, ...MIDTERM_USERS];
  const existing = new Set((await db.prepare('SELECT username FROM users').all()).map(u => u.username));
  for (const [username, name, email, password, role] of users) {
    if (existing.has(username)) continue;
    await db.prepare('INSERT OR IGNORE INTO users(username,name,email,password_hash,role) VALUES(?,?,?,?,?)')
      .run(username, name, email, bcrypt.hashSync(password, 10), role);
  }
  // One guarded statement, so two servers starting together cannot seed twice.
  const slots = seedSlots();
  await db.prepare(`INSERT INTO clinic_slots(clinic_name,slot_date,start_time,end_time,capacity)
    SELECT * FROM (VALUES ${slots.map(() => '(?,?,?,?,?)').join(',')})
    WHERE NOT EXISTS (SELECT 1 FROM clinic_slots)`).run(...slots.flat());
  return db;
}
module.exports = { createDatabase };
