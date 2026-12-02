
import 'dotenv/config';
import { randomBytes, randomInt } from 'node:crypto';
import path from 'node:path';
import express, { type Request, type RequestHandler, type Response } from 'express';
import { Prisma, PrismaClient, type Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { questions } from '../shared/screening.js';
import { atDate, dateKey, localParts, monthsLater, offset, today, validDate, zone } from './time.js';
import { summarize } from './adherence.js';

const db = new PrismaClient();
const app = express();
const production = process.env.NODE_ENV === 'production';
const secret = process.env.JWT_SECRET || (production ? '' : randomBytes(48).toString('hex'));
if (secret.length < 32) throw new Error('JWT_SECRET harus berisi minimal 32 karakter.');
app.disable('x-powered-by');
app.use(helmet({ strictTransportSecurity: production ? undefined : false, contentSecurityPolicy: { directives: { upgradeInsecureRequests: production ? [] : null } } }));
app.use(express.json({ limit: '24kb' }));

const api = express.Router();
app.use('/api', api);
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    if (req.get('sec-fetch-site') === 'cross-site' || !req.is('application/json')) {
      return next(new HttpError(403, 'Permintaan ini tidak diizinkan.'));
    }
    const origin = req.get('origin');
    if (origin && origin !== process.env.PUBLIC_ORIGIN) {
      let sameHost = false;
      try { sameHost = new URL(origin).host === req.get('host'); } catch { /* ditolak di bawah */ }
      if (!sameHost) return next(new HttpError(403, 'Asal permintaan tidak diizinkan.'));
    }
  }
  next();
});

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const bad = (message: string) => new HttpError(400, message);
const missing = (message = 'Data tidak ditemukan.') => new HttpError(404, message);
const conflict = (message: string) => new HttpError(409, message);
const identity = { id: true, alias_name: true, role: true } as const;
type Identity = Prisma.UserGetPayload<{ select: typeof identity }>;
const sessionCookie = 'ruangaman';
const cookieOptions = { httpOnly: true, sameSite: 'strict' as const, secure: production, path: '/api' };
const loginLimit = rateLimit({ windowMs: 15 * 60_000, limit: 20, message: { error: 'Terlalu banyak percobaan. Coba lagi dalam beberapa menit.' } });
const screeningLimit = rateLimit({ windowMs: 60_000, limit: 30, message: { error: 'Terlalu banyak permintaan. Coba kembali sebentar lagi.' } });

function setSession(res: Response, user: Identity) {
  const token = jwt.sign({}, secret, { subject: user.id, issuer: 'ruangaman', audience: 'ruangaman-web', expiresIn: '8h' });
  res.cookie(sessionCookie, token, { ...cookieOptions, maxAge: 8 * 60 * 60_000 });
}
async function current(req: Request) {
  const token = req.headers.cookie?.split(/; */).find(part => part.startsWith(sessionCookie + '='))?.slice(sessionCookie.length + 1);
  if (!token) return null;
  let id: string | undefined;
  try {
    const decoded = jwt.verify(token, secret, { issuer: 'ruangaman', audience: 'ruangaman-web', algorithms: ['HS256'] });
    if (typeof decoded !== 'string') id = decoded.sub;
  } catch { return null; }
  return id ? db.user.findUnique({ where: { id }, select: identity }) : null;
}
const guard = (...roles: Role[]): RequestHandler => async (req, res, next) => {
  const user = await current(req);
  if (!user) throw new HttpError(401, 'Silakan masuk untuk melanjutkan.');
  if (!roles.includes(user.role)) throw new HttpError(403, 'Akun ini tidak memiliki akses ke halaman tersebut.');
  res.locals.user = user;
  next();
};
const self = (res: Response): Identity => res.locals.user;
const clients = guard('public', 'patient');
const patients = guard('patient');
const counselors = guard('counselor');
const admins = guard('admin');
const parse = <T>(schema: z.ZodType<T>, input: unknown) => {
  const result = schema.safeParse(input);
  if (!result.success) throw bad('Periksa kembali kelengkapan dan format isianmu.');
  return result.data;
};
const email = z.email().max(254).transform(value => value.toLowerCase());
const password = z.string().min(10).max(72).refine(value => Buffer.byteLength(value) <= 72);
const text = (max: number) => z.string().trim().max(max);
const date = z.string().refine(validDate);
const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const idField = z.string().min(1).max(100);
const code = (prefix: string) => prefix + String(randomInt(10_000)).padStart(4, '0');

