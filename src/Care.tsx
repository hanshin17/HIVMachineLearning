
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bell, CalendarDays, CircleCheck, Frown, HeartPulse, LockKeyhole, Meh, MessageCircle, Pill, Send, Smile, SmilePlus, Timer, Angry } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AccountTitle, api, Badge, dateLabel, Empty, Feedback, formAction, Loading, message, PrivateNote, timestamp, useAction, useResource, useSession } from './common.js';

type Schedule = { regimen_name: string; daily_dose_time: string; is_active: boolean; logs: { id: string; log_date: string; status: string }[] };
type Journal = { id: string; mood_score: number; symptoms: string; notes: string; logged_date: string };
type Dashboard = { medical_code: string; next_refill_date: string; discreet_reminder_text: string; schedule?: Schedule; counselor: { alias_name: string }; refillDays: number; streak: number; status: string; confirmedToday: boolean; percentage: number | null };
const refillLabel = (days: number) => days < 0 ? 'Lewat ' + Math.abs(days) + ' hari' : days === 0 ? 'Hari ini' : days + ' hari lagi';
function DashboardData({ children }: { children: (data: Dashboard, reload: () => void) => ReactNode }) {
  const resource = useResource<Dashboard>('/patient/dashboard');
  return <><Feedback error={resource.error}/>{resource.data ? children(resource.data, resource.reload) : !resource.error && <Loading/>}</>;
}
export function PatientDashboard() {
  const { user } = useSession();
  const action = useAction();
  return <><AccountTitle title={'Halo, ' + user?.alias_name} description="Catat minum obat dan lihat rencana pengambilan obat berikutnya."/><DashboardData>{(data, reload) => <>
    <Feedback error={action.error} notice={action.notice}/>
    <div className="care-grid"><section className="panel dose-card"><div className="feature-icon green"><Pill/></div><h2>Minum obat hari ini</h2>{data.schedule?.is_active ? <>
      <p>{data.schedule.regimen_name} · Pukul {data.schedule.daily_dose_time}</p>
      <button type="button" disabled={data.confirmedToday || action.busy} className="button button-primary" onClick={() => void action.run(async () => { await api('/patient/dose', 'POST'); reload(); }, 'Catatan minum obat hari ini tersimpan.')}>{data.confirmedToday ? <><CircleCheck size={19}/> Sudah Tercatat Hari Ini</> : 'Konfirmasi Minum Obat Hari Ini'}</button>
    </> : <p>Jadwal terapi menunggu konfirmasi tenaga kesehatan. Kamu dapat menghubungi konselor untuk membicarakan langkah berikutnya.</p>}</section>
    <section className="panel metrics"><div><Timer/><span><small>Hari berturut-turut</small><strong>{data.schedule?.is_active ? data.streak + ' hari' : 'Menunggu jadwal'}</strong></span></div><div><CalendarDays/><span><small>Pengambilan obat berikutnya</small><strong>{data.schedule?.is_active ? refillLabel(data.refillDays) : 'Menunggu jadwal'}</strong>{data.schedule?.is_active && <small>{dateLabel(data.next_refill_date)}</small>}</span></div></section></div>
    <div className="panel record"><div><h2>Konselormu</h2><p>{data.counselor.alias_name} · {data.medical_code}</p></div><Link to="/patient/chat" className="button button-outline"><MessageCircle size={18}/> Buka Konsultasi</Link></div>
    <section className="panel"><h2>Riwayat minum obat</h2>{data.schedule?.logs.length ? data.schedule.logs.slice(0, 10).map(log => <div className="record" key={log.id}><span>{dateLabel(log.log_date)}</span><Badge value={log.status}/></div>) : <Empty>Belum ada catatan minum obat.</Empty>}</section>
  </>}</DashboardData></>;
}
const moods = [ { name: 'Sangat tidak nyaman', Icon: Angry }, { name: 'Kurang nyaman', Icon: Frown }, { name: 'Biasa saja', Icon: Meh }, { name: 'Baik', Icon: Smile }, { name: 'Sangat baik', Icon: SmilePlus } ];
const symptoms = ['Mual', 'Pusing', 'Lemas', 'Insomnia', 'Ruam', 'Tidak Ada'];
function JournalHistory({ entries }: { entries: Journal[] }) {
  return entries.length ? <div className="stack journal-history">{entries.map(entry => {
    const mood = moods[entry.mood_score - 1];
    return <article className="note-box" key={entry.id}><div className="record"><strong>{mood?.name ?? entry.mood_score}</strong><small>{timestamp(entry.logged_date)}</small></div>{entry.symptoms && <p>{entry.symptoms}</p>}{entry.notes && <p className="message-text">{entry.notes}</p>}</article>;
  })}</div> : <Empty>Belum ada catatan jurnal.</Empty>;
}
export function PatientJournal() {
  const entries = useResource<Journal[]>('/patient/journal');
  const action = useAction();
  const [mood, setMood] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  function toggle(symptom: string) {
    setSelected(old => old.includes(symptom) ? old.filter(name => name !== symptom) : symptom === 'Tidak Ada' ? [symptom] : [...old.filter(name => name !== 'Tidak Ada'), symptom]);
  }
  return <><AccountTitle title="Jurnal harian" description="Catat perasaan dan gejalamu untuk dibicarakan bersama konselor."/><div className="panel">
    <form className="form-stack" onSubmit={event => { event.preventDefault(); void action.run(async () => { await api('/patient/journal', 'POST', { mood_score: mood, symptoms: selected, notes }); setMood(0); setSelected([]); setNotes(''); entries.reload(); }, 'Jurnalmu sudah tersimpan.'); }}>
      <fieldset className="question"><legend>Bagaimana perasaanmu hari ini?</legend><div className="mood-grid">{moods.map(({ name, Icon }, index) => <label key={name} className={'mood' + (mood === index + 1 ? ' selected' : '')}><input type="radio" name="mood" value={index + 1} checked={mood === index + 1} onChange={() => setMood(index + 1)} required/><Icon size={26}/><span>{name}</span></label>)}</div></fieldset>
      <fieldset className="question"><legend>Gejala yang kamu rasakan</legend><div className="chips">{symptoms.map(symptom => <label key={symptom} className="checkbox-line"><input type="checkbox" checked={selected.includes(symptom)} onChange={() => toggle(symptom)}/>{symptom === 'Tidak Ada' ? 'Tidak ada' : symptom}</label>)}</div></fieldset>
      <label>Catatan tambahan<textarea rows={4} maxLength={2000} value={notes} onChange={event => setNotes(event.target.value)}/></label><Feedback error={action.error} notice={action.notice}/>
      <button className="button button-primary" disabled={!mood || action.busy}>Simpan Jurnal</button>
    </form></div><section className="panel"><h2>Riwayat jurnal</h2><Feedback error={entries.error}/>{entries.data ? <JournalHistory entries={entries.data}/> : !entries.error && <Loading/>}</section></>;
}
function ReminderForm({ initial, time }: { initial: string; time: string }) {
  const [label, setLabel] = useState(initial);
  const action = useAction();
  return <div className="care-grid"><section className="panel"><h2>Nama pengingat</h2><form className="form-stack" onSubmit={event => { event.preventDefault(); void action.run(async () => { await api('/patient/reminder', 'PUT', { text: label }); setLabel(label.trim()); }, 'Nama pengingat tersimpan.'); }}>
    <label>Teks yang tampil pada pengingat<input maxLength={90} required value={label} onChange={event => setLabel(event.target.value)}/><small>Pilih teks yang nyaman jika dilihat orang lain.</small></label><Feedback error={action.error} notice={action.notice}/><button className="button button-primary" disabled={action.busy || !label.trim()}>Simpan Pengaturan</button>
  </form></section><section className="panel"><h2>Pratinjau layar kunci</h2><div className="phone-preview"><LockKeyhole size={16}/><strong>{time}</strong><div className="phone-note"><Bell size={16}/><div><small>Pengingat</small><p>{label.trim() || 'Teks pengingatmu'}</p></div></div></div></section></div>;
}
export function PatientSettings() {
  return <><AccountTitle title="Pengaturan privasi" description="Sesuaikan tampilan pengingat di pratinjau layar kunci."/><DashboardData>{data => <ReminderForm initial={data.discreet_reminder_text} time={data.schedule?.daily_dose_time ?? '21:00'}/>}</DashboardData></>;
}

