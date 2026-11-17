import { Router } from 'express';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';

const router = Router();

router.get('/health', async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    try {
      await connectDB();
    } catch (err) {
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
    },
    performance: {
      memoryUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
      memoryTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10,
      rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
    },
    phase: 'Phase 1 - Production Ready MERN Corporate Platform',
  });
});

export default router;