async function atomic<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try { return await db.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }); }
    catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !['P2002', 'P2028', 'P2034', 'P1008'].includes(error.code) || attempt >= 3) throw error;
      await new Promise(resolve => setTimeout(resolve, 35 * (attempt + 1)));
    }
  }
}

api.get('/session', async (req, res) => { res.json({ user: await current(req) }); });
const fakeHash = bcrypt.hashSync('ruangaman-login-timing', 12);
api.post('/login', loginLimit, async (req, res) => {
  const input = parse(z.object({ email, password: z.string().min(1).max(72).refine(value => Buffer.byteLength(value) <= 72) }), req.body);
  const account = await db.user.findUnique({ where: { email: input.email } });
  const valid = await bcrypt.compare(input.password, account?.password_hash ?? fakeHash);
  if (!valid || !account) throw new HttpError(401, 'Email atau kata sandi belum sesuai.');
  const { id, alias_name, role } = account;
  const user = { id, alias_name, role };
  setSession(res, user);
  res.json({ user });
});
api.post('/register', loginLimit, async (req, res) => {
  const input = parse(z.object({ alias_name: text(50).min(2), email, password }), req.body);
  const user = await db.user.create({ data: { alias_name: input.alias_name, email: input.email, password_hash: await bcrypt.hash(input.password, 12) }, select: identity });
  setSession(res, user);
  res.status(201).json({ user });
});
api.post('/logout', (_req, res) => { res.clearCookie(sessionCookie, cookieOptions); res.json({ ok: true }); });

api.post('/screening', screeningLimit, async (req, res) => {
  const input = parse(z.object({ answers: z.array(z.number().int().nonnegative()).min(1).max(6), save: z.boolean().default(false) }), req.body);
  if (input.answers.some((option, index) => option >= questions[index].options.length) || (input.answers[0] !== 0 && input.answers.length !== 6)) throw bad('Lengkapi jawaban skrining.');
  const total_score = input.answers.reduce((sum, option, index) => sum + Number(questions[index].scores[option]), 0);
  const risk_level = input.answers[0] === 0 ? 'high_pep_urgent' : total_score >= 2 ? 'moderate' : 'low';
  if (input.save) {
    await db.screeningLog.create({ data: { answers_json: JSON.stringify(input.answers), total_score, risk_level } });
  }
  res.json({ total_score, risk_level });
});

api.get('/clinic-calendar', (_req, res) => { res.json({ day: today(), zone }); });
const quotaCount = { bookings: { where: { status: { not: 'cancelled' as const } } } };
api.get('/slots', async (req, res) => {
  const day = parse(date, req.query.date);
  const rows = day < today() ? [] : await db.vctSlot.findMany({ where: { booking_date: atDate(day) }, include: { _count: { select: quotaCount } }, orderBy: { time_slot: 'asc' } });
  const [nowDay, nowClock] = localParts();
  res.json(rows.filter(row => day > nowDay || row.time_slot.slice(0, 5) > nowClock).map(row => ({ id: row.id, time_slot: row.time_slot, remaining: row.quota - row._count.bookings })));
});
const bookingView = { id: true, booking_code: true, booking_date: true, time_slot: true, status: true } as const;
api.get('/bookings', clients, async (_req, res) => {
  res.json(await db.vctBooking.findMany({ where: { user_id: self(res).id }, select: bookingView, orderBy: { booking_date: 'desc' } }));
});
api.post('/bookings', clients, async (req, res) => {
  const { slot_id } = parse(z.object({ slot_id: idField }), req.body);
  const booking = await atomic(async tx => {
    const slot = await tx.vctSlot.findUnique({ where: { id: slot_id }, include: { _count: { select: quotaCount } } });
    const [day, hour] = localParts();
    if (!slot || dateKey(slot.booking_date) < day || (dateKey(slot.booking_date) === day && slot.time_slot.slice(0, 5) <= hour)) throw bad('Slot ini sudah berlalu atau tidak tersedia.');
    if (await tx.vctBooking.findFirst({ where: { slot_id, user_id: self(res).id, status: { in: ['scheduled', 'checked_in'] } } })) throw conflict('Kamu sudah memiliki janji pada slot ini.');
    if (slot._count.bookings >= slot.quota) throw conflict('Kuota slot ini sudah penuh. Pilih waktu lain.');
    return tx.vctBooking.create({ data: { booking_code: code('VCT-' + day.slice(0, 4) + '-'), user_id: self(res).id, slot_id, booking_date: slot.booking_date, time_slot: slot.time_slot }, select: bookingView });
  });
  res.status(201).json(booking);
});
api.post('/bookings/:id/cancel', clients, async (req, res) => {
  const update = await db.vctBooking.updateMany({ where: { id: String(req.params.id), user_id: self(res).id, status: 'scheduled' }, data: { status: 'cancelled' } });
  if (!update.count) throw missing('Janji yang bisa dibatalkan tidak ditemukan.');
  res.json({ ok: true });
});
api.get('/test-results', clients, async (_req, res) => {
  res.json(await db.labResult.findMany({ where: { booking: { user_id: self(res).id } }, select: { id: true, result_status: true, clinical_notes: true, next_retest_date: true, tested_at: true, confirmed: true, booking: { select: { booking_code: true } } }, orderBy: { tested_at: 'desc' } }));
});

