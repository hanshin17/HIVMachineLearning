
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { basename, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const prisma = resolve('node_modules/prisma/build/index.js');
const tsx = resolve('node_modules/tsx/dist/cli.mjs');
const folder = mkdtempSync(join(resolve('prisma'), '.smoke-'));
const listener = createServer();
listener.listen(0, '127.0.0.1');
await once(listener, 'listening');
const { port } = listener.address();
await new Promise((resolveClose, reject) => listener.close(error => error ? reject(error) : resolveClose()));
const base = 'http://127.0.0.1:' + port;
const env = { ...process.env, NODE_ENV: 'test', DATABASE_URL: 'file:./' + basename(folder) + '/data.db', PORT: String(port), BIND_HOST: '127.0.0.1', CLINIC_TIME_ZONE: 'Asia/Makassar' };
let server;
try {
  for (const args of [[resolve('scripts/migrate.mjs')], [prisma, 'db', 'seed']]) {
    execFileSync(process.execPath, args, { env, stdio: 'inherit' });
  }
  server = spawn(process.execPath, [tsx, 'server/index.ts'], { env, stdio: 'inherit' });
  for (let attempt = 0; ; attempt++) {
    const ready = await fetch(base + '/api/session').then(response => response.ok).catch(() => false);
    if (ready) break;
    assert(attempt < 60 && server.exitCode === null, 'API tidak dapat dihubungi');
    await delay(200);
  }
  function session() {
    let cookie;
    return async (route, method = 'GET', body = {}, expected = 200) => {
      const headers = cookie ? { Cookie: cookie } : {};
      if (method !== 'GET') Object.assign(headers, { 'Content-Type': 'application/json', Origin: base });
      const response = await fetch(base + '/api' + route, { method, headers, ...(method === 'GET' ? {} : { body: JSON.stringify(body) }) });
      const data = await response.json();
      assert.equal(response.status, expected, route + ' ' + JSON.stringify(data));
      if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
      return data;
    };
  }
  const guest = session();
  assert.equal((await guest('/screening', 'POST', { answers: [0] })).risk_level, 'high_pep_urgent');
  assert.equal((await guest('/screening', 'POST', { answers: [2, 1, 1, 1, 2, 2], save: true })).risk_level, 'low');
  await guest('/test-results', 'GET', {}, 401);

  async function login(email, role) {
    const client = session();
    assert.equal((await client('/login', 'POST', { email, password: 'password123' })).user.role, role);
    return client;
  }
  const admin = await login('admin@ruangaman.id', 'admin');
  const counselor = await login('dr.nadia@ruangaman.id', 'counselor');
  const otherCounselor = await login('konselor.budi@ruangaman.id', 'counselor');
  const patient = await login('pasien1@ruangaman.id', 'patient');
  const public1 = await login('publik1@ruangaman.id', 'public');
  const public2 = await login('publik2@ruangaman.id', 'public');
  const newcomer = session();
  await newcomer('/register', 'POST', { alias_name: 'Embun Baru', email: 'embun@example.test', password: 'Sandi-contoh-2026', role: 'admin' }, 201);
  assert.equal((await newcomer('/session')).user.role, 'public');
  const { day } = await guest('/clinic-calendar');
  const later = new Date(day + 'T00:00:00Z');
  later.setUTCDate(later.getUTCDate() + 3);
  const date = later.toISOString().slice(0, 10);
  await admin('/admin/slots', 'PUT', { date, start: '15:00', end: '16:00', quota: 1 });
  const slot = (await newcomer('/slots?date=' + date)).find(row => row.time_slot === '15:00 - 16:00');
  assert.equal(slot.remaining, 1);
  const booking = await newcomer('/bookings', 'POST', { slot_id: slot.id }, 201);
  assert.match(booking.booking_code, /^VCT-\d{4}-\d{4}$/);
  await public2('/bookings', 'POST', { slot_id: slot.id }, 409);
  await public2('/bookings/' + booking.id + '/cancel', 'POST', {}, 404);
  await newcomer('/bookings/' + booking.id + '/cancel', 'POST');
  assert.equal((await newcomer('/slots?date=' + date)).find(row => row.id === slot.id).remaining, 1);
  await newcomer('/admin/appointments', 'GET', {}, 403);
  await counselor('/counselor/patients/PAT-9023', 'GET', {}, 404);
  await counselor('/counselor/chat/PAT-9023', 'GET', {}, 404);
  const assigned = await counselor('/counselor/patients');
  assert.deepEqual(assigned.map(row => row.status).sort(), ['compliant', 'warning']);
  assert.equal((await otherCounselor('/counselor/patients'))[0].status, 'at_risk');

  const dose = await patient('/patient/dose', 'POST');
  assert.equal((await patient('/patient/dose', 'POST')).id, dose.id);
  assert.equal((await patient('/patient/dashboard')).confirmedToday, true);
  await patient('/patient/journal', 'POST', { mood_score: 4, symptoms: ['Pusing'], notes: 'Catatan uji sementara.' }, 201);
  assert((await counselor('/counselor/patients/PAT-9021')).journal.some(row => row.notes === 'Catatan uji sementara.'));
  await patient('/patient/reminder', 'PUT', { text: 'Pengingat harian' });
  assert.equal((await patient('/patient/dashboard')).discreet_reminder_text, 'Pengingat harian');
  const chat = await patient('/patient/chat', 'POST', { message: 'Pesan uji untuk konselor.' }, 201);
  assert((await counselor('/counselor/chat/PAT-9021')).some(row => row.id === chat.id));
  await counselor('/counselor/chat/PAT-9021/seen', 'POST', { ids: [chat.id] });
  assert((await patient('/patient/chat')).find(row => row.id === chat.id).is_read);
  const beforeRefill = (await patient('/patient/dashboard')).next_refill_date;
  await counselor('/counselor/patients/PAT-9021/refill', 'POST');
  const afterRefill = (await patient('/patient/dashboard')).next_refill_date;
  assert.equal((Date.parse(afterRefill) - Date.parse(beforeRefill)) / 86400000, 30);

  const booking1 = (await public1('/bookings'))[0];
  const booking2 = (await public2('/bookings'))[0];
  await admin('/admin/appointments/' + booking2.id + '/check-in', 'POST');
  await admin('/admin/lab-results', 'POST', { booking_id: booking2.id, result_status: 'non_reactive', clinical_notes: 'Diskusikan jadwal tindak lanjut.' }, 201);
  const nonReactive = (await public2('/test-results'))[0];
  assert.equal(nonReactive.result_status, 'non_reactive');
  assert(nonReactive.next_retest_date);
  await admin('/admin/lab-results', 'POST', { booking_id: booking1.id, result_status: 'reactive', clinical_notes: 'Perlu konfirmasi.' }, 201);
  assert.equal((await public1('/session')).user.role, 'public');
  assert.equal((await public1('/test-results'))[0].confirmed, false);
  await admin('/admin/lab-results', 'POST', { booking_id: booking1.id, result_status: 'reactive', clinical_notes: 'Diagnosis terkonfirmasi.', confirmed: true }, 201);
  assert.equal((await public1('/session')).user.role, 'patient');
  const profile = await public1('/patient/dashboard');
  assert.match(profile.medical_code, /^PAT-\d{4}$/);
  assert.equal(profile.schedule.is_active, false);
  await public1('/patient/dose', 'POST', {}, 409);
  const path = '/counselor/patients/' + profile.medical_code;
  await counselor(path, 'GET', {}, 404);
  await otherCounselor(path + '/activate', 'POST', { regimen: 'TLD', time: '21:00', start: day, refill: date, approved: true });
  await public1('/patient/dose', 'POST');
  assert.equal((await public1('/patient/dashboard')).confirmedToday, true);
  await public1('/logout', 'POST');
  assert.equal((await public1('/session')).user, null);
  console.log('Verifikasi alur API dan batas akses selesai.');
} finally {
  if (server?.exitCode === null && !server.killed) {
    const stopped = once(server, 'exit');
    server.kill();
    await stopped;
  }
  rmSync(folder, { recursive: true, force: true });
}
