import { useEffect, useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { changeOwnPassword, resetUserPasswordByAdmin } from '../lib/auth';
import type { AuthUser } from '../types';
import type { ToastType } from './ToastContainer';

interface PasswordModalProps {
  open: boolean;
  mode: 'self' | 'admin_reset';
  targetUser: AuthUser | null;
  onClose: () => void;
  onSuccess?: (targetName: string) => Promise<void> | void;
  onNotify: (type: ToastType, title: string, message?: string) => void;
}

export function PasswordModal({
  open,
  mode,
  targetUser,
  onClose,
  onSuccess,
  onNotify,
}: PasswordModalProps) {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
  }, [open, targetUser, mode]);

  if (!open || !targetUser) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!targetUser) return;

    if (newPassword.length < 4) {
      onNotify('error', 'Password Terlalu Pendek', 'Password baru minimal 4 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify('error', 'Password Tidak Cocok', 'Konfirmasi password baru harus sama.');
      return;
    }

    setSaving(true);
    try {
      if (mode === 'self') {
        await changeOwnPassword(targetUser.id, oldPassword, newPassword);
        onNotify('success', 'Password Diubah', 'Password akunmu berhasil diperbarui.');
      } else {
        await resetUserPasswordByAdmin(targetUser.id, newPassword);
        onNotify(
          'success',
          'Password Direset',
          `Password untuk ${targetUser.name} berhasil diatur ulang.`
        );
      }
      await onSuccess?.(targetUser.name);
      onClose();
    } catch (err) {
      onNotify(
        'error',
        mode === 'self' ? 'Gagal Mengubah Password' : 'Gagal Reset Password',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <KeyRound className="h-4 w-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {mode === 'self'
                ? 'Ganti Password Akun'
                : `Reset Password: ${targetUser.name}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'self' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Password Lama *
              </label>
              <input
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Masukkan password saat ini"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Password Baru *
            </label>
            <input
              type="password"
              required
              minLength={4}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 4 karakter"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Ulangi Password Baru *
            </label>
            <input
              type="password"
              required
              minLength={4}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ketik ulang password baru"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
