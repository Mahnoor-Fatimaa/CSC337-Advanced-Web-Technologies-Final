require('dotenv').config({ quiet: true });
const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { createDatabase } = require('./db');
const { createApp, logger } = require('./app');

async function startServer() {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is missing. Copy .env.example to .env and set a secret.');
    process.exit(1);
  }
  const db = await createDatabase();
  const server = http.createServer();
  const io = new Server(server, { cors: { origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000' } });
  server.on('request', createApp({ db, io }));

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) return next(new Error('Authentication required'));
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch { next(new Error('Invalid or expired token')); }
  });
  io.on('connection', socket => {
    if (socket.user.role === 'student') socket.join(`user:${socket.user.sub}`);
    if (socket.user.role === 'staff' || socket.user.role === 'admin') socket.join('staff');
  });

  const port = Number(process.env.PORT || 4000);
  server.listen(port, () => logger.info(`Clinic Booking API running at http://localhost:${port}`));
}

startServer().catch(error => { console.error('Failed to start the Clinic Booking API:', error); process.exit(1); });
