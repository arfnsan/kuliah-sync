import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  KeyRound,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { deleteAccount, isPrimaryAdmin, listAccounts, updateAccountRole } from '../lib/auth';
import { formatDateTimeId } from '../lib/time';
import type { ActivityLog, AuthUser, Task, UserRole } from '../types';
import type { ToastType } from './ToastContainer';

interface MonitoringSectionProps {
  currentUser: AuthUser;
  tasks: Task[];
  activityLogs: ActivityLog[];
  onLogAction: (
    actorName: string,
    action: string,
    targetType: ActivityLog['target_type'],
    detail: string
  ) => Promise<void>;
  onClearLogs: () => Promise<void>;
  onNotify: (type: ToastType, title: string, message?: string) => void;
  onResetPassword: (account: AuthUser) => void;
  onRequestConfirm: (opts: {
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => Promise<void>;
  }) => void;
}

export function MonitoringSection({
  currentUser,
  tasks,
  activityLogs,
  onLogAction,
  onClearLogs,
  onNotify,
  onResetPassword,
  onRequestConfirm,
}: MonitoringSectionProps) {
  const [accounts, setAccounts] = useState<AuthUser[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [logSearch, setLogSearch] = useState('');
  const [logFilter, setLogFilter] = useState<'all' | ActivityLog['target_type']>('all');

  const fetchAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const list = await listAccounts();
      setAccounts(list);
    } catch (err) {
      onNotify(
        'error',
        'Gagal Memuat Akun',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setLoadingAccounts(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void fetchAccounts();
  }, [fetchAccounts]);

  async function handleToggleRole(account: AuthUser) {
    const nextRole: UserRole = account.role === 'admin' ? 'member' : 'admin';
    try {
      await updateAccountRole(account.id, nextRole);
      setAccounts((prev) =>
        prev.map((a) => (a.id === account.id ? { ...a, role: nextRole } : a))
      );
      await onLogAction(
        currentUser.name,
        'Ubah Role Akun',
        'user',
        `${account.name} diubah menjadi ${nextRole === 'admin' ? 'Admin' : 'Anggota'}`
      );
      onNotify(
        'success',
        'Role Diperbarui',
        `${account.name} sekarang menjadi ${nextRole === 'admin' ? 'Admin' : 'Anggota'}.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Gagal Mengubah Role',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  function handleDeleteUser(account: AuthUser) {
    onRequestConfirm({
      title: 'Hapus Akun Teman?',
      message: `Akun "${account.name}" akan dihapus permanen dan tidak bisa login lagi dengan akun ini.`,
      confirmLabel: 'Hapus Akun',
      onConfirm: async () => {
        try {
          await deleteAccount(account.id);
          setAccounts((prev) => prev.filter((a) => a.id !== account.id));
          await onLogAction(
            currentUser.name,
            'Hapus Akun',
            'user',
            `Menghapus akun ${account.name}`
          );
          onNotify('success', 'Akun Dihapus', `Akun ${account.name} berhasil dihapus.`);
        } catch (err) {
          onNotify(
            'error',
            'Gagal Menghapus Akun',
            err instanceof Error ? err.message : 'Terjadi kesalahan.'
          );
        }
      },
    });
  }

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return activityLogs.filter((log) => {
      if (logFilter !== 'all' && log.target_type !== logFilter) return false;
      if (q) {
        const hay = `${log.actor_name} ${log.action} ${log.detail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activityLogs, logSearch, logFilter]);

  return (
    <section className="space-y-6">
      {/* Header Panel Admin */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/30">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Panel Monitoring Akun Utama
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Pantau seluruh akun teman sekelas yang terdaftar dan riwayat aktivitas mereka secara real-time.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchAccounts()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingAccounts ? 'animate-spin' : ''}`} />
          Segarkan Data
        </button>
      </div>

      {/* Daftar Akun */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Users className="h-4 w-4 text-indigo-600" />
            Akun Terdaftar ({accounts.length})
          </h3>
        </div>

        {loadingAccounts ? (
          <p className="py-6 text-center text-xs text-slate-400">Memuat daftar akun...</p>
        ) : accounts.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">Belum ada akun terdaftar.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((acc) => {
              const isSelf = acc.id === currentUser.id;
              const isMain = isPrimaryAdmin(acc);
              const taskCount = tasks.filter(
                (t) => t.created_by.toLowerCase() === acc.name.toLowerCase()
              ).length;

              return (
                <div
                  key={acc.id}
                  className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                        isMain
                          ? 'bg-indigo-600 text-white'
                          : acc.role === 'admin'
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {acc.role === 'admin' ? (
                        <Shield className="h-4 w-4" />
                      ) : (
                        <User className="h-4 w-4" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="break-words text-xs font-bold text-slate-900 dark:text-slate-100">
                          {acc.name}
                        </p>
                        {isSelf && (
                          <span className="shrink-0 rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                            Kamu
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            isMain
                              ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                              : acc.role === 'admin'
                              ? 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                              : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {isMain ? 'Akun Utama' : acc.role === 'admin' ? 'Admin' : 'Anggota'}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          • {taskCount} tugas aktif
                        </span>
                      </div>

                      <p className="mt-1.5 text-[10px] text-slate-400">
                        Bergabung: {formatDateTimeId(acc.created_at)}
                      </p>
                    </div>
                  </div>

                  {!isSelf && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-700/70">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onResetPassword(acc)}
                          title="Reset password akun ini"
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <KeyRound className="h-3 w-3" />
                          <span>Reset PW</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleRole(acc)}
                          title={acc.role === 'admin' ? 'Jadikan Anggota' : 'Jadikan Admin'}
                          className="shrink-0 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {acc.role === 'admin' ? 'Turunkan' : 'Jadikan Admin'}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteUser(acc)}
                        title="Hapus akun"
                        className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Histori Aktivitas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Activity className="h-4 w-4 text-indigo-600" />
            Histori Aktivitas Kelas ({filteredLogs.length})
          </h3>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative w-full sm:w-auto">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Cari nama / aktivitas..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white sm:w-48 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
              />
            </div>

            <select
              value={logFilter}
              onChange={(e) =>
                setLogFilter(e.target.value as 'all' | ActivityLog['target_type'])
              }
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">Semua Aktivitas</option>
              <option value="task">Tugas</option>
              <option value="course">Jadwal</option>
              <option value="auth">Login / Daftar</option>
              <option value="user">Manajemen Akun</option>
            </select>

            <button
              type="button"
              disabled={activityLogs.length === 0}
              onClick={() =>
                onRequestConfirm({
                  title: 'Hapus Semua Histori?',
                  message: `Seluruh ${activityLogs.length} catatan histori aktivitas kelas akan dihapus permanen.`,
                  confirmLabel: 'Ya, Hapus Semua',
                  onConfirm: async () => {
                    try {
                      await onClearLogs();
                      onNotify(
                        'success',
                        'Histori Dibersihkan',
                        'Semua catatan histori aktivitas kelas berhasil dihapus.'
                      );
                    } catch (err) {
                      onNotify(
                        'error',
                        'Gagal Menghapus Histori',
                        err instanceof Error ? err.message : 'Terjadi kesalahan.'
                      );
                    }
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-950"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus Semua
            </button>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400 dark:border-slate-800">
            Belum ada catatan aktivitas yang sesuai filter.
          </div>
        ) : (
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {filteredLogs.map((log) => {
              const badgeColor =
                log.target_type === 'task'
                  ? 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                  : log.target_type === 'course'
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                  : log.target_type === 'user'
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300';

              return (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${badgeColor}`}>
                      {log.action}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {log.actor_name}
                    </span>
                    <span className="break-words [overflow-wrap:anywhere] text-slate-600 dark:text-slate-300">
                      {log.detail}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {formatDateTimeId(log.created_at)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
