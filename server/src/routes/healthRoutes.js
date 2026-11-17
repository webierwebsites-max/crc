import { Router } from 'express';
import mongoose from 'mongoose';
import { connectDB, lastConnectionError } from '../config/db.js';

const router = Router();

router.get('/health', async (req, res) => {
  let dbError = null;
  if (mongoose.connection.readyState !== 1) {
    try {
      const conn = await connectDB();
      if (!conn) {
        dbError = lastConnectionError || 'connectDB returned null';
      }
    } catch (err) {
      dbError = err.message;
      console.warn('[Health Check DB Notice]', err.message);
    }
  }

  const dbStatus = mongoose.connection.readyState;
  const statusMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  const mem = process.memoryUsage();

  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    service: 'Coast Road Capital API',
    version: '1.0.0 (Phase 1)',
    database: {
      state: statusMap[dbStatus] || 'unknown',
      connected: dbStatus === 1,
      hasUri: Boolean(process.env.MONGODB_URI),
      uriPrefix: process.env.MONGODB_URI ? process.env.MONGODB_URI.slice(0, 15) : null,
      error: lastConnectionError || dbError,
    },
    performance: {
      memoryUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
      memoryTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10,
      rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
    },
    phase: 'Phase 1 - Production Ready MERN Corporate Platform',
  });
});

router.get('/debug/db', async (req, res) => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    return res.status(500).json({ success: false, error: 'process.env.MONGODB_URI is undefined' });
  }

  try {
    const conn = await mongoose.createConnection(uri, {
      serverSelectionTimeoutMS: 10000,
    }).asPromise();
    const isReady = conn.readyState === 1;
    await conn.close();
    return res.json({
      success: true,
      connected: isReady,
      host: conn.host,
      name: conn.name,
    });
  } catch (err) {
    return res.json({
      success: false,
      message: err.message,
      name: err.name,
      reason: err.reason,
    });
  }
});

export default router;
