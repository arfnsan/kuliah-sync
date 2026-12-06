import { useEffect, useState } from 'react';
import { Check, Edit3, Megaphone, Sparkles, X } from 'lucide-react';
import { formatDateTimeId } from '../lib/time';
import type { Announcement } from '../types';

interface AnnouncementModalProps {
  open: boolean;
  initialMode: 'view' | 'edit';
  announcement: Announcement | null;
  canEdit: boolean;
  onClose: () => void;
  onSave: (input: {
    title: string;
    content: string;
    is_active: boolean;
  }) => Promise<void>;
}

export function AnnouncementModal({
  open,
  initialMode,
  announcement,
  canEdit,
  onClose,
  onSave,
}: AnnouncementModalProps) {
  const [mode, setMode] = useState<'view' | 'edit'>(initialMode);
  const [title, setTitle] = useState('Info Perkuliahan');
  const [content, setContent] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(canEdit ? initialMode : 'view');
    setTitle(announcement?.title || 'Info Perkuliahan');
    setContent(announcement?.content || '');
    setIsActive(announcement?.is_active ?? true);
  }, [open, initialMode, announcement, canEdit]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        title: title.trim() || 'Info Perkuliahan',
        content: content.trim(),
        is_active: isActive,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header Gradasi */}
        <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 px-5 py-5 text-white sm:px-6">
          <div className="absolute -top-8 -right-8 h-28 w-28 rounded-full bg-white/10 blur-xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-xs">
                <Megaphone className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                  <Sparkles className="h-3 w-3" />
                  Pengumuman Kelas
                </div>
                <h3 className="mt-1 break-words text-base font-bold sm:text-lg">
                  {mode === 'edit'
                    ? 'Atur Pesan Perkuliahan'
                    : announcement?.title || 'Info Perkuliahan'}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pengumuman"
              className="rounded-xl bg-white/10 p-1.5 text-white/90 transition hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Konten */}
        {mode === 'view' ? (
          <div className="space-y-4 p-5 sm:p-6">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-line break-words [overflow-wrap:anywhere] dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-100">
              {announcement?.content || 'Belum ada pesan perkuliahan saat ini.'}
            </div>

            {announcement?.updated_by && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  Ditulis oleh <strong className="text-slate-700 dark:text-slate-200">{announcement.updated_by}</strong>
                </span>
                <span>{formatDateTimeId(announcement.updated_at)}</span>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Pesan
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                <Check className="h-4 w-4" />
                Mengerti
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Judul Pengumuman
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Info Perkuliahan Minggu Ini"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Isi Pesan Perkuliahan
              </label>
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Tulis info penting perkuliahan (misal: kelas IoT hari Senin pindah ke Zoom, atau jadwal UTS/tugas)..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/60">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Tampilkan Otomatis Pop-up
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Muncul setiap kali pengguna membuka atau me-refresh aplikasi
                </p>
              </div>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-600"
              />
            </label>

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Pengumuman'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
