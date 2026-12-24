import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import apiRouter from './routes/index.js';
import { noSqlSanitizer } from './middlewares/sanitize.middleware.js';
import { notFoundMiddleware } from './middlewares/not-found.middleware.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import { createCorsOriginValidator } from './utils/cors.js';

const app = express();

// Trust reverse proxy headers (required for Render / cloud HTTPS load balancers)
app.set('trust proxy', 1);

// 1. Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// 2. CORS configuration supporting single or comma-separated origins (e.g., Vercel + localhost)
const corsOptions = {
  origin: createCorsOriginValidator(),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-idempotency-key', 'Cache-Control', 'Pragma'],
  credentials: true,
};
app.use(cors(corsOptions));

// 3. Development request logging
if (env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// 4. Request parsers (JSON, urlencoded, cookies)
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser(env.COOKIE_SECRET));

// 5. Sanitize request inputs against NoSQL injection operators
app.use(noSqlSanitizer);

// 6. Mount API routes
app.use('/api', apiRouter);

// 7. Handle 404 for unknown routes
app.use(notFoundMiddleware);

// 8. Centralized error handling middleware
app.use(errorMiddleware);

export default app;
