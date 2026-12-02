
export const questions = [
  { title: 'Apakah kemungkinan paparan terjadi dalam 72 jam terakhir?', help: 'Paparan dapat terjadi, misalnya, melalui hubungan seksual tanpa pelindung atau pemakaian jarum bersama.', options: ['Ya, dalam 72 jam terakhir', 'Tidak, sudah lebih dari 72 jam', 'Tidak ada paparan yang saya ketahui', 'Saya belum yakin'], scores: [0, 1, 0, 1] },
  { title: 'Apakah ada hubungan seksual tanpa kondom atau kondom yang rusak?', help: 'Pilih jawaban yang paling sesuai dengan pengalamanmu.', options: ['Ya', 'Tidak', 'Saya belum yakin'], scores: [2, 0, 1] },
  { title: 'Apakah kamu pernah memakai jarum suntik bersama orang lain?', help: 'Ini mencakup penggunaan jarum atau alat suntik yang sama.', options: ['Ya', 'Tidak', 'Saya belum yakin'], scores: [2, 0, 1] },
  { title: 'Apakah ada kemungkinan darah orang lain mengenai luka terbuka?', help: 'Termasuk kejadian seperti tertusuk jarum bekas.', options: ['Ya', 'Tidak', 'Saya belum yakin'], scores: [2, 0, 1] },
  { title: 'Apakah kamu mengetahui status HIV pasangan saat kemungkinan paparan?', help: 'Jika tidak berlaku untukmu, pilih pilihan ketiga.', options: ['Statusnya belum saya ketahui', 'Saya mengetahui statusnya', 'Tidak berlaku'], scores: [1, 0, 0] },
  { title: 'Apakah kamu sudah menjalani tes HIV sejak kemungkinan paparan?', help: 'Jika belum pernah mengalami paparan yang diketahui, pilih pilihan ketiga.', options: ['Belum', 'Sudah', 'Tidak berlaku'], scores: [1, 0, 0] },
] as const;