api.get('/admin/appointments', admins, async (req, res) => {
  const query = parse(z.object({ code: text(25).optional(), date: date.optional(), status: z.enum(['scheduled', 'checked_in', 'completed', 'cancelled']).optional() }), req.query);
  const where: Prisma.VctBookingWhereInput = { status: query.status };
  if (query.code) where.booking_code = query.code.toUpperCase();
  if (query.date) where.booking_date = atDate(query.date);
  const rows = await db.vctBooking.findMany({ where, select: { ...bookingView, user: { select: { alias_name: true } }, result: { select: { result_status: true, confirmed: true } } }, orderBy: [{ booking_date: 'desc' }, { time_slot: 'asc' }], take: 100 });
  res.json(rows);
});
api.post('/admin/appointments/:id/check-in', admins, async (req, res) => {
  const change = await db.vctBooking.updateMany({ where: { id: String(req.params.id), status: 'scheduled' }, data: { status: 'checked_in' } });
  if (!change.count) throw conflict('Hanya janji terjadwal yang bisa dicatat hadir.');
  res.json({ ok: true });
});
api.get('/admin/slots', admins, async (req, res) => {
  const day = parse(date, req.query.date);
  res.json(await db.vctSlot.findMany({ where: { booking_date: atDate(day) }, include: { _count: { select: quotaCount } }, orderBy: { time_slot: 'asc' } }));
});
api.put('/admin/slots', admins, async (req, res) => {
  const input = parse(z.object({ date, start: clock, end: clock, quota: z.number().int().min(0).max(100) }), req.body);
  if (input.end <= input.start || input.date < today()) throw bad('Pilih tanggal mendatang dan jam selesai setelah jam mulai.');
  const booking_date = atDate(input.date);
  const time_slot = input.start + ' - ' + input.end;
  await atomic(async tx => {
    const slots = await tx.vctSlot.findMany({ where: { booking_date }, include: { _count: { select: quotaCount } } });
    const existing = slots.find(slot => slot.time_slot === time_slot);
    if (existing && input.quota < existing._count.bookings) throw conflict('Kuota tidak boleh di bawah jumlah janji yang sudah dipesan.');
    if (input.quota > 0 && slots.some(slot => {
      const [start, end] = slot.time_slot.split(' - ');
      return slot.time_slot !== time_slot && slot.quota > 0 && input.start < end && start < input.end;
    })) throw conflict('Jam ini bertumpang tindih dengan slot lain.');
    await tx.vctSlot.upsert({ where: { booking_date_time_slot: { booking_date, time_slot } }, create: { booking_date, time_slot, quota: input.quota }, update: { quota: input.quota } });
  });
  res.json({ ok: true });
});
api.post('/admin/lab-results', admins, async (req, res) => {
  const input = parse(z.object({ booking_id: idField, result_status: z.enum(['non_reactive', 'reactive', 'inconclusive']), clinical_notes: text(2500), confirmed: z.boolean().default(false), retest_date: date.optional() }), req.body);
  if (input.confirmed && input.result_status !== 'reactive') throw bad('Konfirmasi diagnosis hanya berlaku untuk hasil reaktif.');
  const day = today();
  if (input.retest_date && (input.result_status !== 'non_reactive' || input.retest_date <= day)) throw bad('Pilih tanggal tes ulang setelah hari ini untuk hasil nonreaktif.');
  const result = await atomic(async tx => {
    const booking = await tx.vctBooking.findUnique({ where: { id: input.booking_id }, include: { result: true } });
    if (!booking) throw missing('Janji tidak ditemukan.');
    const confirming = booking.status === 'completed' && booking.result?.result_status === 'reactive' && !booking.result.confirmed && input.confirmed;
    if (booking.status !== 'checked_in' && !confirming) throw conflict('Catat kehadiran atau pilih hasil reaktif yang masih menunggu konfirmasi.');
    if (input.confirmed && !(await tx.patientProfile.findUnique({ where: { user_id: booking.user_id } }))) {
      const roster = await tx.user.findMany({ where: { role: 'counselor' }, select: { id: true, _count: { select: { assignments: true } } }, orderBy: { id: 'asc' } });
      const assignment = roster.sort((a, b) => a._count.assignments - b._count.assignments)[0];
      if (!assignment) throw conflict('Belum ada konselor yang tersedia untuk mendampingi pasien.');
      const changed = await tx.user.updateMany({ where: { id: booking.user_id, role: 'public' }, data: { role: 'patient' } });
      if (!changed.count) throw conflict('Akun ini tidak dapat dialihkan ke pendampingan pasien.');
      await tx.patientProfile.create({ data: { user_id: booking.user_id, counselor_id: assignment.id, medical_code: code('PAT-'), therapy_start_date: atDate(day), next_refill_date: atDate(offset(day, 30)), schedules: { create: { regimen_name: 'TLD', daily_dose_time: '21:00', is_active: false } } } });
    }
    const data = { verified_by: self(res).id, result_status: input.result_status, clinical_notes: input.clinical_notes, confirmed: input.confirmed, next_retest_date: input.result_status === 'non_reactive' ? (input.retest_date ? atDate(input.retest_date) : monthsLater(day, 3)) : null };
    await tx.vctBooking.update({ where: { id: booking.id }, data: { status: 'completed' } });
    return tx.labResult.upsert({ where: { booking_id: booking.id }, create: { ...data, booking_id: booking.id }, update: { ...data, tested_at: new Date() } });
  });
  res.status(201).json({ id: result.id });
});

