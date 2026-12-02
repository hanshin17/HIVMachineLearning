
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, CircleAlert, CircleCheck, Clock3, Copy, Eye, EyeOff, FileText, FlaskConical, Heart, QrCode, Stethoscope, UserRound } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { questions } from '../shared/screening.js';
import { api, Badge, dateLabel, Empty, Feedback, formAction, homes, Loading, PrivateNote, PublicPage, timestamp, useAction, useResource, useSession, type Role, type User } from './common.js';

const demoAccounts = [
  { label: 'Pengunjung', purpose: 'Pesan jadwal dan lihat hasil tes', email: 'publik1@ruangaman.id', Icon: UserRound },
  { label: 'Pasien', purpose: 'Catat minum obat dan hubungi konselor', email: 'pasien1@ruangaman.id', Icon: Heart },
  { label: 'Konselor', purpose: 'Lihat pasien dampingan dan pesan', email: 'dr.nadia@ruangaman.id', Icon: Stethoscope },
  { label: 'Petugas klinik', purpose: 'Kelola janji tes dan hasil lab', email: 'admin@ruangaman.id', Icon: FileText },
];
function accountDestination(from: unknown, role: Role) {
  if (typeof from !== 'string') return homes[role];
  const section = /^\/(booking|test-result|patient|admin|counselor)(?:[/?#]|$)/.exec(from)?.[1];
  if (section === role || ((role === 'public' || role === 'patient') && ['booking', 'test-result'].includes(section ?? ''))) return from;
  return homes[role];
}

export function Auth({ register = false }: { register?: boolean }) {
  const { user, setUser, loading, error } = useSession();
  const go = useNavigate();
  const location = useLocation();
  const action = useAction();
  const from = location.state?.from;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [demo, setDemo] = useState('');
  const submit = useRef<HTMLButtonElement>(null);
  const showDemo = !register && import.meta.env.DEV && ['127.0.0.1', 'localhost', '[::1]'].includes(window.location.hostname);
  const bookingIntent = typeof from === 'string' && /^\/booking(?:[/?#]|$)/.test(from);
  if (loading) return <PublicPage title={register ? 'Buat akun' : 'Masuk ke akunmu'}><Loading/></PublicPage>;
  if (user) return <Navigate to={accountDestination(from, user.role)} replace/>;
  return <PublicPage eyebrow="AKUN RUANGAMAN" title={register ? 'Buat akun RuangAman' : 'Masuk ke RuangAman'} description={register ? 'Pilih nama samaran dan buat kata sandi khusus untuk akun ini.' : bookingIntent ? 'Masuk untuk melanjutkan pemesanan jadwal tes.' : 'Gunakan email dan kata sandi yang kamu daftarkan di RuangAman.'}><div className={showDemo ? 'auth-layout' : ''}><div className="auth-content panel">
    <form className="form-stack" onSubmit={event => formAction(event, values => void action.run(async () => {
      const data = await api<{ user: User }>(register ? '/register' : '/login', 'POST', Object.fromEntries(values));
      setUser(data.user);
      go(accountDestination(from, data.user.role), { replace: true });
    }))}>
      {register && <label>Nama samaran<input name="alias_name" autoComplete="nickname" placeholder="Contoh: Langit Pagi" aria-describedby="alias-help" required minLength={2} maxLength={50}/><small id="alias-help">Nama ini akan terlihat oleh petugas saat kamu membuat janji.</small></label>}
      <label>Alamat email<input name="email" type="email" required maxLength={254} autoComplete="username" value={email} onChange={event => { setEmail(event.target.value); setDemo(''); }}/></label>
      <div className="form-field"><label htmlFor="account-password">Kata sandi RuangAman</label><div className="password-field">
        <input id="account-password" name="password" type={showPassword ? 'text' : 'password'} required minLength={register ? 10 : 1} maxLength={72} autoComplete={register ? 'new-password' : 'current-password'} aria-describedby="password-help" value={password} onChange={event => { setPassword(event.target.value); setDemo(''); }}/>
        <button type="button" aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-controls="account-password" onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
      </div><small id="password-help">{register ? 'Minimal 10 karakter. Buat kata sandi baru yang berbeda dari kata sandi emailmu.' : 'Jika memakai alamat Gmail, masukkan kata sandi akun RuangAman yang kamu buat saat mendaftar.'}</small></div>
      <Feedback error={action.error || error}/><button ref={submit} className="button button-primary" disabled={action.busy}>{action.busy ? 'Sedang memproses…' : register ? 'Daftar sebagai Pengunjung' : 'Masuk'} <ArrowRight size={18}/></button>
    </form>
    <p className="auth-switch">{register ? 'Sudah punya akun?' : 'Belum punya akun RuangAman?'} <Link to={register ? '/login' : '/register'} state={location.state}>{register ? 'Masuk' : 'Daftar'}</Link></p>
    <PrivateNote>Nama asli dan NIK tidak diminta.</PrivateNote>
  </div>{showDemo && <aside className="panel demo-panel" aria-labelledby="demo-title"><h2 id="demo-title">Coba dengan akun demo</h2><p>Pilih peran untuk mengisi email dan kata sandi secara otomatis, lalu klik <strong>Masuk</strong>. Gunakan data fiktif saat mencoba.</p><div className="demo-choices">{demoAccounts.map(({ label, purpose, email, Icon }) => <button key={email} type="button" className={'demo-choice' + (demo === label ? ' selected' : '')} disabled={action.busy} aria-pressed={demo === label} onClick={() => {
    setEmail(email);
    setPassword('password123');
    setShowPassword(false);
    setDemo(label);
    submit.current?.focus();
  }}><Icon size={20}/><span><strong>{label}</strong><small>{purpose}</small></span><ArrowRight size={16}/></button>)}</div><p className="sr-only" role="status">{demo && 'Akun demo ' + demo + ' siap. Tekan Masuk untuk melanjutkan.'}</p></aside>}</div></PublicPage>;
}
type ScreeningResult = { risk_level: 'low' | 'moderate' | 'high_pep_urgent' };
export function Screening() {
  const [answers, setAnswers] = useState<number[]>([]);
  const [step, setStep] = useState(0);
  const [save, setSave] = useState(false);
  const [result, setResult] = useState<ScreeningResult | null>(null);
  const action = useAction();
  const question = questions[step];
  const urgent = result?.risk_level === 'high_pep_urgent';
  const urgentAnswer = !result && step === 0 && answers[0] === 0;
  const possibleUrgent = !result && step > 0 && answers[0] === 3;
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    if (moveFocus.current) {
      stepHeading.current?.focus();
      moveFocus.current = false;
    }
  }, [step, result]);
  const select = (index: number) => {
    setAnswers(previous => { const next = [...previous]; next[step] = index; return next; });
  };
  return <PublicPage eyebrow="TANPA AKUN" title="Skrining mandiri HIV" description="Jawab hingga enam pertanyaan untuk mencari tahu langkah berikutnya. Hasil skrining tidak menentukan apakah kamu memiliki HIV."><div className="panel flow-card">
    {result ? <div className="result-block">
      <div className={'feature-icon ' + (urgent ? 'sand' : 'green')}>{urgent ? <CircleAlert/> : <CircleCheck/>}</div>
      <h2 ref={stepHeading} tabIndex={-1}>{urgent ? 'Segera konsultasikan tentang PEP' : result.risk_level === 'moderate' ? 'Pertimbangkan konseling dan tes HIV' : 'Tes HIV tetap tersedia untukmu'}</h2>
      {urgent ? <><div className="feedback warning" role="alert">Hubungi fasilitas kesehatan atau datang ke IGD secepat mungkin untuk penilaian PEP. PEP perlu dimulai sesegera mungkin dan paling lambat 72 jam setelah paparan. Jangan menunggu jadwal tes.</div><p>Tenaga kesehatan dapat membantu menilai paparanmu dan menentukan langkah yang sesuai.</p></> : <p>{result.risk_level === 'moderate' ? 'Jawabanmu menunjukkan ada kemungkinan paparan yang patut dibicarakan dengan tenaga kesehatan.' : 'Berdasarkan jawabanmu, kemungkinan paparan tampak lebih rendah. Kamu tetap dapat berkonsultasi atau menjalani tes untuk mengetahui status HIV.'}</p>}
      <div className="actions"><Link className={'button ' + (urgent ? 'button-outline' : 'button-primary')} to="/booking">Lihat Jadwal Tes <ArrowRight size={17}/></Link><button className="button button-outline" type="button" onClick={() => { moveFocus.current = true; setStep(0); setAnswers([]); setResult(null); setSave(false); }}>Ulangi Skrining</button></div>
    </div> : <><div className="step-meta"><strong>Pertanyaan {step + 1} dari {questions.length}</strong></div><progress value={step + 1} max={questions.length} aria-label="Kemajuan skrining"/>
      {possibleUrgent && <div className="feedback warning">Jika paparan mungkin terjadi dalam 72 jam terakhir, segera hubungi fasilitas kesehatan untuk penilaian PEP.</div>}
      <h2 id="screening-question" className="screening-question" ref={stepHeading} tabIndex={-1}>{question.title}</h2>
      <fieldset className="question" key={step} aria-labelledby="screening-question" aria-describedby="screening-help"><p id="screening-help">{question.help} Pilih satu jawaban.</p><div className="option-list">{question.options.map((option, index) => <label className={'option' + (answers[step] === index ? ' selected' : '')} key={option}><input type="radio" name="answer" checked={answers[step] === index} onChange={() => select(index)}/>{option}</label>)}</div></fieldset>
      {urgentAnswer && <div className="feedback warning" role="alert">Segera hubungi fasilitas kesehatan atau IGD untuk menanyakan PEP. Jangan menunggu jadwal tes.</div>}
      {step === questions.length - 1 && <label className="checkbox-line"><input type="checkbox" checked={save} onChange={e => setSave(e.target.checked)}/> Simpan jawaban tanpa nama untuk membantu memperbaiki layanan (opsional).</label>}
      <Feedback error={action.error}/>
      <div className="actions step-actions">{step > 0 && <button type="button" className="button button-outline" disabled={action.busy} onClick={() => { moveFocus.current = true; setStep(step - 1); }}><ArrowLeft size={17}/> Pertanyaan Sebelumnya</button>}<button type="button" className="button button-primary" disabled={answers[step] === undefined || action.busy} onClick={() => {
        if (urgentAnswer) {
          moveFocus.current = true;
          setResult({ risk_level: 'high_pep_urgent' });
        } else if (step < questions.length - 1) {
          moveFocus.current = true;
          setStep(step + 1);
        } else void action.run(async () => {
          const summary = await api<ScreeningResult>('/screening', 'POST', { answers, save });
          moveFocus.current = true;
          setResult(summary);
        });
      }}>{action.busy ? 'Menyiapkan ringkasan…' : urgentAnswer ? 'Lihat Langkah Segera' : step < questions.length - 1 ? 'Pertanyaan Berikutnya' : 'Lihat Ringkasan'} <ArrowRight size={17}/></button></div>
    </>}
  </div><PrivateNote>Jawabanmu tidak dikaitkan dengan akun.</PrivateNote></PublicPage>;
}
export type Booking = { id: string; booking_code: string; booking_date: string; time_slot: string; status: string };
type Slot = { id: string; time_slot: string; remaining: number };
const bookingDate = /^\d{4}-\d{2}-\d{2}$/;
const datesFormatter = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const bookingSteps = ['Buat janji', 'Datang ke klinik', 'Lihat hasil tes'];
function VisitSteps({ current }: { current: number }) {
  return <ol className="visit-steps" aria-label="Alur layanan tes VCT">{bookingSteps.map((label, index) =>
    <li key={label} aria-current={index === current ? 'step' : undefined}>
      <span aria-hidden="true">{index + 1}</span>{label}
    </li>,
  )}</ol>;
}
export function BookingPage() {
  const [query] = useSearchParams();
  const { user, setUser, loading, error: sessionError, refresh } = useSession();
  const calendar = useResource<{ day: string; zone: string }>('/clinic-calendar');
  const [chosenDay, setDay] = useState(query.get('tanggal') ?? '');
  const today = calendar.data?.day ?? '';
  const day = today && bookingDate.test(chosenDay) && chosenDay >= today ? chosenDay : today;
  const slots = useResource<Slot[]>(day ? '/slots?date=' + encodeURIComponent(day) : null);
  const canBook = user?.role === 'public' || user?.role === 'patient';
  const bookings = useResource<Booking[]>(canBook ? '/bookings' : null);
  const [slot, setSlot] = useState(query.get('slot') ?? '');
  const [ticketId, setTicket] = useState('');
  const [cancelId, setCancel] = useState('');
  const [copiedId, setCopied] = useState('');
  const ticketHeading = useRef<HTMLHeadingElement>(null);
  const action = useAction();
  const active = bookings.data?.filter(row => row.status !== 'cancelled') ?? [];
  const ticket = active.find(row => row.id === ticketId) ?? [...active].reverse().find(row => ['scheduled', 'checked_in'].includes(row.status) && row.booking_date.slice(0, 10) >= today) ?? active[0];
  const selectedSlot = slots.data?.find(row => row.id === slot && row.remaining > 0);
  const requestedSlotUnavailable = Boolean(query.get('slot') && slot === query.get('slot') && slots.data && !selectedSlot);
  const timeZone = calendar.data?.zone === 'Asia/Makassar' ? 'WITA' : calendar.data?.zone ?? '';
  const signIn = { from: day ? '/booking?' + new URLSearchParams({ tanggal: day, ...(selectedSlot ? { slot: selectedSlot.id } : {}) }).toString() : '/booking' };
  const dates = today ? Array.from({ length: 4 }, (_, index) => new Date(Date.parse(today + 'T00:00:00Z') + index * 86_400_000)) : [];
  const chooseDate = (next: string) => { setDay(next); setSlot(''); };
  const revealTicket = (id: string) => {
    setCancel('');
    setCopied('');
    setTicket(id);
    if (ticket?.id === id) ticketHeading.current?.focus();
  };
  const visibleTicket = ticket?.id;
  useEffect(() => {
    if (ticketId && ticketId === visibleTicket) ticketHeading.current?.focus();
  }, [ticketId, visibleTicket]);
  return <PublicPage eyebrow="KONSELING DAN TES HIV" title="Buat janji tes HIV (VCT)" description="Lihat jadwal, masuk dengan akun RuangAman, lalu tunjukkan kode tiket saat datang ke klinik."><VisitSteps current={0}/><Feedback error={calendar.error || sessionError || bookings.error || action.error} notice={action.notice}/>
    {(calendar.error || sessionError || bookings.error) && <button type="button" className="button button-outline resource-retry" disabled={action.busy} onClick={() => void action.run(async () => { calendar.reload(); bookings.reload(); await refresh(); })}>Coba Muat Lagi</button>}
    <div className="booking-layout"><div className="panel form-stack">
      <h2><CalendarDays size={23}/> Pilih tanggal kunjungan</h2>
      {!today && !calendar.error && <Loading/>}
      {dates.length > 0 && <div className="date-choices" role="group" aria-label="Pilihan tanggal terdekat">{dates.map((value, index) => {
        const key = value.toISOString().slice(0, 10);
        return <button key={key} type="button" aria-pressed={day === key} className={'slot date-choice' + (day === key ? ' selected' : '')} onClick={() => chooseDate(key)}>{index === 0 ? 'Hari ini' : index === 1 ? 'Besok' : datesFormatter.format(value)}{index < 2 && <small>{datesFormatter.format(value)}</small>}</button>;
      })}</div>}
      {today && <label>Pilih tanggal lain<input type="date" value={day} min={today} onChange={event => chooseDate(event.target.value)}/></label>}
      <div><h3>Pilih jam kunjungan {timeZone && <small>({timeZone})</small>}</h3><Feedback error={slots.error}/>
      {slots.error && <button className="text-button" type="button" onClick={slots.reload}>Coba Muat Jam Lagi</button>}
      {!slots.data && !slots.error && day && <Loading/>}
      {slots.data && !slots.data.some(row => row.remaining > 0) && <Empty>Tidak ada jam yang bisa dipesan pada tanggal ini. Coba pilih besok atau tanggal lain.</Empty>}
      <div className="slots" role="group" aria-label="Jam kunjungan">{slots.data?.map(row => <button key={row.id} type="button" disabled={row.remaining <= 0 || action.busy} aria-pressed={row.id === selectedSlot?.id} className={'slot' + (row.id === selectedSlot?.id ? ' selected' : '')} onClick={() => setSlot(row.id)}><strong>{row.time_slot}</strong><small>{row.remaining ? row.remaining + ' tempat tersedia' : 'Penuh'}</small></button>)}</div></div>
      {requestedSlotUnavailable && <div className="feedback warning">Jam yang kamu pilih sebelumnya sudah tidak tersedia. Pilih jam lain untuk melanjutkan.</div>}
      {selectedSlot && <div className="note-box booking-summary" role="status"><strong>Jadwal yang dipilih</strong><p>{dateLabel(day)} · {selectedSlot.time_slot} {timeZone}</p></div>}
      {!loading && (canBook ? <><button type="button" className="button button-primary" disabled={!selectedSlot || action.busy} onClick={() => void action.run(async () => {
        try {
          const booked = await api<Booking>('/bookings', 'POST', { slot_id: selectedSlot?.id });
          revealTicket(booked.id);
          bookings.reload();
          setSlot('');
        }
        finally { slots.reload(); }
      }, 'Janji berhasil dibuat. Kode tiket tersedia di bawah.')}>{action.busy ? 'Sedang memproses…' : 'Pesan Jadwal Ini'} <ArrowRight size={17}/></button>{!selectedSlot && !slots.error && <small>Pilih satu jam yang tersedia untuk memesan.</small>}</> : user ? <div className="note-box"><p>Gunakan akun pengunjung atau pasien untuk membuat janji tes pribadi.</p><Link className="inline-link" to={homes[user.role]}>Kembali ke akun <ArrowRight size={16}/></Link></div> : <div className="stack"><p>{selectedSlot ? 'Pilihan jadwal ini akan terbawa setelah kamu masuk.' : 'Kamu bisa melihat jadwal sekarang. Masuk atau daftar untuk memesan.'}</p><div className="actions"><Link className="button button-primary" to="/login" state={signIn}>Masuk untuk Memesan <ArrowRight size={17}/></Link><Link className="button button-outline" to="/register" state={signIn}>Buat Akun</Link></div></div>)}
      <PrivateNote>Kamu cukup menggunakan nama samaran saat membuat janji.</PrivateNote>
    </div><section className="panel ticket"><h2 ref={ticketHeading} tabIndex={-1}><QrCode size={21}/> Tiket kunjungan</h2>
      {ticket ? <><Badge value={ticket.status}/><div className="ticket-code-box"><small>Kode janji</small><p className="ticket-code">{ticket.booking_code}</p></div><p><strong>{dateLabel(ticket.booking_date)}</strong><br/>{ticket.time_slot} {timeZone}</p>
        <p className="ticket-help">{ticket.status === 'completed' ? 'Hasil tes dapat dibuka melalui akun ini.' : ticket.status === 'checked_in' ? 'Petugas sudah mencatat kehadiranmu. Hasil akan muncul setelah diterbitkan.' : 'Tunjukkan kode janji ini kepada petugas saat tiba di klinik.'}</p>
        <div className="actions ticket-actions"><button className="button button-outline" type="button" disabled={action.busy} onClick={() => void action.run(async () => {
          try { await navigator.clipboard.writeText(ticket.booking_code); }
          catch { throw new Error('Kode belum bisa disalin otomatis. Kamu bisa memilih dan menyalin teks kode di tiket.'); }
          setCopied(ticket.id);
        })}><Copy size={16}/> {copiedId === ticket.id ? 'Kode Tersalin' : 'Salin Kode'}</button>
          {ticket.status !== 'scheduled' && <Link className="inline-link" to="/test-result">Lihat hasil tes <ArrowRight size={16}/></Link>}
        </div>
        <span className="sr-only" role="status">{copiedId === ticket.id ? 'Kode janji tersalin.' : ''}</span>
        {ticket.status === 'scheduled' && (cancelId === ticket.id ? <div className="note-box cancel-confirm"><p>Batalkan janji {ticket.booking_code}?</p><div className="actions ticket-actions"><button type="button" className="button button-outline" disabled={action.busy} onClick={() => setCancel('')}>Simpan Janji</button><button type="button" className="button button-danger" disabled={action.busy} onClick={() => void action.run(async () => {
          await api('/bookings/' + ticket.id + '/cancel', 'POST');
          setCancel(''); setTicket(''); bookings.reload(); slots.reload();
        }, 'Janji telah dibatalkan.')}>Ya, Batalkan</button></div></div> : <button type="button" className="text-button" disabled={action.busy} onClick={() => setCancel(ticket.id)}>Batalkan janji</button>)}
      </> : canBook && !bookings.data && !bookings.error ? <Loading/> : <Empty>Setelah memesan jadwal, kode tiket, tanggal, dan jam kunjungan akan muncul di sini.</Empty>}
    </section></div>
    {canBook && <section className="panel booking-history"><div className="record"><h2>Janji saya</h2>{user.role === 'public' && <button type="button" className="text-button" disabled={action.busy} onClick={() => void action.run(async () => { await api('/logout', 'POST'); setUser(null); })}>Keluar dari akun</button>}</div>
      {bookings.data?.length === 0 && <Empty>Belum ada janji. Pilih tanggal dan jam di atas untuk membuat janji.</Empty>}
      {bookings.data?.map(row => <div className="record" key={row.id}><div><strong>{row.booking_code}</strong><p>{dateLabel(row.booking_date)} · {row.time_slot}</p></div><Badge value={row.status}/>{row.status !== 'cancelled' && <button type="button" className="text-button" onClick={() => revealTicket(row.id)}>Lihat tiket</button>}</div>)}
      <div className="actions"><Link className="inline-link" to="/test-result">Buka hasil tes <ArrowRight size={16}/></Link></div>
    </section>}
  </PublicPage>;
}
type TestResult = { id: string; result_status: string; clinical_notes: string; next_retest_date: string | null; tested_at: string; confirmed: boolean; booking: { booking_code: string } };
export function TestResults() {
  const { user, loading, error, refresh } = useSession();
  const retry = useAction();
  if (loading) return <PublicPage title="Hasil tes HIV (VCT)"><Loading/></PublicPage>;
  if (error) return <PublicPage title="Hasil tes HIV (VCT)"><Feedback error={retry.error || error}/><button type="button" className="button button-outline" disabled={retry.busy} onClick={() => void retry.run(async () => { await refresh(); })}>{retry.busy ? 'Menghubungkan…' : 'Coba Lagi'}</button></PublicPage>;
  if (user?.role === 'counselor' || user?.role === 'admin') return <PublicPage title="Hasil tes HIV (VCT)" description="Halaman ini untuk pengunjung dan pasien yang ingin melihat hasil tes pribadi."><Link className="button button-outline" to={homes[user.role]}>Kembali ke Akun <ArrowRight size={17}/></Link></PublicPage>;
  if (!user) return <PublicPage title="Hasil tes HIV (VCT)" description="Hasil tersedia setelah petugas klinik menerbitkannya."><VisitSteps current={2}/><div className="panel flow-card stack"><div className="feature-icon green"><FileText/></div><h2>Masuk untuk melihat hasilmu</h2><p>Pakai email dan kata sandi RuangAman yang digunakan saat membuat janji tes.</p><div className="actions"><Link className="button button-primary" to="/login" state={{ from: '/test-result' }}>Masuk untuk Lihat Hasil <ArrowRight size={17}/></Link><Link className="button button-outline" to="/booking">Lihat Jadwal Tes</Link></div></div></PublicPage>;
  return <PersonalResults key={user.id}/>;
}
function PersonalResults() {
  const data = useResource<TestResult[]>('/test-results');
  const bookings = useResource<Booking[]>('/bookings');
  const { user, refresh } = useSession();
  useEffect(() => { void refresh().catch(() => undefined); }, [refresh]);
  const hasCheckedIn = bookings.data?.some(row => row.status === 'checked_in' || row.status === 'completed');
  const hasScheduled = bookings.data?.some(row => row.status === 'scheduled');
  const awaitingBookings = !bookings.data && !bookings.error;
  return <PublicPage title="Hasil tes HIV (VCT)" description="Hasil akan muncul di sini setelah diterbitkan oleh petugas klinik."><VisitSteps current={2}/><div className="stack result-list"><Feedback error={data.error}/>
    {data.error && <button type="button" className="button button-outline" onClick={data.reload}>Coba Muat Lagi</button>}
    {!data.data && !data.error && <Loading/>}
    {data.data?.length === 0 && (awaitingBookings ? <Loading/> : <div className="panel flow-card stack"><div className="feature-icon blue"><Clock3/></div><h2>{hasCheckedIn ? 'Hasil tes belum terbit' : hasScheduled ? 'Janji tes sudah dibuat' : bookings.error ? 'Belum ada hasil tes' : 'Belum ada kunjungan tes'}</h2><p>{hasCheckedIn ? 'Petugas sudah mencatat kunjunganmu. Cek kembali halaman ini setelah klinik menerbitkan hasil.' : hasScheduled ? 'Datang ke klinik pada tanggal dan jam yang dipilih, lalu tunjukkan kode dari tiketmu.' : bookings.error ? 'Cek kembali setelah kunjunganmu atau buka halaman janji untuk melihat tiket.' : 'Jika ingin menjalani tes, pilih jadwal kunjungan terlebih dahulu.'}</p><div className="actions"><Link className="button button-primary" to="/booking">{hasCheckedIn || hasScheduled ? 'Buka Janji Saya' : 'Lihat Jadwal Tes'} <ArrowRight size={17}/></Link>{hasCheckedIn && <button type="button" className="button button-outline" onClick={() => { data.reload(); bookings.reload(); }}>Periksa Lagi</button>}</div></div>)}
    {data.data?.map(result => <article key={result.id} className="panel">
    <div className="record"><div><div className="feature-icon green"><FlaskConical/></div><h2>Ringkasan pemeriksaan</h2><p>{result.booking.booking_code} · {timestamp(result.tested_at)}</p></div><Badge value={result.result_status}/></div>
    {result.result_status === 'reactive' && <p>{result.confirmed ? 'Klinik telah mencatat konfirmasi diagnosis. Kamu dapat terhubung dengan konselor untuk membicarakan perawatanmu.' : 'Hasil skrining reaktif memerlukan pemeriksaan konfirmasi. Hubungi klinik untuk langkah selanjutnya.'}</p>}
    {result.result_status === 'inconclusive' && <p>Hubungi klinik untuk penjelasan dan penilaian apakah pemeriksaan perlu diulang.</p>}
    {result.result_status === 'non_reactive' && <p>Hasil nonreaktif perlu ditafsirkan sesuai jenis tes dan waktu sejak paparan. Hubungi klinik untuk memastikan waktu tes ulang yang tepat.</p>}
    {result.next_retest_date && <p><strong>Rencana tes ulang:</strong> {dateLabel(result.next_retest_date)}</p>}
    {result.clinical_notes && <div className="note-box"><strong>Catatan klinik</strong><p>{result.clinical_notes}</p></div>}
    {result.confirmed && user?.role === 'patient' && <Link className="inline-link" to="/patient/dashboard">Buka pendampingan <ArrowRight size={17}/></Link>}
  </article>)}</div><PrivateNote>Hasil hanya dapat dilihat dari akun yang dipakai untuk membuat janji.</PrivateNote>{user?.role === 'patient' && <Link className="inline-link" to="/patient/dashboard"><ArrowLeft size={16}/> Kembali ke halaman pasien</Link>}</PublicPage>;
}
