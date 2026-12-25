// Vercel entry point. Socket.IO needs one long-running server, so live events are off here.
const { createDatabase } = require('../src/db');
const { createApp } = require('../src/app');

const noop = { emit() {}, to: () => noop };
let appPromise;

module.exports = async (req, res) => {
  appPromise ??= createDatabase().then(db => createApp({ db, io: noop }));
  try {
    (await appPromise)(req, res);
  } catch (error) {
    appPromise = undefined; // retry on the next request instead of caching the failure
    console.error(error);
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', message: 'The clinic database is unavailable.' });
  }
};