const profileInclude = {
  counselor: { select: { alias_name: true } },
  schedules: { orderBy: [{ is_active: 'desc' as const }, { id: 'asc' as const }], take: 1, include: { logs: { orderBy: { log_date: 'desc' as const }, take: 31 } } },
} satisfies Prisma.PatientProfileInclude;
async function patientProfile(userId: string) {
  const profile = await db.patientProfile.findUnique({ where: { user_id: userId }, include: profileInclude });
  if (!profile) throw missing('Profil pendampingan belum tersedia.');
  return profile;
}
function dashboard(profile: Prisma.PatientProfileGetPayload<{ include: typeof profileInclude }>) {
  const schedule = profile.schedules[0];
  return { medical_code: profile.medical_code, next_refill_date: profile.next_refill_date, discreet_reminder_text: profile.discreet_reminder_text, counselor: profile.counselor, schedule, ...summarize(profile, schedule) };
}
api.get('/patient/dashboard', patients, async (_req, res) => {
  const profile = await patientProfile(self(res).id);
  const schedule = profile.schedules[0];
  const data = dashboard(profile);
  if (schedule?.is_active && data.streak >= 30) {
    const logs = await db.arvDailyLog.findMany({
      where: { schedule_id: schedule.id, log_date: { gte: dateKey(profile.therapy_start_date) } },
      select: { log_date: true, status: true },
    });
    data.streak = summarize(profile, { ...schedule, logs }).streak;
  }
  res.json(data);
});
api.post('/patient/dose', patients, async (_req, res) => {
  const profile = await patientProfile(self(res).id);
  const schedule = profile.schedules[0];
  if (!schedule?.is_active) throw conflict('Jadwal terapi masih menunggu konfirmasi tenaga kesehatan.');
  const now = new Date();
  const [day, hour] = localParts(now);
  const entry = await db.arvDailyLog.upsert({ where: { schedule_id_log_date: { schedule_id: schedule.id, log_date: day } }, create: { schedule_id: schedule.id, log_date: day, taken_at: now, status: hour > schedule.daily_dose_time ? 'late' : 'taken' }, update: {} });
  await db.patientProfile.update({ where: { id: profile.id }, data: { adherence_status: summarize(profile, { ...schedule, logs: [entry, ...schedule.logs.filter(log => log.log_date !== day)] }).status } });
  res.json(entry);
});
api.put('/patient/reminder', patients, async (req, res) => {
  const input = parse(z.object({ text: text(90).min(1) }), req.body);
  const profile = await patientProfile(self(res).id);
  await db.patientProfile.update({ where: { id: profile.id }, data: { discreet_reminder_text: input.text } });
  res.json({ ok: true });
});
const journalRows = (patient_id: string) => db.sideEffectLog.findMany({ where: { patient_id }, orderBy: { logged_date: 'desc' }, take: 100 });
api.get('/patient/journal', patients, async (_req, res) => { res.json(await journalRows((await patientProfile(self(res).id)).id)); });
api.post('/patient/journal', patients, async (req, res) => {
  const input = parse(z.object({ mood_score: z.number().int().min(1).max(5), symptoms: z.array(z.enum(['Mual', 'Pusing', 'Lemas', 'Insomnia', 'Ruam', 'Tidak Ada'])).max(5), notes: text(2000) }), req.body);
  const symptoms = [...new Set(input.symptoms)];
  if (symptoms.includes('Tidak Ada') && symptoms.length > 1) throw bad('Pilih gejala yang dirasakan atau pilih Tidak Ada.');
  const profile = await patientProfile(self(res).id);
  res.status(201).json(await db.sideEffectLog.create({ data: { ...input, symptoms: symptoms.join(', '), patient_id: profile.id } }));
});

