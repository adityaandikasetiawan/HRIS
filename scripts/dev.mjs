import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backendDir = path.join(rootDir, 'backend');

// 1. Run PostgreSQL migrations before starting backend & frontend
process.stdout.write('\x1b[33m[migrate]\x1b[0m Running PostgreSQL migrations...\n');
const migrateResult = spawnSync('npm', ['run', 'migrate'], {
  cwd: backendDir,
  shell: true,
  stdio: 'inherit',
});

if (migrateResult.status !== 0) {
  process.stderr.write(
    `\x1b[31m[migrate]\x1b[0m Migration failed (exit code ${migrateResult.status ?? 1}). Aborting dev startup.\n`
  );
  process.exit(migrateResult.status ?? 1);
}

// 2. Start backend & frontend in parallel
const services = [
  { name: 'backend', color: '\x1b[36m', cwd: backendDir, args: ['run', 'start:dev'] },
  { name: 'frontend', color: '\x1b[35m', cwd: path.join(rootDir, 'frontend'), args: ['run', 'dev'] },
];

const resetColor = '\x1b[0m';
const children = [];

function prefixStream(stream, label, color, target) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      target.write(`${color}[${label}]${resetColor} ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer) {
      target.write(`${color}[${label}]${resetColor} ${buffer}\n`);
    }
  });
}

for (const svc of services) {
  const child = spawn('npm', svc.args, {
    cwd: svc.cwd,
    shell: true,
    stdio: ['inherit', 'pipe', 'pipe'],
  });
  prefixStream(child.stdout, svc.name, svc.color, process.stdout);
  prefixStream(child.stderr, svc.name, svc.color, process.stderr);

  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      process.stderr.write(`${svc.color}[${svc.name}]${resetColor} exited with code ${code}\n`);
    }
  });

  children.push(child);
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
