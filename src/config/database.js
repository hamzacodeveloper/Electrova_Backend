const mongoose = require('mongoose');

let cachedConn = null;

async function connectDB() {
  if (cachedConn) return cachedConn;

  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/electrova';

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      family: 4,
    });

    cachedConn = conn;
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    throw error;
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState === 0) {
    console.log('⚠️  Already disconnected from MongoDB');
    return;
  }

  try {
    await mongoose.disconnect();
    cachedConn = null;
    console.log('✅ Disconnected from MongoDB');
  } catch (error) {
    console.error('❌ Disconnection error:', error.message);
    throw error;
  }
}

module.exports = { connectDB, disconnectDB };

// Connection event listeners
mongoose.connection.on('connected', () => {
  console.log('📡 Mongoose connected event');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('📡 Mongoose disconnected event');
});

// Process exit handling
process.on('SIGINT', async () => {
  try {
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('❌ Error during SIGINT shutdown:', err);
    process.exit(1);
  }
});