type Message = { id: string; sender_id: string; message_text: string; is_read: boolean; sent_at: string };
function Chat({ url, title, onSeen }: { url: string; title: string; onSeen?: () => void }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [pollError, setPollError] = useState('');
  const [draft, setDraft] = useState('');
  const [refresh, setRefresh] = useState(0);
  const end = useRef<HTMLDivElement>(null);
  const { user } = useSession();
  const action = useAction();
  useEffect(() => {
    let valid = true;
    let running = false;
    async function update() {
      if (running || document.visibilityState === 'hidden') return;
      running = true;
      try {
        const rows = await api<Message[]>(url);
        if (!valid) return;
        setMessages(rows); setPollError('');
        const ids = rows.filter(row => !row.is_read && row.sender_id !== user?.id).map(row => row.id);
        if (ids.length) { await api(url + '/seen', 'POST', { ids }); if (valid) onSeen?.(); }
      } catch (error) { if (valid) setPollError(message(error)); }
      finally { running = false; }
    }
    void update();
    const interval = window.setInterval(update, 3500);
    document.addEventListener('visibilitychange', update);
    return () => { valid = false; window.clearInterval(interval); document.removeEventListener('visibilitychange', update); };
  }, [url, refresh, user?.id, onSeen]);
  const last = messages?.at(-1)?.id;
  useEffect(() => { if (last && end.current?.parentElement) end.current.parentElement.scrollTop = end.current.parentElement.scrollHeight; }, [last]);
  return <section className="panel chat"><div className="chat-heading"><span className="avatar"><MessageCircle size={19}/></span><div><h2>{title}</h2><small>Percakapan pribadi</small></div></div><div className="chat-scroll" aria-label="Riwayat percakapan">
    {!messages && !pollError && <Loading/>}{messages?.length === 0 && <Empty>Belum ada pesan. Kamu bisa memulai percakapan di sini.</Empty>}
    {messages?.map(row => <div className={'bubble' + (row.sender_id === user?.id ? ' own' : '')} key={row.id}><p className="message-text">{row.message_text}</p><small>{timestamp(row.sent_at)}</small></div>)}<div ref={end}/>
  </div><Feedback error={action.error || pollError}/><form className="chat-form" onSubmit={event => { event.preventDefault(); void action.run(async () => { await api(url, 'POST', { message: draft }); setDraft(''); setRefresh(value => value + 1); }); }}><input aria-label="Tulis pesan" placeholder="Tulis pesan…" value={draft} maxLength={1500} required onChange={event => setDraft(event.target.value)}/><button className="button button-primary" disabled={action.busy || !draft.trim()} aria-label="Kirim pesan"><Send size={18}/></button></form></section>;
}
export function PatientChat() {
  return <><AccountTitle title="Konsultasi pribadi" description="Kirim pertanyaan atau ceritakan hal yang ingin kamu bahas dengan konselormu."/><DashboardData>{data => <Chat url="/patient/chat" title={data.counselor.alias_name}/>}</DashboardData><PrivateNote>Untuk kebutuhan medis mendesak, hubungi fasilitas kesehatan secara langsung.</PrivateNote></>;
}

