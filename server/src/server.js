import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

import { connectDB } from './config/db.js';
import healthRoutes from './routes/healthRoutes.js';
import equipmentRoutes from './routes/equipmentRoutes.js';
import inquiryRoutes from './routes/inquiryRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import estimatorRoutes from './routes/estimatorRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { notFoundHandler, globalErrorHandler } from './middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// HTTP Response Compression (Gzip/Deflate) - reduces JSON payload sizes by ~80%
app.use(
  compression({
    filter: (req, res) => {
      if (req.headers['x-no-compression']) {
        return false;
      }
      return compression.filter(req, res);
    },
    level: 6, // optimal CPU vs ratio balance
    threshold: 1024, // only compress responses greater than 1KB
  })
);

// Security and utility middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS configuration supporting Vite development servers
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:3000',
  process.env.CORS_ORIGIN,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or same-origin)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, true); // Permissive for local development testing
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan('dev'));

// Static serving for uploaded and optimized media with browser caching headers
const uploadsDir = process.env.VERCEL
  ? path.join('/tmp', 'uploads')
  : path.resolve(__dirname, '../../client/public/uploads');

try {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
} catch (fsErr) {
  console.warn('[Storage Notice] Using ephemeral serverless storage in Vercel environment.');
}

app.use(
  '/uploads',
  express.static(uploadsDir, {
    maxAge: '7d',
    etag: true,
    lastModified: true,
  })
);

// Rate limiting for public submission endpoints
const submissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // Limit each IP to 30 submissions per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many submissions received from this network. Please wait a few moments before trying again.',
  },
});

// Serverless database connection middleware (ensures DB is connected on Vercel invocations)
app.use(async (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    try {
      await connectDB();
    } catch (err) {
      console.warn('[CRC Database Warning in Serverless]', err.message);
    }
  }
  next();
});

// Mount API routes
app.use('/api', healthRoutes);
app.use('/api', equipmentRoutes);
app.use('/api', estimatorRoutes);
app.use('/api/inquiries', submissionLimiter);
app.use('/api/bookings', submissionLimiter);
app.use('/api', inquiryRoutes);
app.use('/api', bookingRoutes);
app.use('/api', adminRoutes);

// 404 & Centralized Error Handler
app.use(notFoundHandler);
app.use(globalErrorHandler);

let serverInstance = null;

// Start server after connecting to database
async function startServer() {
  await connectDB();
  serverInstance = app.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(` COAST ROAD CAPITAL (CRC) API SERVER ONLINE`);
    console.log(` Port:        http://localhost:${PORT}`);
    console.log(` Health:      http://localhost:${PORT}/api/health`);
    console.log(` Catalog:     http://localhost:${PORT}/api/equipment`);
    console.log(` Compression: Enabled (Gzip/Deflate > 1KB)`);
    console.log(`=======================================================`);
  });
}

// Graceful process termination to prevent hanging connections
function gracefulShutdown(signal) {
  console.log(`\n[CRC API] ${signal} signal received. Initiating graceful shutdown...`);
  if (serverInstance) {
    serverInstance.close(async () => {
      console.log('[CRC API] HTTP server closed.');
      try {
        await mongoose.connection.close(false);
        console.log('[CRC API] MongoDB connection cleanly closed.');
      } catch (err) {
        console.error('[CRC API] Error closing MongoDB connection:', err);
      }
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('[CRC API Warning] Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[CRC API Critical] Uncaught Exception:', err);
});

// Only bind HTTP listener when not running in Vercel Serverless environment
if (!process.env.VERCEL) {
  startServer();
}

export default app;
