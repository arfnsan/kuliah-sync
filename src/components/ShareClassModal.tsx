import { useEffect, useState } from 'react';
import { Check, Copy, Globe, HardDrive, X } from 'lucide-react';
import type { SyncMode } from '../types';

interface ShareClassModalProps {
  open: boolean;
  classCode: string;
  syncMode: SyncMode;
  onChangeClassCode: (nextCode: string) => void;
  onClose: () => void;
}

export function ShareClassModal({
  open,
  classCode,
  syncMode,
  onChangeClassCode,
  onClose,
}: ShareClassModalProps) {
  const [draftCode, setDraftCode] = useState(classCode);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) setDraftCode(classCode);
  }, [open, classCode]);

  if (!open) return null;

  const shareUrl = `${window.location.origin}${window.location.pathname}?kelas=${encodeURIComponent(
    draftCode.trim().toUpperCase() || 'SEMESTER-5'
  )}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika browser membatasi clipboard
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onChangeClassCode(draftCode.trim().toUpperCase() || 'SEMESTER-5');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Pengaturan Kelas & Bagikan Link
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className={`mb-4 flex items-start gap-3 rounded-xl border p-3 text-xs ${
            syncMode === 'supabase'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300'
          }`}
        >
          {syncMode === 'supabase' ? (
            <Globe className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <HardDrive className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <div>
            <p className="font-semibold">
              {syncMode === 'supabase'
                ? 'Mode Cloud Real-time Aktif'
                : 'Mode Lokal (Browser Saat Ini)'}
            </p>
            <p className="mt-0.5 leading-relaxed opacity-90">
              {syncMode === 'supabase'
                ? 'Jadwal & tugas tersinkron ke semua perangkat kelas. Centang selesai tugas tetap tersimpan pribadi di masing-masing perangkat.'
                : 'Data tersimpan di browser ini dan sinkron antar-tab. Untuk sinkron antar perangkat teman sekelas, hubungkan Supabase di file .env.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Kode Kelas (Room Bersama)
            </label>
            <input
              type="text"
              value={draftCode}
              onChange={(e) => setDraftCode(e.target.value.toUpperCase())}
              placeholder="Contoh: SEMESTER-5"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold uppercase tracking-wide text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Teman sekelas yang memakai kode kelas sama akan melihat jadwal & tugas yang sama.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Link Akses Kelas
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Tersalin' : 'Salin'}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Terapkan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