async function assigned(userId: string, medicalCode: string) {
  const profile = await db.patientProfile.findFirst({ where: { counselor_id: userId, medical_code: medicalCode }, include: { ...profileInclude, user: { select: { alias_name: true } } } });
  if (!profile) throw missing('Pasien tidak ditemukan dalam daftar pendampinganmu.');
  return profile;
}
api.get('/counselor/patients', counselors, async (_req, res) => {
  const rows = await db.patientProfile.findMany({ where: { counselor_id: self(res).id }, include: { ...profileInclude, user: { select: { alias_name: true } }, _count: { select: { messages: { where: { is_read: false, sender_id: { not: self(res).id } } } } } }, orderBy: { medical_code: 'asc' } });
  const states = rows.map(profile => {
    const summary = summarize(profile, profile.schedules[0]);
    return { profile, summary };
  });
  const changed = states.filter(({ profile, summary }) => profile.adherence_status !== summary.status);
  if (changed.length) await db.$transaction(changed.map(({ profile, summary }) => db.patientProfile.updateMany({
    where: { id: profile.id, adherence_status: profile.adherence_status, next_refill_date: profile.next_refill_date },
    data: { adherence_status: summary.status },
  })));
  res.json(states.map(({ profile, summary }) => ({ medical_code: profile.medical_code, alias_name: profile.user.alias_name, next_refill_date: profile.next_refill_date, active: profile.schedules[0]?.is_active ?? false, unread: profile._count.messages, ...summary })));
});
api.get('/counselor/patients/:code', counselors, async (req, res) => {
  const profile = await assigned(self(res).id, String(req.params.code));
  res.json({ ...dashboard(profile), alias_name: profile.user.alias_name, journal: await journalRows(profile.id) });
});
api.post('/counselor/patients/:code/refill', counselors, async (req, res) => {
  const profile = await assigned(self(res).id, String(req.params.code));
  if (!profile.schedules[0]?.is_active) throw conflict('Konfirmasi jadwal terapi terlebih dahulu.');
  const day = today();
  const existing = dateKey(profile.next_refill_date);
  const newDate = atDate(offset(existing > day ? existing : day, 30));
  const change = await db.patientProfile.updateMany({ where: { id: profile.id, next_refill_date: profile.next_refill_date }, data: { next_refill_date: newDate, adherence_status: summarize({ ...profile, next_refill_date: newDate }, profile.schedules[0]).status } });
  if (!change.count) throw conflict('Jadwal sudah diperbarui. Muat ulang data.');
  res.json({ ok: true });
});
api.post('/counselor/patients/:code/activate', counselors, async (req, res) => {
  const input = parse(z.object({ regimen: text(100).min(1), time: clock, start: date, refill: date, approved: z.literal(true) }), req.body);
  if (input.start > today() || input.refill < input.start) throw bad('Periksa tanggal mulai dan pengambilan obat.');
  const profile = await assigned(self(res).id, String(req.params.code));
  const schedule = profile.schedules[0];
  if (!schedule || schedule.is_active) throw conflict('Tidak ada jadwal yang menunggu konfirmasi.');
  await atomic(async tx => {
    const change = await tx.arvSchedule.updateMany({ where: { id: schedule.id, is_active: false }, data: { is_active: true, regimen_name: input.regimen, daily_dose_time: input.time } });
    if (!change.count) throw conflict('Jadwal sudah dikonfirmasi.');
    await tx.patientProfile.update({ where: { id: profile.id }, data: { therapy_start_date: atDate(input.start), next_refill_date: atDate(input.refill) } });
  });
  res.json({ ok: true });
});

