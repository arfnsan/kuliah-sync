import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { toDateTimeLocalValue } from '../lib/time';
import type { Course, Task, TaskPriority } from '../types';

interface TaskModalProps {
  open: boolean;
  initial?: Task | null;
  courses: Course[];
  currentUserName: string;
  requiresApproval?: boolean;
  onClose: () => void;
  onSave: (
    data: Omit<Task, 'id' | 'class_code' | 'created_at'>
  ) => Promise<void>;
}

const CUSTOM_COURSE_OPTION = '__custom__';

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-indigo-900/40';

export function TaskModal({
  open,
  initial,
  courses,
  currentUserName,
  requiresApproval = false,
  onClose,
  onSave,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [courseName, setCourseName] = useState('');
  const [isCustomCourse, setIsCustomCourse] = useState(false);
  const [deadline, setDeadline] = useState(toDateTimeLocalValue());
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const uniqueCourseNames = Array.from(new Set(courses.map((c) => c.name)));

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setTitle(initial.title);
      const existsInList = courses.some((c) => c.name === initial.course_name);
      setIsCustomCourse(Boolean(initial.course_name && !existsInList));
      setCourseName(initial.course_name);
      setDeadline(toDateTimeLocalValue(initial.deadline));
      setPriority(initial.priority);
      setNotes(initial.notes);
    } else {
      setTitle('');
      setIsCustomCourse(false);
      setCourseName('');
      setDeadline(toDateTimeLocalValue());
      setPriority('medium');
      setNotes('');
    }
  }, [open, initial, courses]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        course_name: courseName.trim(),
        deadline: new Date(deadline).toISOString(),
        priority,
        notes: notes.trim(),
        created_by: initial ? initial.created_by : currentUserName,
        updated_by: currentUserName,
        is_approved: initial ? initial.is_approved ?? true : !requiresApproval,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {initial ? 'Edit Tugas Kuliah' : requiresApproval ? 'Ajukan Tugas Baru' : 'Tambah Tugas Baru'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Judul Tugas *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Makalah IoT / Tugas Praktikum"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Mata Kuliah
              </label>
              <select
                value={isCustomCourse ? CUSTOM_COURSE_OPTION : courseName}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === CUSTOM_COURSE_OPTION) {
                    setIsCustomCourse(true);
                    setCourseName('');
                  } else {
                    setIsCustomCourse(false);
                    setCourseName(val);
                  }
                }}
                className={inputCls}
              >
                <option value="">-- Pilih Mata Kuliah --</option>
                {uniqueCourseNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                <option value={CUSTOM_COURSE_OPTION}>Lainnya (ketik manual)...</option>
              </select>

              {isCustomCourse && (
                <input
                  type="text"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="Ketik nama mata kuliah..."
                  className={`${inputCls} mt-2`}
                />
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Deadline *
              </label>
              <input
                type="datetime-local"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={`${inputCls} dark:[color-scheme:dark]`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Prioritas
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className={inputCls}
              >
                <option value="high">Tinggi</option>
                <option value="medium">Sedang</option>
                <option value="low">Rendah</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Akun Pencatat
              </label>
              <input
                type="text"
                readOnly
                value={currentUserName}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-600 outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Catatan / Link Pengumpulan
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detail tugas, format file, atau link LMS/Classroom..."
              className={inputCls}
            />
          </div>

          {requiresApproval && !initial && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300">
              Pengajuan tugasmu perlu disetujui oleh <strong>Admin / Akun Utama</strong> terlebih
              dahulu sebelum tampil di daftar tugas kelas.
            </div>
          )}

          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Catatan: Tugas akan otomatis terhapus dari database 3 hari setelah melewati deadline.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving
                ? 'Menyimpan...'
                : initial
                ? 'Simpan Perubahan'
                : requiresApproval
                ? 'Ajukan ke Admin'
                : 'Tambah Tugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
