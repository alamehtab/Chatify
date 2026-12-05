const http = require('http');
const mongoose = require('mongoose');
const { port } = require('./src/config/env');
const connectDB = require('./src/config/db');
const app = require('./src/app');
const { initSockets } = require('./src/sockets');

async function start() {
  await connectDB();
  const server = http.createServer(app);
  initSockets(server);
  server.listen(port, () => console.log(`Server running on port ${port}`));

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
