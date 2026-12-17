/**
 * Builds a double-clickable app:  bun run package            (this computer's OS)
 *                                 bun run package:win        (Windows x64 .exe, from any OS)
 * Output: dist/SavingsTracker/  ->  SavingsTracker(.exe) + app/ (the bundled server). Zip that folder to share it.
 */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dir, '..');
const target = process.argv[2]; // e.g. bun-windows-x64, bun-darwin-arm64, bun-linux-x64
const isWin = target ? target.includes('windows') : process.platform === 'win32';
const out = join(root, 'dist', 'SavingsTracker');

function run(cmd: string[], env: Record<string, string> = {}) {
  console.log('\n> ' + cmd.join(' '));
  const r = Bun.spawnSync(cmd, { cwd: root, env: { ...process.env, ...env }, stdout: 'inherit', stderr: 'inherit' });
  if (r.exitCode !== 0) { console.error(`\nFailed: ${cmd.join(' ')}`); process.exit(r.exitCode ?? 1); }
}

rmSync(join(root, '.next'), { recursive: true, force: true });
rmSync(join(root, 'dist'), { recursive: true, force: true });

// 1. Production build that also emits a self-contained server folder (.next/standalone)
run(['bun', '--bun', 'next', 'build'], { STANDALONE: '1' });

// 2. Assemble dist/SavingsTracker/app = standalone server + static assets
mkdirSync(out, { recursive: true });
cpSync(join(root, '.next', 'standalone'), join(out, 'app'), { recursive: true });
cpSync(join(root, '.next', 'static'), join(out, 'app', '.next', 'static'), { recursive: true });
if (existsSync(join(root, 'public'))) cpSync(join(root, 'public'), join(out, 'app', 'public'), { recursive: true });

// 3. Compile the launcher into a single executable (embeds the Bun runtime, no install needed on the target PC)
const exe = join(out, isWin ? 'SavingsTracker.exe' : 'SavingsTracker');
run(['bun', 'build', '--compile', ...(target ? [`--target=${target}`] : []), 'launcher/launcher.ts', '--outfile', exe]);

console.log(`\nDone: ${out}\nZip that folder to share it. Run ${isWin ? 'SavingsTracker.exe' : 'SavingsTracker'} to start.`);