type Client = { medical_code: string; alias_name: string; next_refill_date: string; active: boolean; status: string; percentage: number | null; unread: number };
export function CounselorDashboard() {
  const clients = useResource<Client[]>('/counselor/patients');
  const data = clients.data ?? [];
  return <><AccountTitle title="Daftar pasien" description="Pantau catatan terapi dan jadwal pengambilan obat pasien yang kamu dampingi."/><Feedback error={clients.error}/>{!clients.data && !clients.error && <Loading/>}
    <div className="metric-grid"><div className="panel quick-stat"><UsersIcon/><span>Pasien dampingan<strong>{data.length}</strong></span></div><div className="panel quick-stat"><HeartPulse/><span>Perlu tindak lanjut<strong>{data.filter(row => row.active && row.status !== 'compliant').length}</strong></span></div><div className="panel quick-stat"><MessageCircle/><span>Pesan baru<strong>{data.reduce((total, row) => total + row.unread, 0)}</strong></span></div></div>
    <section className="panel"><h2>Pasien dampingan</h2>{clients.data?.length === 0 && <Empty>Belum ada pasien yang ditugaskan kepadamu.</Empty>}
    {data.map(row => <div className="record" key={row.medical_code}><div><strong>{row.alias_name}</strong><p>{row.medical_code} {row.active ? '· ' + dateLabel(row.next_refill_date) : ''}</p></div><Badge value={row.active ? row.status : 'Menunggu jadwal'}/><Link className="inline-link" to={'/counselor/patients/' + row.medical_code}>Lihat Ringkasan</Link></div>)}</section>
  </>;
}
function UsersIcon() { return <HeartPulse/>; }
type Detail = Dashboard & { alias_name: string; journal: Journal[] };
export function CounselorDetail() {
  const code = useParams().medical_code!;
  const endpoint = '/counselor/patients/' + encodeURIComponent(code);
  const resource = useResource<Detail>(endpoint);
  const clinic = useResource<{ day: string }>('/clinic-calendar');
  const action = useAction();
  const data = resource.data;
  return <><AccountTitle title={data?.alias_name ?? 'Ringkasan pasien'} description={data?.medical_code} back="/counselor/dashboard"/><Feedback error={resource.error || action.error || clinic.error} notice={action.notice}/>{!data && !resource.error && <Loading/>}{data && <>
    <div className="care-grid"><section className="panel"><h2>Kepatuhan 30 hari</h2><strong className="big-number">{data.percentage === null ? '—' : data.percentage + '%'}</strong><Badge value={data.schedule?.is_active ? data.status : 'Menunggu jadwal'}/><p>{data.schedule?.is_active ? 'Berdasarkan hari dengan catatan minum obat.' : 'Aktifkan setelah jadwal terapi dipastikan oleh tenaga kesehatan.'}</p></section><section className="panel"><h2>Ambil obat berikutnya</h2>{data.schedule?.is_active ? <><p>{dateLabel(data.next_refill_date)} · {refillLabel(data.refillDays)}</p><button className="button button-outline" disabled={action.busy} onClick={() => void action.run(async () => { await api(endpoint + '/refill', 'POST'); resource.reload(); }, 'Jadwal pengambilan obat diperbarui.')}>Perbarui Jadwal Ambil Obat (+30 Hari)</button></> : <p>Menunggu konfirmasi jadwal terapi.</p>}</section></div>
    {!data.schedule?.is_active && <section className="panel"><h2>Konfirmasi jadwal terapi</h2><form className="form-stack" onSubmit={event => formAction(event, values => void action.run(async () => {
      await api(endpoint + '/activate', 'POST', { regimen: values.get('regimen'), time: values.get('time'), start: values.get('start'), refill: values.get('refill'), approved: values.get('approved') === 'on' }); resource.reload();
    }, 'Jadwal terapi dikonfirmasi.'))}><div className="fields-grid"><label>Regimen yang diresepkan<input name="regimen" required maxLength={100} placeholder="Sesuai resep tenaga kesehatan"/></label><label>Jam sesuai rencana terapi<input name="time" required type="time"/></label><label>Tanggal mulai<input name="start" required type="date" max={clinic.data?.day}/></label><label>Tanggal ambil obat<input name="refill" required type="date"/></label></div><label className="checkbox-line"><input name="approved" type="checkbox" required/> Jadwal ini sesuai rencana terapi yang disahkan oleh tenaga kesehatan.</label><button className="button button-primary" disabled={action.busy}>Aktifkan Jadwal Terapi</button></form></section>}
    <section className="panel"><div className="record"><h2>Riwayat jurnal</h2><Link className="button button-outline" to={'/counselor/messages?pasien=' + encodeURIComponent(code)}><MessageCircle size={17}/> Buka Pesan</Link></div><JournalHistory entries={data.journal}/></section>
  </>}</>;
}
export function CounselorMessages() {
  const clients = useResource<Client[]>('/counselor/patients');
  const [query, setQuery] = useSearchParams();
  const selected = clients.data?.find(row => row.medical_code === query.get('pasien')) ?? clients.data?.[0];
  return <><AccountTitle title="Pesan pribadi" description="Lanjutkan konsultasi dengan pasien yang kamu dampingi."/><Feedback error={clients.error}/>{!clients.data && !clients.error && <Loading/>}{clients.data?.length === 0 && <Empty>Belum ada percakapan dengan pasien dampingan.</Empty>}
    {selected && <div className="inbox"><nav className="panel inbox-nav" aria-label="Daftar percakapan">{clients.data?.map(row => <button key={row.medical_code} type="button" aria-pressed={selected.medical_code === row.medical_code} onClick={() => setQuery({ pasien: row.medical_code })}><span><strong>{row.alias_name}</strong><small>{row.medical_code}</small></span>{row.unread > 0 && <span className="status">{row.unread}</span>}</button>)}</nav><Chat key={selected.medical_code} url={'/counselor/chat/' + encodeURIComponent(selected.medical_code)} title={selected.alias_name} onSeen={clients.reload}/></div>}
  </>;
}
