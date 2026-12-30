import { spawn } from 'child_process';
import net from 'net';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const BACKEND_PORT = Number(process.env.BACKEND_PORT || 5001);
const FRONTEND_PORT = Number(process.env.FRONTEND_PORT || 3000);
const IS_WINDOWS = process.platform === 'win32';
const NPM_CMD = IS_WINDOWS ? 'npm.cmd' : 'npm';

const children = new Map();
let isShuttingDown = false;

function canConnect(port, host) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.setTimeout(500);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

/**
 * Checks whether a local TCP port is already accepting connections on IPv4 or IPv6 loopback.
 * @param {number} port
 * @returns {Promise<boolean>} true if port is already in use
 */
async function isPortInUse(port) {
  const [ipv4, ipv6] = await Promise.all([
    canConnect(port, '127.0.0.1'),
    canConnect(port, '::1'),
  ]);
  return ipv4 || ipv6;
}

/**
 * Pipes a stream line-by-line with a consistent service prefix.
 */
function prefixStream(stream, label, writeFn) {
  if (!stream) return;
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  rl.on('line', (line) => {
    writeFn(`[${label}] ${line}\n`);
  });
}

/**
 * Terminates a child process and its descendant tree cleanly.
 */
function killChildTree(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.killed) {
      resolve();
      return;
    }

    if (IS_WINDOWS && child.pid) {
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
      killer.on('close', () => resolve());
      killer.on('error', () => {
        try {
          child.kill('SIGTERM');
        } catch {
          // ignore
        }
        resolve();
      });
      return;
    }

    try {
      child.kill('SIGTERM');
    } catch {
      // ignore
    }
    setTimeout(() => {
      if (child.exitCode === null) {
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
      }
      resolve();
    }, 3000).unref();
  });
}

async function shutdown(reason, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  if (reason) {
    console.log(`\n[dev] ${reason}`);
  }

  await Promise.all(Array.from(children.values()).map((child) => killChildTree(child)));
  process.exit(exitCode);
}

function startService(name, cwd, args) {
  const child = spawn(NPM_CMD, args, {
    cwd,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: IS_WINDOWS,
    windowsHide: true,
  });

  children.set(name, child);
  prefixStream(child.stdout, name, (msg) => process.stdout.write(msg));
  prefixStream(child.stderr, name, (msg) => process.stderr.write(msg));

  child.on('error', (err) => {
    if (!isShuttingDown) {
      console.error(`[dev] Failed to start ${name}: ${err.message}`);
      void shutdown(`Stopping all services because ${name} failed to start.`, 1);
    }
  });

  child.on('exit', (code, signal) => {
    children.delete(name);
    if (isShuttingDown) return;

    const detail = signal ? `signal ${signal}` : `code ${code}`;
    console.error(`[dev] ${name} exited unexpectedly (${detail}).`);
    void shutdown(`Stopping remaining services due to ${name} exit.`, code && code !== 0 ? code : 1);
  });

  return child;
}

async function main() {
  const [backendBusy, frontendBusy] = await Promise.all([
    isPortInUse(BACKEND_PORT),
    isPortInUse(FRONTEND_PORT),
  ]);

  if (backendBusy || frontendBusy) {
    if (backendBusy) {
      console.error(
        `[dev] Port ${BACKEND_PORT} is already in use. Stop the existing backend process before running 'npm run dev'.`
      );
    }
    if (frontendBusy) {
      console.error(
        `[dev] Port ${FRONTEND_PORT} is already in use. Stop the existing frontend process before running 'npm run dev'.`
      );
    }
    process.exit(1);
  }

  console.log(`[dev] Starting VibeMeet backend (:${BACKEND_PORT}) and frontend (:${FRONTEND_PORT})...`);
  startService('backend ', path.join(ROOT_DIR, 'backend'), ['run', 'dev']);
  startService('frontend', path.join(ROOT_DIR, 'frontend'), ['run', 'dev']);
}

process.on('SIGINT', () => void shutdown('Received SIGINT, shutting down...', 0));
process.on('SIGTERM', () => void shutdown('Received SIGTERM, shutting down...', 0));

main().catch((err) => {
  console.error('[dev] Orchestrator error:', err);
  void shutdown('Fatal orchestrator error.', 1);
});
