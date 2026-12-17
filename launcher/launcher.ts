/**
 * Entry point of the packaged app (compiled with `bun build --compile`).
 * Starts the bundled Next.js server on a fixed local port and opens the app in a window.
 *
 * Why a FIXED port: your data lives in the browser's localStorage, which is tied to the address
 * (http://127.0.0.1:3737). A different port would look like an empty app. Override with PORT if you must,
 * but then keep using the same one.
 */
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const PORT = Number(process.env.PORT ?? 3737);
const HOST = '127.0.0.1'; // local only: nothing on your network can reach it
const url = `http://${HOST}:${PORT}`;
const appDir = join(dirname(process.execPath), 'app');
const say = (m: string) => console.log(m);

async function isOurApp(): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return res.ok && (await res.text()).includes('Savings Tracker');
  } catch { return false; }
}

function openWindow() {
  if (process.env.SAVINGS_TRACKER_NO_BROWSER) return;
  if (process.platform === 'win32') {
    // Edge ships with Windows. --app opens a window without tabs or an address bar; fall back to the default browser.
    const r = Bun.spawnSync(['cmd', '/c', 'start', '', 'msedge', `--app=${url}`], { stdout: 'ignore', stderr: 'ignore' });
    if (r.exitCode !== 0) Bun.spawnSync(['cmd', '/c', 'start', '', url], { stdout: 'ignore', stderr: 'ignore' });
  } else {
    Bun.spawn([process.platform === 'darwin' ? 'open' : 'xdg-open', url], { stdout: 'ignore', stderr: 'ignore' });
  }
}

async function main() {
  if (await isOurApp()) { say(`Savings Tracker is already running at ${url}`); openWindow(); return; }

  if (!existsSync(join(appDir, 'server.js'))) {
    say(`Cannot find the app files. Keep the "app" folder next to this program:\n  ${appDir}`);
    process.exit(1);
  }
  try { Bun.listen({ hostname: HOST, port: PORT, socket: { data() {} } }).stop(true); }
  catch {
    say(`Port ${PORT} is used by another program. Close it, or start with a different port (set PORT).\n` +
        `Note: your saved data is tied to the port, so keep using the same one.`);
    process.exit(1);
  }

  say('Starting Savings Tracker…');
  // The compiled program can act as the Bun runtime itself (BUN_BE_BUN=1), so we run the bundled Next.js server
  // as a normal child process: nothing needs to be installed on this PC, and module loading behaves normally.
  const server = Bun.spawn([process.execPath, join(appDir, 'server.js')], {
    cwd: appDir,
    stdout: 'inherit', stderr: 'inherit',
    env: {
      ...process.env, BUN_BE_BUN: '1', NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1',
      PORT: String(PORT), HOSTNAME: HOST
    }
  });
  const stop = () => { try { server.kill(); } catch { /* already gone */ } };
  process.on('exit', stop);
  process.on('SIGINT', () => { stop(); process.exit(0); });
  process.on('SIGTERM', () => { stop(); process.exit(0); });
  server.exited.then(code => { say(`\nThe server stopped (code ${code}).`); process.exit(code || 0); });

  for (let i = 0; i < 100; i++) {
    if (await isOurApp()) {
      say(`\nSavings Tracker is running at ${url}\nClose this window (or press Ctrl+C) to quit.\nYour data is stored in your browser; use Settings > Export to keep backups.`);
      openWindow();
      return;
    }
    await Bun.sleep(300);
  }
  say('The server did not start in time.');
  process.exit(1);
}

await main();
