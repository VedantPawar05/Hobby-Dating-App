import http from 'http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import {
  startEventLifecycleScheduler,
  stopEventLifecycleScheduler,
} from './services/event-lifecycle.service.js';
import { initSocketServer, closeSocketServer } from './socket/index.js';

let server;
let isShuttingDown = false;

/**
 * Initializes database connection and starts Express HTTP server with Socket.io.
 * Ensures the application does NOT accept requests if database connection fails.
 */
async function startServer() {
  try {
    console.log('[Server] Connecting to database...');
    await connectDatabase();

    const httpServer = http.createServer(app);
    initSocketServer(httpServer);

    httpServer.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`[Server] Port ${env.PORT} is already in use. Exiting.`);
      } else {
        console.error('[Server] HTTP server error:', error);
      }
      process.exit(1);
    });

    server = httpServer.listen(env.PORT, () => {
      console.log(`[Server] Application running in ${env.NODE_ENV} mode on port ${env.PORT}`);
      if (env.NODE_ENV !== 'production') {
        console.log(`[Server] Health check available at http://localhost:${env.PORT}/api/health`);
      }
      startEventLifecycleScheduler();
    });
  } catch (error) {
    console.error('[Server] Failed to initialize application:', error.message);
    process.exit(1);
  }
}

/**
 * Handles graceful shutdown upon receiving termination signals or fatal errors.
 * @param {string} signal - The termination signal or reason
 * @param {number} [exitCode=0] - Process exit code
 */
async function handleShutdown(signal, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\n[Server] Received ${signal}. Starting graceful shutdown...`);
  stopEventLifecycleScheduler();
  closeSocketServer();

  if (server) {
    server.close(async () => {
      console.log('[Server] HTTP server closed');
      try {
        await disconnectDatabase();
        console.log('[Server] Graceful shutdown completed');
        process.exit(exitCode);
      } catch (err) {
        console.error('[Server] Error during database disconnect:', err.message);
        process.exit(1);
      }
    });

    // Fallback forced shutdown after 10 seconds if connections hang
    setTimeout(() => {
      console.error('[Server] Forcefully shutting down due to timeout');
      process.exit(1);
    }, 10000).unref();
  } else {
    try {
      await disconnectDatabase();
    } catch (err) {
      console.error('[Server] Error during database disconnect:', err.message);
    } finally {
      process.exit(exitCode);
    }
  }
}

process.on('SIGINT', () => void handleShutdown('SIGINT', 0));
process.on('SIGTERM', () => void handleShutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled promise rejection:', reason);
  void handleShutdown('UNHANDLED_REJECTION', 1);
});

process.on('uncaughtException', (error) => {
  console.error('[Server] Uncaught exception:', error);
  void handleShutdown('UNCAUGHT_EXCEPTION', 1);
});

startServer();
