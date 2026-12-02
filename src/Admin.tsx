
import { useState } from 'react';
import { CalendarDays, FlaskConical, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AccountTitle, api, Badge, dateLabel, Empty, Feedback, formAction, Loading, useAction, useResource } from './common.js';
import type { Booking } from './PublicFlows.js';

type Appointment = Booking & { user: { alias_name: string }; result?: { result_status: string; confirmed: boolean } | null };
export function AdminAppointments() {
  const [filters, setFilters] = useState('');
  const appointments = useResource<Appointment[]>('/admin/appointments' + filters);
  const action = useAction();
  return <><AccountTitle title="Janji tes VCT" description="Cari kode pada tiket atau saring janji berdasarkan tanggal kedatangan."/><section className="panel">
    <form className="filter-form" onSubmit={event => formAction(event, values => {
      const query = new URLSearchParams();
      for (const [key, value] of values) if (String(value).trim()) query.set(key, String(value).trim());
      const next = query.size ? '?' + query.toString() : '';
      if (next === filters) appointments.reload();
      else setFilters(next);
    })}><label>Kode janji<input name="code" placeholder="VCT-2026-0000" maxLength={25}/></label><label>Tanggal kunjungan<input type="date" name="date"/></label><button className="button button-primary"><Search size={18}/> Cari Janji</button></form>
    <Feedback error={action.error || appointments.error} notice={action.notice}/>{!appointments.data && !appointments.error && <Loading/>}{appointments.data?.length === 0 && <Empty>Tidak ada janji yang sesuai.</Empty>}
    {appointments.data?.map(row => <div className="record" key={row.id}><div><strong>{row.booking_code} · {row.user.alias_name}</strong><p>{dateLabel(row.booking_date)} · {row.time_slot}</p></div><Badge value={row.status}/>{row.status === 'scheduled' && <button className="button button-outline" disabled={action.busy} onClick={() => void action.run(async () => { await api('/admin/appointments/' + row.id + '/check-in', 'POST'); appointments.reload(); }, 'Kehadiran dicatat.')}>Tandai Hadir</button>}{(row.status === 'checked_in' || (row.result?.result_status === 'reactive' && !row.result.confirmed)) && <Link to={'/admin/lab-entry?kode=' + encodeURIComponent(row.booking_code)} className="inline-link"><FlaskConical size={17}/> {row.status === 'checked_in' ? 'Catat Hasil' : 'Konfirmasi Hasil'}</Link>}</div>)}
  </section></>;
}
export function AdminLab() {
  const [query, setQuery] = useSearchParams();
  const [code, setCode] = useState(query.get('kode') ?? '');
  const chosenCode = query.get('kode') ?? '';
  const rows = useResource<Appointment[]>(chosenCode ? '/admin/appointments?code=' + encodeURIComponent(chosenCode) : null);
  const row = rows.data?.[0];
  const confirming = row?.result?.result_status === 'reactive' && !row.result.confirmed;
  const editable = row?.status === 'checked_in' || confirming;
  const [outcome, setOutcome] = useState('non_reactive');
  const action = useAction();
  return <><AccountTitle title="Hasil laboratorium" description="Catat hasil pemeriksaan pada janji yang sudah ditandai hadir."/><section className="panel">
    <form className="filter-form" onSubmit={event => { event.preventDefault(); if (chosenCode === code.trim().toUpperCase()) rows.reload(); else { setOutcome('non_reactive'); setQuery({ kode: code.trim().toUpperCase() }); } }}><label>Kode janji<input required maxLength={25} value={code} onChange={event => setCode(event.target.value)} placeholder="VCT-2026-0000"/></label><button className="button button-primary" disabled={!code.trim()}><Search size={18}/> Cari Janji</button></form>
    <Feedback error={rows.error || action.error} notice={action.notice}/>{chosenCode && !rows.data && !rows.error && <Loading/>}{rows.data?.length === 0 && <Empty>Janji dengan kode ini tidak ditemukan.</Empty>}
    {row && <div className="record"><div><strong>{row.booking_code} · {row.user.alias_name}</strong><p>{dateLabel(row.booking_date)} · {row.time_slot}</p></div><Badge value={row.status}/>{row.result && <Badge value={row.result.result_status}/>}</div>}
    {row && !editable && row.status === 'scheduled' && <Link className="inline-link" to="/admin/appointments">Catat kehadiran di halaman janji temu</Link>}
    {row && !editable && row.status === 'completed' && <p>Hasil pemeriksaan sudah diterbitkan.</p>}
    {row && editable && <form key={row.id + String(confirming)} className="form-stack lab-form" onSubmit={event => formAction(event, values => void action.run(async () => {
      const retest = String(values.get('retest') ?? '');
      await api('/admin/lab-results', 'POST', { booking_id: row.id, result_status: confirming ? 'reactive' : outcome, clinical_notes: values.get('notes'), confirmed: values.get('confirmed') === 'on', ...(retest ? { retest_date: retest } : {}) });
      rows.reload();
    }, 'Hasil berhasil dicatat dan tersedia di akun pengguna.'))}>
      {confirming ? <h2>Konfirmasi hasil reaktif</h2> : <label>Hasil pemeriksaan<select value={outcome} onChange={event => setOutcome(event.target.value)}><option value="non_reactive">Nonreaktif</option><option value="reactive">Reaktif</option><option value="inconclusive">Belum dapat disimpulkan</option></select></label>}
      {(confirming || outcome === 'reactive') && <label className="checkbox-line"><input type="checkbox" name="confirmed" required={confirming}/><span>Diagnosis telah dikonfirmasi sesuai prosedur klinik. Pengguna akan mendapat akses pendampingan pasien setelah hasil ini disimpan.</span></label>}
      {!confirming && outcome === 'non_reactive' && <label>Tanggal tes ulang (opsional)<input type="date" name="retest"/><small>Jika dikosongkan, sistem mencatat rencana awal tiga bulan. Sesuaikan dengan penilaian klinis bila diperlukan.</small></label>}
      <label>Catatan untuk pengguna<textarea name="notes" rows={4} maxLength={2500}/></label><button className="button button-primary" disabled={action.busy}>Simpan Hasil</button>
    </form>}
  </section></>;
}
type ClinicSlot = { id: string; time_slot: string; quota: number; _count: { bookings: number } };
export function AdminSlots() {
  const calendar = useResource<{ day: string; zone: string }>('/clinic-calendar');
  const [customDay, setDay] = useState('');
  const day = customDay || calendar.data?.day || '';
  const rows = useResource<ClinicSlot[]>(day ? '/admin/slots?date=' + day : null);
  const action = useAction();
  const [edit, setEdit] = useState<ClinicSlot | null>(null);
  return <><AccountTitle title="Kelola slot tes" description="Tentukan jam dan jumlah kunjungan yang bisa dipesan setiap hari."/><Feedback error={calendar.error || rows.error || action.error} notice={action.notice}/><div className="care-grid"><section className="panel">
    <h2><CalendarDays size={22}/> {edit ? 'Ubah kuota slot' : 'Tambah slot'}</h2><label>Tanggal kunjungan<input type="date" aria-label="Tanggal kunjungan" min={calendar.data?.day} value={day} onChange={event => { setDay(event.target.value); setEdit(null); }}/></label>
    <form key={edit?.id ?? 'new'} className="form-stack lab-form" onSubmit={event => formAction(event, values => void action.run(async () => {
      const [start, end] = edit ? edit.time_slot.split(' - ') : [values.get('start'), values.get('end')];
      await api('/admin/slots', 'PUT', { date: day, start, end, quota: Number(values.get('quota')) });
      rows.reload(); setEdit(null);
    }, 'Slot berhasil disimpan.'))}><div className="fields-grid"><label>Mulai<input name="start" type="time" required disabled={!!edit} defaultValue={edit?.time_slot.slice(0, 5) ?? '09:00'}/></label><label>Selesai<input name="end" type="time" required disabled={!!edit} defaultValue={edit?.time_slot.slice(-5) ?? '10:00'}/></label></div><label>Kuota<input name="quota" type="number" min={0} max={100} required defaultValue={edit?.quota ?? 4}/><small>Kuota 0 menutup slot yang belum dipesan.</small></label><div className="actions"><button className="button button-primary" disabled={action.busy || !day}>Simpan Slot</button>{edit && <button className="button button-outline" type="button" onClick={() => setEdit(null)}>Batal</button>}</div></form>
    </section><section className="panel"><h2>Daftar slot</h2>{day && <p>{dateLabel(day)}{calendar.data?.zone === 'Asia/Makassar' ? ' · WITA' : ''}</p>}{rows.data?.length === 0 && <Empty>Belum ada slot pada tanggal ini.</Empty>}{day && !rows.data && !rows.error && <Loading/>}{rows.data?.map(slot => <div className="record" key={slot.id}><div><strong>{slot.time_slot}</strong><p>{slot._count.bookings} dari {slot.quota} terpesan</p></div><button className="text-button" onClick={() => setEdit(slot)}>Ubah Kuota</button></div>)}</section></div></>;
}
