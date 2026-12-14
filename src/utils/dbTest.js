// Verifies the configured MongoDB connection without starting the API server.
// Run with: npm run db:test

require('dotenv').config();

const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/database');

async function main() {
  await connectDB();

  const { connection } = mongoose;
  const ping = await connection.db.admin().command({ ping: 1 });
  const collections = await connection.db.listCollections().toArray();

  console.log(`Database: ${connection.name}`);
  console.log(`Host: ${connection.host}:${connection.port}`);
  console.log(`Ping: ${ping.ok === 1 ? 'ok' : 'failed'}`);
  console.log(`Collections: ${collections.length}`);

  await disconnectDB();
}

main().catch(async (error) => {
  console.error('Database check failed:', error.message);
  try {
    await disconnectDB();
  } catch {
    // Ignore cleanup errors; the failure above is the real signal.
  }
  process.exitCode = 1;
});
