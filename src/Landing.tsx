
import { Activity, ArrowRight, CalendarDays, ClipboardCheck, Clock3, FileText, HeartHandshake, LockKeyhole, ShieldCheck, UserRoundCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicPage } from './common.js';

const services = [
  { Icon: ClipboardCheck, title: 'Belum tahu harus mulai dari mana?', text: 'Jawab hingga enam pertanyaan singkat tentang kemungkinan paparan HIV. Kamu bisa mulai tanpa akun.', action: 'Mulai skrining', to: '/screening', tone: 'green' },
  { Icon: CalendarDays, title: 'Ingin membuat janji tes?', text: 'Lihat jadwal konseling dan tes HIV (VCT), lalu masuk untuk memesan dengan nama samaran.', action: 'Lihat jadwal tes', to: '/booking', tone: 'blue' },
  { Icon: FileText, title: 'Sudah menjalani tes?', text: 'Masuk dengan akun yang dipakai saat membuat janji untuk melihat hasil setelah petugas menerbitkannya.', action: 'Lihat hasil tes', to: '/test-result', tone: 'sand' },
];
export function Landing() {
  return <main id="utama"><section className="hero"><div className="wrap hero-grid">
    <div className="hero-copy"><div className="hero-badge"><ShieldCheck size={16}/> Layanan HIV yang menjaga privasimu</div>
      <h1>Ruang aman untuk<br className="desktop-break"/> <em>kesehatanmu.</em></h1>
      <p>Skrining HIV, tes dengan nama samaran, dan pendampingan terapi dalam satu tempat. Setiap langkah dijalani dengan tenang, tanpa stigma.</p>
      <div className="actions"><Link className="button button-primary" to="/screening">Mulai Skrining <ArrowRight size={18}/></Link><Link className="button button-outline" to="/booking"><CalendarDays size={17}/> Lihat Jadwal Tes</Link></div>
      <div className="hero-note"><LockKeyhole size={15}/> Skrining tanpa akun. Kamu juga bisa langsung membuat janji tes.</div>
    </div>
    <div className="hero-visual"><img src="/konsultasi.png" width="1448" height="1086" alt="Seorang dokter sedang mendengarkan pasien di ruang konsultasi yang terang" fetchPriority="high"/><div className="photo-note"><span><ShieldCheck size={23}/></span><div><strong>Privasimu diutamakan</strong><small>Gunakan nama samaran saat membuat janji</small></div></div></div>
  </div></section>
  <section className="trust"><div className="wrap trust-grid"><div><ShieldCheck/><span><strong>Nama samaran</strong><small>Tanpa nama asli atau NIK</small></span></div><div><LockKeyhole/><span><strong>Akses terbatas</strong><small>Hasil tes tersedia di akunmu</small></span></div><div><UserRoundCheck/><span><strong>Pendampingan pribadi</strong><small>Terhubung dengan konselor</small></span></div></div></section>
  <section className="wrap services"><div className="section-title"><h2>Apa yang ingin kamu lakukan?</h2></div><div className="service-grid">{services.map(({ Icon, title, text, action, to, tone }) => <article className="service-card" key={title}><div className={'feature-icon ' + tone}><Icon size={25}/></div><h3>{title}</h3><p>{text}</p><Link className="inline-link" to={to}>{action} <ArrowRight size={17}/></Link></article>)}</div>
    <div className="service-secondary"><HeartHandshake size={23}/><div><h3>Sudah punya akun pasien?</h3><p>Catat minum obat, isi jurnal, atau kirim pesan ke konselor.</p></div><Link className="inline-link" to="/patient/dashboard">Buka pendampingan <ArrowRight size={17}/></Link></div>
  </section>
  <section id="edukasi" className="education"><div className="wrap education-grid"><div className="section-title"><div className="eyebrow">KENALI HIV</div><h2>Informasi untuk keputusanmu</h2><p>Pahami pilihan pencegahan dan perawatan HIV agar kamu bisa membicarakannya dengan tenaga kesehatan.</p></div><div className="education-list">
    <details open><summary><Activity size={19}/> Apa arti U=U?</summary><p>Orang yang hidup dengan HIV dan mempertahankan jumlah virus yang tidak terdeteksi dengan terapi sesuai resep tidak menularkan HIV melalui hubungan seksual. <a href="https://www.who.int/publications/i/item/9789240055179">Panduan WHO</a></p></details>
    <details><summary><ShieldCheck size={19}/> Apa itu PrEP?</summary><p>PrEP adalah obat pencegahan HIV yang digunakan sebelum kemungkinan paparan. Tenaga kesehatan dapat membantu menilai apakah PrEP sesuai untukmu. <a href="https://www.who.int/teams/global-hiv-hepatitis-and-stis-programmes/hiv/prevention/pre-exposure-prophylaxis">Informasi WHO</a></p></details>
    <details><summary><Clock3 size={19}/> Kapan perlu berkonsultasi tentang PEP?</summary><p>Jika ada kemungkinan paparan HIV dalam 72 jam terakhir, hubungi fasilitas kesehatan secepat mungkin untuk penilaian PEP. <a href="https://www.who.int/publications/i/item/9789240095137">Panduan WHO</a></p></details>
  </div></div></section>
  </main>;
}
export function Privacy() {
  return <PublicPage title="Privasi di RuangAman" description="Ketahui informasi yang dikumpulkan dan siapa yang dapat mengaksesnya."><div className="panel prose-panel"><h2>Akun dengan nama samaran</h2><p>Pembuatan akun meminta nama samaran, email, dan kata sandi. Petugas yang mengelola janji melihat nama samaran dan rincian janji. Petugas laboratorium mengakses hasil yang mereka catat.</p><h2>Skrining mandiri</h2><p>Kamu bisa mengikuti skrining tanpa akun. Jika kamu memilih menyimpan jawaban untuk evaluasi layanan, jawaban disimpan tanpa dikaitkan dengan akunmu.</p><h2>Pendampingan pribadi</h2><p>Jurnal dan data terapi dapat diakses olehmu dan konselor yang ditugaskan. Pesan hanya muncul di percakapanmu dengan konselor tersebut. Gunakan tombol Keluar saat memakai perangkat bersama.</p></div></PublicPage>;
}
