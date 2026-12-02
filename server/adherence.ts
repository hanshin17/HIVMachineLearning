
import type { AdherenceStatus, ArvDailyLog, ArvSchedule, PatientProfile } from '@prisma/client';
import { dateKey, distance, offset, today } from './time.js';

type DoseLog = Pick<ArvDailyLog, 'log_date' | 'status'>;
export function summarize(profile: PatientProfile, schedule: (ArvSchedule & { logs: DoseLog[] }) | undefined) {
  const day = today();
  const refillDays = distance(dateKey(profile.next_refill_date), day);
  const start = dateKey(profile.therapy_start_date);
  const logs = new Map(schedule?.logs.map(log => [log.log_date, log.status]));
  const took = (key: string) => logs.get(key) === 'taken' || logs.get(key) === 'late';
  const tracked = schedule?.is_active ? Math.max(0, Math.min(30, distance(day, start) + Number(took(day)))) : 0;
  const first = took(day) ? 0 : 1;
  const days = Array.from({ length: tracked }, (_, index) => offset(day, -index - first));
  let streak = 0;
  if (schedule?.is_active) {
    for (let key = offset(day, -first); key >= start && took(key); key = offset(key, -1)) streak++;
  }
  const missedTwo = schedule?.is_active && start <= offset(day, -2) && !took(offset(day, -1)) && !took(offset(day, -2)) && !took(day);
  const status: AdherenceStatus = schedule?.is_active && refillDays < -3 ? 'at_risk' : missedTwo ? 'warning' : 'compliant';
  return { refillDays, streak, status, confirmedToday: took(day), percentage: tracked ? Math.round(days.filter(took).length * 100 / tracked) : null };
}
