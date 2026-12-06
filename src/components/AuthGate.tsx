import { useState } from 'react';
import { Eye, EyeOff, GraduationCap, Lock, LogIn, UserPlus, Wifi, WifiOff } from 'lucide-react';
import { loginAccount, registerAccount } from '../lib/auth';
import type { AuthUser, SyncMode } from '../types';
import type { ToastType } from './ToastContainer';

interface AuthGateProps {
  classCode: string;
  syncMode: SyncMode;
  realtimeStatus: 'connected' | 'connecting' | 'local';
  onSuccess: (user: AuthUser) => void;
  onNotify: (type: ToastType, title: string, message?: string) => void;
}

function formatTitleCase(value: string): string {
  return value.replace(
    /(^|\s)([a-z\u00C0-\u024F])/g,
    (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`
  );
}

export function AuthGate({
  classCode,
  syncMode,
  realtimeStatus,
  onSuccess,
  onNotify,
}: AuthGateProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user =
        mode === 'register'
          ? await registerAccount(name, password, classCode)
          : await loginAccount(name, password, classCode);
      onNotify(
        'success',
        mode === 'register' ? 'Pendaftaran Berhasil!' : 'Login Berhasil!',
        mode === 'register'
          ? `Akun ${user.name} (${user.role === 'admin' ? 'Akun Utama' : 'Anggota'}) berhasil dibuat!`
          : `Selamat datang kembali, ${user.name}!`
      );
      onSuccess(user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan.';
      setError(msg);
      onNotify(
        'error',
        mode === 'register' ? 'Pendaftaran Gagal' : 'Login Gagal',
        msg
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-3.5 py-6 sm:px-4 sm:py-10 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-lg sm:rounded-3xl sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        {/* Header Kartu Login — Rapi di Mobile */}
        <div className="mb-5 flex items-start justify-between gap-2.5 sm:mb-6 sm:items-center">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs sm:h-11 sm:w-11 sm:rounded-2xl">
              <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                  KuliahSync
                </h1>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 sm:px-2 sm:text-[11px] dark:bg-slate-800 dark:text-slate-200">
                  {classCode}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
                Jadwal & List Tugas Semester 5
              </p>
            </div>
          </div>

          <div
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold sm:px-2.5 sm:text-[11px] ${
              realtimeStatus === 'connected'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                : realtimeStatus === 'local'
                ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300'
                : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
            }`}
            title={
              syncMode === 'supabase'
                ? 'Terhubung ke Supabase Realtime'
                : 'Mode Lokal'
            }
          >
            {realtimeStatus === 'connecting' ? (
              <WifiOff className="h-3 w-3" />
            ) : (
              <Wifi className="h-3 w-3" />
            )}
            <span>
              {realtimeStatus === 'connected'
                ? 'Cloud'
                : realtimeStatus === 'local'
                ? 'Lokal'
                : 'Sync...'}
            </span>
          </div>
        </div>

        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-3 text-[11px] leading-relaxed text-indigo-900 sm:mb-5 sm:text-xs dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <p>
            Silakan <strong>masuk atau buat akun</strong> terlebih dahulu untuk mengakses dashboard
            jadwal perkuliahan dan daftar tugas kelas. Password di-hash aman (PBKDF2-SHA256).
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-lg py-2 transition ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Masuk (Login)
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-lg py-2 transition ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Buat Akun Baru
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Nama Lengkap / Panggilan *
            </label>
            <input
              type="text"
              required
              minLength={2}
              autoComplete="username"
              autoCapitalize="words"
              value={name}
              onChange={(e) => setName(formatTitleCase(e.target.value))}
              placeholder="Contoh: Budi Santoso"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Password *
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={4}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 4 karakter"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {mode === 'login' ? (
              <LogIn className="h-4 w-4" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {loading
              ? 'Memproses...'
              : mode === 'login'
              ? 'Masuk ke Dashboard'
              : 'Daftar & Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}
