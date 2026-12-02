
import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, CalendarDays, ChevronRight, CircleAlert, ClipboardList, FlaskConical, Heart, House, LockKeyhole, LogOut, Menu, MessageCircle, Settings, Users, X } from 'lucide-react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';

export type Role = 'public' | 'patient' | 'counselor' | 'admin';
export type User = { id: string; alias_name: string; role: Role };
export const homes: Record<Role, string> = { public: '/booking', patient: '/patient/dashboard', counselor: '/counselor/dashboard', admin: '/admin/appointments' };
export const roles = { public: 'Pengunjung', patient: 'Pasien', counselor: 'Konselor', admin: 'Petugas klinik' };
export const labels: Record<string, string> = { scheduled: 'Terjadwal', checked_in: 'Sudah hadir', completed: 'Selesai', cancelled: 'Dibatalkan', reactive: 'Reaktif', non_reactive: 'Nonreaktif', inconclusive: 'Belum dapat disimpulkan', compliant: 'Terpantau rutin', warning: 'Perlu ditindaklanjuti', at_risk: 'Lewat jadwal ambil obat', taken: 'Tercatat', late: 'Lewat jam jadwal', missed: 'Terlewat' };
export const dateLabel = (value: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value));
export const timestamp = (value: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
export function message(error: unknown) { return error instanceof Error ? error.message : 'Terjadi kendala. Silakan coba lagi.'; }
const connectionError = 'RuangAman belum bisa dihubungi. Periksa koneksimu, lalu coba lagi.';
export async function api<T>(route: string, method = 'GET', body: unknown = {}) {
  const response = await fetch('/api' + route, { method, ...(method === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) })
    .catch(() => { throw new Error(connectionError); });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw new Error(data?.error ?? connectionError);
  return data as T;
}
export function useResource<T>(url: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path: null });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion(value => value + 1), []);
  useEffect(() => {
    if (!url) return;
    let active = true;
    api<T>(url).then(data => { if (active) setState({ path: url, data }); }).catch(error => { if (active) setState({ path: url, error: message(error) }); });
    return () => { active = false; };
  }, [url, version]);
  return { data: state.path === url ? state.data : undefined, error: state.path === url ? state.error : undefined, reload };
}
const Session = createContext<{ user: User | null; loading: boolean; error: string; setUser: (user: User | null) => void; refresh: () => Promise<User | null> } | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const setUser = useCallback((next: User | null) => {
    setCurrentUser(next);
    setError('');
  }, []);
  const refresh = useCallback(async () => {
    const result = await api<{ user: User | null }>('/session');
    setUser(result.user);
    return result.user;
  }, [setUser]);
  useEffect(() => { void refresh().catch(error => setError(message(error))).finally(() => setLoading(false)); }, [refresh]);
  return <Session.Provider value={{ user, loading, error, setUser, refresh }}>{children}</Session.Provider>;
}
export function useSession() { return useContext(Session)!; }
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function run(action: () => Promise<void>, success = '') {
    setBusy(true); setError(''); setNotice('');
    try { await action(); setNotice(success); }
    catch (error) { setError(message(error)); }
    finally { setBusy(false); }
  }
  return { busy, error, notice, run };
}
export const formAction = (event: FormEvent<HTMLFormElement>, action: (values: FormData) => void) => {
  event.preventDefault();
  action(new FormData(event.currentTarget));
};
export function Feedback({ error, notice }: { error?: string; notice?: string }) {
  return <>{error && <div className="feedback danger" role="alert"><CircleAlert size={18}/>{error}</div>}{notice && <div className="feedback success" role="status">{notice}</div>}</>;
}
export function Loading() { return <p className="muted" role="status">Sedang memuat…</p>; }
export function Empty({ children }: { children: ReactNode }) { return <div className="empty">{children}</div>; }
export function Badge({ value }: { value: string }) { return <span className={'status status-' + value}>{labels[value] ?? value}</span>; }
export function Brand() { return <Link aria-label="Beranda RuangAman" to="/" className="brand"><img src="/ruangaman.svg" width="38" height="38" alt=""/><span>Ruang<span>Aman</span></span></Link>; }
export function Header() {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return <header className="header"><div className="wrap header-inner"><Brand/><button type="button" className="icon-button nav-toggle" aria-label={open ? 'Tutup menu' : 'Buka menu'} aria-expanded={open} aria-controls="menu-utama" onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button><nav id="menu-utama" aria-label="Navigasi utama" className={'main-nav' + (open ? ' open' : '')}><NavLink to="/screening">Skrining</NavLink><NavLink to="/booking">Buat Janji</NavLink><NavLink to="/test-result">Hasil Tes</NavLink><Link to="/#edukasi" onClick={() => setOpen(false)}>Edukasi</Link></nav><Link className="button button-outline header-login" to={user ? homes[user.role] : '/login'}>{user?.role === 'public' ? 'Janji Saya' : user ? 'Akun Saya' : 'Masuk'} <ArrowRight size={16}/></Link></div></header>;
}
export function Footer() {
  return <footer className="footer"><div className="wrap footer-grid"><div><Brand/><p>Ruang aman untuk mengakses layanan HIV dan mendapatkan pendampingan dengan nama samaran.</p></div><div><h3>Layanan</h3><Link to="/screening">Skrining mandiri</Link><Link to="/booking">Tes VCT</Link><Link to="/test-result">Hasil tes</Link></div><div><h3>Informasi</h3><Link to="/#edukasi">Edukasi HIV</Link><Link to="/privasi">Privasi</Link></div></div><div className="wrap footer-end"><span>© {new Date().getFullYear()} RuangAman</span><span><Heart size={15}/> Akses kesehatan tanpa stigma</span></div></footer>;
}
export function PublicPage({ title, eyebrow, description, children }: { title: string; eyebrow?: string; description?: string; children: ReactNode }) {
  return <main id="utama" className="wrap page"><div className="page-title">{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</main>;
}
export function Require({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { user, loading, error, refresh } = useSession();
  const { pathname, search } = useLocation();
  const retry = useAction();
  if (loading) return <main className="wrap page"><Loading/></main>;
  if (error) return <PublicPage title="Halaman belum bisa dibuka"><Feedback error={retry.error || error}/><button type="button" className="button button-outline" disabled={retry.busy} onClick={() => void retry.run(async () => { await refresh(); })}>{retry.busy ? 'Menghubungkan…' : 'Coba Lagi'}</button></PublicPage>;
  if (!user) return <Navigate to="/login" state={{ from: pathname + search }} replace/>;
  if (!allow.includes(user.role)) return <Navigate to={homes[user.role]} replace/>;
  return children;
}
const patientNav = [['Minum Obat', '/patient/dashboard', House], ['Jurnal Harian', '/patient/journal', ClipboardList], ['Pesan Konselor', '/patient/chat', MessageCircle], ['Pengingat', '/patient/settings', Settings], ['Hasil Tes', '/test-result', FlaskConical]] as const;
const counselorNav = [['Daftar Pasien', '/counselor/dashboard', Users], ['Pesan', '/counselor/messages', MessageCircle]] as const;
const adminNav = [['Janji Temu', '/admin/appointments', CalendarDays], ['Hasil Laboratorium', '/admin/lab-entry', FlaskConical], ['Kelola Slot', '/admin/slots', Settings]] as const;
export function AccountLayout({ children }: { children: ReactNode }) {
  const { user, setUser } = useSession();
  const go = useNavigate();
  const action = useAction();
  if (!user) return null;
  const nav = user.role === 'patient' ? patientNav : user.role === 'counselor' ? counselorNav : adminNav;
  return <div className="account-backdrop"><div className="wrap account-layout"><aside className="sidebar">
    <div className="account-id"><span className="avatar">{user.alias_name.slice(0, 1).toUpperCase()}</span><div><strong>{user.alias_name}</strong><span>{roles[user.role]}</span></div></div>
    <nav aria-label="Navigasi akun">{nav.map(([title, to, Icon]) => <NavLink key={to} to={to}><Icon size={18}/>{title}</NavLink>)}</nav>
    <button className="sidebar-exit" type="button" disabled={action.busy} onClick={() => void action.run(async () => { await api('/logout', 'POST'); setUser(null); go('/'); })}><LogOut size={18}/> Keluar</button><Feedback error={action.error}/>
  </aside><main id="utama" className="account-main">{children}</main></div></div>;
}
export function AccountTitle({ title, description, back }: { title: string; description?: string; back?: string }) {
  return <div className="page-title">{back && <Link className="inline-link" to={back}>Daftar pasien <ChevronRight size={15}/></Link>}<h1>{title}</h1>{description && <p>{description}</p>}</div>;
}
export function PrivateNote({ children }: { children: ReactNode }) { return <div className="private-note"><LockKeyhole size={18}/><span>{children}</span></div>; }
