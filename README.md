<div align="center">

# 📚 KuliahSync

**Jadwal Perkuliahan & List Tugas Kelas secara Real-time**

[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Realtime-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)

Aplikasi web ringan, responsif (*mobile-first* & PWA), dan *real-time* untuk membantu mahasiswa memantau jadwal kuliah, deadline tugas bersama, serta pengumuman kelas dari perangkat masing-masing.

🌐 **Live Web:** [kuliah-sync.vercel.app](https://kuliah-sync.vercel.app)

</div>

---

## ✨ Fitur Utama

### 📅 Jadwal Perkuliahan Semester 5
- **Penanda Waktu Real-time (WITA):** Otomatis menyorot mata kuliah yang **Sedang Berlangsung** dan **Berikutnya**.
- **Detail Lengkap:** Kode mata kuliah (`TIF1501`–`TIF1510`), jam kuliah, ruangan, catatan lokasi lantai, serta nama dosen.
- **Kontak Dosen 1-Klik:** Nomor WhatsApp & Telegram dosen dapat langsung diklik untuk membuka chat.
- **Kontrol Akses Jadwal:** Pengeditan jadwal dikunci khusus untuk Akun Utama & Admin agar tidak berubah sembarangan.

### 📝 List Tugas Real-time
- **Sinkronisasi Cloud & Audit Trail:** Setiap tugas mencatat **Ditambahkan oleh** dan **Diperbarui oleh** sesuai akun yang login.
- **Centang Pribadi Per Perangkat:** Tanda **Selesai** disimpan lokal di perangkat masing-masing, sehingga tidak memengaruhi status tugas di HP/laptop teman sekelas.
- **Auto-Cleanup 3 Hari:** Tugas yang sudah melewati deadline lebih dari 3 hari otomatis terhapus dari database.
- **Salin ke WhatsApp:** Tombol sekali klik untuk menyalin seluruh daftar tugas aktif dalam format rapi siap tempel ke grup WA kelas.
- **Filter & Pencarian Lengkap:** Cari berdasarkan judul/pembuat, filter status (*Semua / Aktif / Selesai*), mata kuliah, dan prioritas.

### 🔐 Autentikasi, Hak Akses & Monitoring
- **Wajib Login Sebelum Masuk Dashboard:** Menggunakan Nama (otomatis *Title Case*) dan Password yang di-hash dengan **PBKDF2-SHA256** (*random salt*).
- **Akun Utama Eksklusif (`Muhammad Arifin Ikhsan`):**
  - Akses khusus ke tab **Monitoring Kelas** (daftar akun terdaftar, ubah role, reset password teman, hapus akun).
  - Melihat & membersihkan **Histori Aktivitas Kelas** secara real-time.
  - Mengatur **Pop-up Pengumuman Perkuliahan** yang muncul otomatis saat aplikasi dibuka atau di-refresh.

### 📱 Kenyamanan Pengguna
- **Dark Mode & Light Mode** dengan dukungan penuh di seluruh modal dan input.
- **Notifikasi Pop-up (*Toast*) & Pengingat Browser** untuk tugas mendesak (< 24 jam) serta pengumuman baru.
- **PWA (*Add to Home Screen*) & Bottom Navigation Bar** agar nyaman dipasang dan dipakai di HP layaknya aplikasi native.

---

## 🛠️ Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 6 |
| **Styling & Ikon** | Tailwind CSS v4, Lucide React |
| **Backend & Realtime** | Supabase (PostgreSQL + Realtime + RLS) |
| **Mode Offline/Lokal** | `localStorage` + `BroadcastChannel` API |
| **Keamanan Password** | Web Crypto API (`PBKDF2-SHA256`) |
| **Hosting** | Vercel |

---

## 🚀 Menjalankan di Lokal

1. **Clone repository & masuk ke folder proyek:**
   ```bash
   git clone https://github.com/arfnsan/kuliah-sync.git
   cd kuliah-sync
   ```

2. **Install dependensi:**
   ```bash
   npm install
   ```

3. **Jalankan mode development:**
   ```bash
   npm run dev
   ```
   > Aplikasi langsung berjalan dalam **Mode Lokal** tanpa perlu konfigurasi `.env`. Untuk menghubungkan ke Supabase secara lokal, salin `.env.example` menjadi `.env` lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.

---

## ☁️ Cara Deploy Online (Supabase + Vercel)

1. Buat proyek gratis di [Supabase](https://supabase.com), buka **SQL Editor**, lalu jalankan seluruh isi file [`supabase/schema.sql`](supabase/schema.sql).
2. Salin **Project URL** dan **Publishable / anon key** dari pengaturan API Supabase.
3. Import repository ini ke [Vercel](https://vercel.com) dengan preset **Vite** dan tambahkan Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy dan bagikan link kelas (contoh: `https://domainmu.vercel.app/?kelas=SEMESTER-5`) ke teman sekelas.

---

<div align="center">
Dibuat untuk mempermudah koordinasi perkuliahan Semester 5 🎓
</div>
