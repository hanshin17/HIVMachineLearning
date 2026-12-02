
import 'dotenv/config';
import { PrismaClient, type AdherenceStatus, type Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { atDate, offset, today } from '../server/time.js';

if (process.env.NODE_ENV === 'production') throw new Error('Data demonstrasi hanya tersedia di lingkungan pengembangan.');
const db = new PrismaClient();
async function seed() {
  const password_hash = await bcrypt.hash('password123', 12);
  const day = today();
  const account = (email: string, alias_name: string, role: Role) => db.user.upsert({ where: { email }, update: {}, create: { email, alias_name, role, password_hash } });
  await db.$transaction(async tx => {
    const admin = await tx.user.findUnique({ where: { email: 'admin@ruangaman.id' } });
    if (admin && admin.role !== 'admin') throw new Error('Email akun demo sudah digunakan.');
  });
  await account('admin@ruangaman.id', 'Petugas Klinik Melati', 'admin');
  const counselor1 = await account('dr.nadia@ruangaman.id', 'dr. Nadia Putri', 'counselor');
  const counselor2 = await account('konselor.budi@ruangaman.id', 'Konselor Budi Santoso', 'counselor');
  if (counselor1.role !== 'counselor' || counselor2.role !== 'counselor') throw new Error('Email akun konselor demo sudah digunakan.');
  const examples: { alias: string; status: AdherenceStatus; refill: number; counselor: string; symptoms: string; note: string; chat: string }[] = [
    { alias: 'Langit Pagi', status: 'compliant', refill: 12, counselor: counselor1.id, symptoms: 'Tidak Ada', note: 'Badan terasa segar setelah tidur cukup.', chat: 'Terima kasih, Dok. Saya sudah menemukan rutinitas yang nyaman.' },
    { alias: 'Bintang Teduh', status: 'warning', refill: 8, counselor: counselor1.id, symptoms: 'Mual, Pusing', note: 'Mual ringan sejak kemarin sore.', chat: 'Boleh saya ceritakan kendala mengikuti jadwal minggu ini?' },
    { alias: 'Sahabat Senja', status: 'at_risk', refill: -6, counselor: counselor2.id, symptoms: 'Lemas', note: 'Perjalanan jauh membuat saya lebih lelah dari biasanya.', chat: 'Saya perlu bantuan mengatur waktu pengambilan obat.' },
  ];
  for (const [index, example] of examples.entries()) {
    const user = await account('pasien' + (index + 1) + '@ruangaman.id', example.alias, 'patient');
    if (user.role !== 'patient') throw new Error('Email akun pasien demo sudah digunakan.');
    await db.$transaction(async tx => {
      if (await tx.patientProfile.findUnique({ where: { user_id: user.id } })) return;
      const profile = await tx.patientProfile.create({ data: {
        user_id: user.id, counselor_id: example.counselor, medical_code: 'PAT-902' + (index + 1),
        therapy_start_date: atDate(offset(day, -34)), next_refill_date: atDate(offset(day, example.refill)), adherence_status: example.status,
      } });
      const schedule = await tx.arvSchedule.create({ data: { patient_id: profile.id, regimen_name: 'TLD', daily_dose_time: '21:00', is_active: true } });
      const doses = Array.from({ length: 29 }, (_, n) => n + 1).map(days => {
        const log_date = offset(day, -days);
        const missed = example.status === 'warning' && days <= 2;
        return { schedule_id: schedule.id, log_date, status: missed ? 'missed' as const : days % 9 === 0 ? 'late' as const : 'taken' as const, taken_at: new Date(log_date + 'T13:00:00Z') };
      });
      await tx.arvDailyLog.createMany({ data: doses });
      await tx.sideEffectLog.create({ data: { patient_id: profile.id, logged_date: atDate(offset(day, -1)), mood_score: 4 - index, symptoms: example.symptoms, notes: example.note } });
      await tx.consultationMessage.createMany({ data: [
        { patient_id: profile.id, sender_id: example.counselor, message_text: 'Halo, bagaimana kabarmu hari ini? Ceritakan jika ada hal yang ingin kita bahas bersama.', sent_at: new Date(Date.now() - 25 * 60_000), is_read: true },
        { patient_id: profile.id, sender_id: user.id, message_text: example.chat, sent_at: new Date(Date.now() - 20 * 60_000) },
      ] });
    });
  }
  const times = ['09:00 - 10:00', '10:00 - 11:00', '13:00 - 14:00'];
  for (let days = 0; days <= 14; days += 1) {
    const booking_date = atDate(offset(day, days));
    for (const time_slot of times) {
      await db.vctSlot.upsert({ where: { booking_date_time_slot: { booking_date, time_slot } }, update: {}, create: { booking_date, time_slot, quota: 4 } });
    }
  }
  for (const [index, alias] of ['Awan Biru', 'Daun Hijau'].entries()) {
    const user = await account('publik' + (index + 1) + '@ruangaman.id', alias, 'public');
    const booking_date = atDate(offset(day, 1));
    const time_slot = times[index];
    const slot = await db.vctSlot.findUniqueOrThrow({ where: { booking_date_time_slot: { booking_date, time_slot } } });
    await db.vctBooking.upsert({
      where: { booking_code: 'VCT-' + day.slice(0, 4) + '-884' + (index + 1) }, update: {},
      create: { booking_code: 'VCT-' + day.slice(0, 4) + '-884' + (index + 1), user_id: user.id, slot_id: slot.id, booking_date, time_slot, status: index === 0 ? 'checked_in' : 'scheduled' },
    });
  }
  console.log('Data demonstrasi RuangAman siap.');
}
seed().catch(error => { console.error(error instanceof Error ? error.message : 'Data demonstrasi gagal dimuat.'); process.exitCode = 1; }).finally(() => db.$disconnect());
