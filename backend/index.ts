import type { Server } from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

dotenv.config({ path: process.env.DOTENV_CONFIG_PATH || undefined });

import authRoutes from './routes/authRoutes';
import orgRoutes from './routes/orgRoutes';
import postRoutes from './routes/postRoutes';
import contactRoutes from './routes/contactRoutes';
import decryptResponseMiddleware from './middleware/decryptMiddleware';
import errorHandler from './middleware/errorHandler';
import logger from './middleware/logger';
import { attachWebSocketServer, broadcastToOrg } from './services/wsServer';

export const app = express();
export let server: Server | null = null;
export { broadcastToOrg };

app.set('trust proxy', 1);

app.use(
  helmet({
    frameguard: { action: 'deny' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  })
);

app.use((_req, res, next) => {
  res.setTimeout(60000, () => {
    if (!res.headersSent) {
      res.status(504).json({ message: 'Request timeout' });
    }
  });
  next();
});

const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:3000',
  'http://localhost:5173',
  'https://voicebox-anonymous-g3khw2bir-biki-hackers-projects.vercel.app',
  'https://voicebox-anonymous.vercel.app',
];

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        console.warn(`🚨 CORS blocked for origin: ${origin}`);
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Cache-Control', 'Pragma'],
  })
);

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());
app.use(logger);
app.use(decryptResponseMiddleware);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests from this IP, please try again later' },
});
app.use('/api/', apiLimiter);

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'Voicebox API is operational 🚀',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/organizations', orgRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/contact', contactRoutes);

app.use(errorHandler);

const shouldSkipServerStart = process.env.SKIP_SERVER_START === 'true';

if (!shouldSkipServerStart) {
  const MONGO_URI = process.env.MONGO_URI;
  if (!MONGO_URI) {
    console.error('🚨 FATAL ERROR: MONGO_URI is not defined in .env file');
    process.exit(1);
  }

  const mongoOptions: mongoose.ConnectOptions = {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    connectTimeoutMS: 10000,
    maxPoolSize: 10,
    retryWrites: true,
    w: 'majority',
  };

  const connectWithRetry = async (): Promise<void> => {
    try {
      await mongoose.connect(MONGO_URI, mongoOptions);
      console.log('✅ MongoDB Connected Successfully');
    } catch (err) {
      console.error('❌ MongoDB Connection Error:', err instanceof Error ? err.message : err);
      console.log('Retrying connection in 5 seconds...');
      setTimeout(() => void connectWithRetry(), 5000);
    }
  };

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err);
  });

  mongoose.connection.on('disconnected', () => {
    console.log('MongoDB disconnected. Attempting to reconnect...');
    void connectWithRetry();
  });

  mongoose.connection.once('open', () => {
    const PORT = process.env.PORT || 5000;
    const httpServer = app.listen(PORT, () => {
      console.log(`✅ Server running on port ${PORT}`);
    });
    server = httpServer;

    const { heartbeatInterval } = attachWebSocketServer(httpServer, allowedOrigins, app);

    httpServer.on('error', (err) => {
      console.error('Server error:', err);
      process.exit(1);
    });

    process.on('SIGTERM', () => {
      console.log('SIGTERM received. Shutting down gracefully...');
      clearInterval(heartbeatInterval);
      httpServer.close(() => {
        console.log('Process terminated');
        process.exit(0);
      });
    });
  });

  void connectWithRetry();
}
