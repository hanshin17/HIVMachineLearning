
import { createRoot } from 'react-dom/client';
import { useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AccountLayout, Footer, Header, PublicPage, Require, SessionProvider, type Role } from './common.js';
import { Landing, Privacy } from './Landing.js';
import { Auth, BookingPage, Screening, TestResults } from './PublicFlows.js';
import { CounselorDashboard, CounselorDetail, CounselorMessages, PatientChat, PatientDashboard, PatientJournal, PatientSettings } from './Care.js';
import { AdminAppointments, AdminLab, AdminSlots } from './Admin.js';
import './styles.css';

function Layout() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    else window.scrollTo(0, 0);
    const names: Record<string, string> = { '/screening': 'Skrining mandiri', '/booking': 'Janji tes VCT', '/test-result': 'Hasil tes', '/login': 'Masuk', '/register': 'Daftar', '/privasi': 'Privasi' };
    document.title = names[pathname] ? names[pathname] + ' — RuangAman' : pathname === '/' ? 'RuangAman — Ruang aman untuk kesehatanmu' : 'RuangAman';
  }, [pathname, hash]);
  return <><a className="skip-link" href="#utama">Lewati ke isi utama</a><Header/><Outlet/><Footer/></>;
}
function Workspace({ role }: { role: Role }) {
  return <Require allow={[role]}><AccountLayout><Outlet/></AccountLayout></Require>;
}
function App() {
  return <BrowserRouter><SessionProvider><Routes><Route element={<Layout/>}>
    <Route index element={<Landing/>}/>
    <Route path="screening" element={<Screening/>}/>
    <Route path="booking" element={<BookingPage/>}/>
    <Route path="test-result" element={<TestResults/>}/>
    <Route path="login" element={<Auth key="login"/>}/>
    <Route path="register" element={<Auth key="register" register/>}/>
    <Route path="privasi" element={<Privacy/>}/>
    <Route path="patient" element={<Workspace role="patient"/>}>
      <Route index element={<Navigate to="dashboard" replace/>}/>
      <Route path="dashboard" element={<PatientDashboard/>}/>
      <Route path="journal" element={<PatientJournal/>}/>
      <Route path="chat" element={<PatientChat/>}/>
      <Route path="settings" element={<PatientSettings/>}/>
    </Route>
    <Route path="counselor" element={<Workspace role="counselor"/>}>
      <Route index element={<Navigate to="dashboard" replace/>}/>
      <Route path="dashboard" element={<CounselorDashboard/>}/>
      <Route path="patients/:medical_code" element={<CounselorDetail/>}/>
      <Route path="messages" element={<CounselorMessages/>}/>
    </Route>
    <Route path="admin" element={<Workspace role="admin"/>}>
      <Route index element={<Navigate to="appointments" replace/>}/>
      <Route path="appointments" element={<AdminAppointments/>}/>
      <Route path="lab-entry" element={<AdminLab/>}/>
      <Route path="slots" element={<AdminSlots/>}/>
    </Route>
    <Route path="*" element={<PublicPage title="Halaman tidak ditemukan" description="Periksa alamat halaman atau kembali ke beranda."><Link className="button button-primary" to="/">Ke Beranda</Link></PublicPage>}/>
  </Route></Routes></SessionProvider></BrowserRouter>;
}
createRoot(document.getElementById('root')!).render(<App/>);
