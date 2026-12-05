# KuliahSync — Jadwal Perkuliahan & List Tugas Real-time

Aplikasi web ringan untuk mencatat **Jadwal Perkuliahan** dan **List Tugas Perkuliahan** secara *real-time* yang dapat dibagikan kepada teman sekelas melalui kode kelas (`?kelas=KODE`).

## Fitur Utama
- **Jadwal Perkuliahan Mingguan**: Filter per hari, otomatis menyorot mata kuliah yang sedang berlangsung & berikutnya berdasarkan jam saat ini.
- **List Tugas & Countdown Real-time**: Hitung mundur deadline otomatis, filter status (Aktif / Selesai) & prioritas, pencarian cepat, dan nama pengubah terakhir.
- **Kode Kelas Bersama**: Bagikan link dengan parameter `?kelas=TI-3A` agar seluruh teman sekelas melihat data yang sama.
- **Dual Mode Sinkronisasi**:
  - **Mode Lokal** (langsung jalan tanpa setup): Tersimpan di `localStorage` dan sinkron antar-tab via `BroadcastChannel`.
  - **Mode Cloud Real-time (Supabase)**: Sinkron langsung antar-perangkat teman sekelas secara real-time.

## Menjalankan di Lokal
```bash
npm install
npm run dev
```

## Cara Deploy Gratis agar Bisa Diakses Teman Sekelas
1. Buat proyek gratis di [Supabase](https://supabase.com), lalu buka **SQL Editor** dan jalankan isi file `supabase/schema.sql`.
2. Salin **Project URL** dan **anon public key** dari *Project Settings -> API*.
3. Deploy repositori ini ke **Vercel** atau **Netlify** (framework preset: **Vite**), lalu tambahkan Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Setelah ter-deploy, bagikan link aplikasinya (misalnya `https://namaprojek.vercel.app/?kelas=TI-3A`) ke grup kelasmu!
