# sistem-kost
Website untuk pengelolaan dan pembayaran sewa kamar kost. Aplikasi web sistem informasi manajemen kost bagi pemilik (Admin) dan penghuni berbasis Next.js yang terintegrasi dengan Supabase sebagai database, autentikasi, dan penyimpanan bukti transfer secara real-time.

## Tautan Web App
https://sistem-kost-wpev.vercel.app/

## Tech Stack
1. Next.js (App Router, TypeScript, React)
2. Supabase (PostgreSQL Database, Authentication, & Storage)
3. Tailwind CSS (Frontend UI)
4. Vercel (Hosting & Deployment)

## Screenshot
<img width="956" height="539" alt="image" src="https://github.com/user-attachments/assets/6df8adff-7e2e-426d-90ec-0929aae6eb63" />
<img width="953" height="418" alt="image" src="https://github.com/user-attachments/assets/83563696-4ab9-411b-997f-af9532028cfc" />



## Cara Menggunakan Aplikasi

### Sebagai Penghuni Kost
1. **Login / Daftar Akun:** Buka tautan Web App, masuk menggunakan email dan password akun penghuni, atau pilih tab **Daftar Penghuni Baru** untuk membuat akun.
2. **Cek Informasi Kamar:** Pada halaman dashboard penghuni, lihat daftar ketersediaan kamar beserta tarif sewa per bulan.
3. **Isi Form Pembayaran:** Pilih kamar yang disewa, tentukan bulan tagihan, dan masukkan nominal pembayaran sesuai tarif kamar.
4. **Unggah Bukti Transfer:** Pilih file gambar/foto struk bukti transfer dari perangkat.
5. **Kirim Pembayaran:** Klik tombol **Kirim Bukti Pembayaran**. Data transaksi akan otomatis tersimpan ke database Supabase dengan status awal *Pending* menunggu verifikasi pemilik kost.

### Sebagai Pemilik Kost (Admin)
1. **Login Admin:** Masuk pada halaman utama menggunakan akun yang memiliki hak akses (*role*) Admin.
2. **Pantau Ringkasan Dashboard:** Lihat kartu ringkasan total pemasukan dan jumlah kamar terisi maupun kosong yang diperbarui secara otomatis.
3. **Verifikasi Pembayaran Masuk:** Pada bagian daftar pembayaran, periksa transaksi dari penghuni dan klik tombol lihat bukti transfer untuk mengecek keaslian pembayaran.
4. **Setujui / Tolak Transaksi:** Klik tombol **Setujui (Approve)** jika pembayaran valid—status transaksi akan berubah menjadi lunas, status kamar otomatis ter-update menjadi *Terisi*, dan total pemasukan bertambah.

## Portofolio Lengkap
Lihat detail project ini, termasuk Jurnal keputusan dan hasil penilaian industri di [Edusoft Portofolio](https://buktikarya.id/contributors/jihan-adzroo-nabilla)
