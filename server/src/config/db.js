import mongoose from 'mongoose';

// Cached connection for Serverless environments (Vercel) to prevent connection leaks
let cachedConn = null;
let cachedPromise = null;
export let lastConnectionError = null;

export async function connectDB() {
  if (cachedConn && mongoose.connection.readyState === 1) {
    return cachedConn;
  }

  if (cachedPromise) {
    return cachedPromise;
  }

  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/coastroadcapital';

  cachedPromise = mongoose
    .connect(uri, {
      maxPoolSize: 20, // Maintain up to 20 concurrent socket connections
      minPoolSize: 1,  // Keep 1 socket ready in serverless container
      socketTimeoutMS: 45000, // Auto-close idle sockets after 45s
      serverSelectionTimeoutMS: 5000, // Rapid fallback if database is unreachable
      connectTimeoutMS: 10000,
      heartbeatFrequencyMS: 10000,
    })
    .then((conn) => {
      cachedConn = conn;
      lastConnectionError = null;
      console.log(`[CRC Database] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    })
    .catch((err) => {
      cachedPromise = null;
      lastConnectionError = err.message;
      console.error(`[CRC Database] Connection warning: ${err.message}`);
      console.log('[CRC Database] Running with memory fallback for inquiry handling if DB is unavailable.');
      return null;
    });

  return cachedPromise;
}

// Global connection event listeners for stability
mongoose.connection.on('disconnected', () => {
  console.warn('[CRC Database] MongoDB connection disconnected.');
});

mongoose.connection.on('reconnected', () => {
  console.log('[CRC Database] MongoDB connection re-established.');
});

mongoose.connection.on('error', (err) => {
  console.error('[CRC Database] MongoDB runtime error:', err.message);
});
