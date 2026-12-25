// Booking rules shared by the midterm routes and the /api/v1 routes.
const NEXT_STATUS = { pending: 'confirmed', confirmed: 'completed' };

function createBookingService(db) {
  return {
    // The capacity check and the insert are a single SQL statement, so two
    // students racing for the last place cannot both succeed.
    async book(slotId, studentId) {
      const slot = await db.prepare('SELECT * FROM clinic_slots WHERE id=? AND is_active=1').get(slotId);
      if (!slot) return { kind: 'not_found' };
      const info = await db.prepare(`INSERT INTO appointments(slot_id,student_id,status)
        SELECT s.id, ?, 'pending' FROM clinic_slots s
        WHERE s.id=? AND s.is_active=1 AND s.capacity >
          (SELECT COUNT(*) FROM appointments a WHERE a.slot_id=s.id AND a.status IN ('pending','confirmed'))`)
        .run(studentId, slotId);
      if (info.changes === 0) return { kind: 'conflict' };
      const appointment = await db.prepare('SELECT * FROM appointments WHERE id=?').get(info.lastInsertRowid);
      return { kind: 'created', appointment, slot };
    },

    // Forward-only: pending -> confirmed -> completed.
    async advance(id, next) {
      const row = await db.prepare('SELECT * FROM appointments WHERE id=?').get(id);
      if (!row) return { kind: 'not_found' };
      if (!next || NEXT_STATUS[row.status] !== next) return { kind: 'invalid', current: row.status };
      const info = await db.prepare('UPDATE appointments SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?')
        .run(next, id, row.status);
      if (info.changes === 0) return { kind: 'invalid', current: row.status };
      return { kind: 'updated', appointment: await db.prepare('SELECT * FROM appointments WHERE id=?').get(id) };
    },
  };
}
module.exports = { createBookingService };