function chatHandlers(resolve: (req: Request, res: Response) => Promise<{ id: string }>) {
  const read: RequestHandler = async (req, res) => {
    const { id } = await resolve(req, res);
    const messages = await db.consultationMessage.findMany({ where: { patient_id: id }, orderBy: [{ sent_at: 'desc' }, { id: 'desc' }], take: 100 });
    res.json(messages.reverse());
  };
  const seen: RequestHandler = async (req, res) => {
    const { id } = await resolve(req, res);
    const { ids } = parse(z.object({ ids: z.array(idField).max(100) }), req.body);
    await db.consultationMessage.updateMany({ where: { id: { in: ids }, patient_id: id, sender_id: { not: self(res).id }, is_read: false }, data: { is_read: true } });
    res.json({ ok: true });
  };
  const send: RequestHandler = async (req, res) => {
    const { id } = await resolve(req, res);
    const body = parse(z.object({ message: text(1500).min(1) }), req.body);
    res.status(201).json(await db.consultationMessage.create({ data: { patient_id: id, sender_id: self(res).id, message_text: body.message } }));
  };
  return { read, seen, send };
}
const patientChat = chatHandlers((_req, res) => patientProfile(self(res).id));
const counselorChat = chatHandlers((req, res) => assigned(self(res).id, String(req.params.code)));
api.get('/patient/chat', patients, patientChat.read);
api.post('/patient/chat', patients, patientChat.send);
api.post('/patient/chat/seen', patients, patientChat.seen);
api.get('/counselor/chat/:code', counselors, counselorChat.read);
api.post('/counselor/chat/:code', counselors, counselorChat.send);
api.post('/counselor/chat/:code/seen', counselors, counselorChat.seen);

api.use((_req, _res, next) => next(missing('Layanan tidak ditemukan.')));
if (production) {
  const webRoot = path.resolve('dist/web');
  app.use(express.static(webRoot, { index: false, maxAge: 0 }));
  app.get('/{*path}', (req, res, next) => {
    if (path.extname(req.path)) return next(missing('Berkas tidak ditemukan.'));
    res.sendFile(path.join(webRoot, 'index.html'));
  });
}
app.use((error: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
  if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    res.status(409).json({ error: 'Data tersebut sudah terdaftar atau sedang diproses. Silakan coba kembali.' }); return;
  }
  const status = (error as { status?: number })?.status;
  if (status === 400 || status === 413) { res.status(status).json({ error: 'Isi permintaan tidak valid atau terlalu panjang.' }); return; }
  console.error(error instanceof Prisma.PrismaClientKnownRequestError ? error.code : (error as Error)?.name ?? 'UnknownError');
  res.status(500).json({ error: 'Layanan sedang mengalami kendala. Silakan coba lagi.' });
});
const port = Number(process.env.PORT || 3001);
const server = app.listen(port, process.env.BIND_HOST || '127.0.0.1', () => console.log('RuangAman API berjalan pada port ' + port));
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => { void db.$disconnect(); }));
}
