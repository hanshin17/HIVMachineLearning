
import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { resolve } from 'node:path';

const databaseUrl = process.env.DATABASE_URL ?? '';
if (process.platform === 'win32' && databaseUrl.startsWith('file:')) {
  const filename = decodeURIComponent(databaseUrl.slice(5).split('?')[0]);
  if (filename && filename !== ':memory:') {
    // Pre-create the file so Prisma can apply migrations without a separate file-creation RPC.
    try { closeSync(openSync(resolve('prisma', filename), 'wx')); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
}
const result = spawnSync(process.execPath, [resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
