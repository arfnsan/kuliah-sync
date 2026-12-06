import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Edit2,
  Hourglass,
  Info,
  ListTodo,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PRIORITY_CONFIG } from '../lib/constants';
import { formatDateTimeId, formatDeadlineCountdown } from '../lib/time';
import type { Course, Task, TaskPriority } from '../types';
import type { ToastType } from './ToastContainer';

interface TaskSectionProps {
  tasks: Task[];
  courses: Course[];
  completedIds: Set<string>;
  now: Date;
  canManage: boolean;
  currentUserName: string;
  onAdd: () => void;
  onEdit: (task: Task) => void;
  onToggleLocalDone: (taskId: string) => void;
  onDelete: (task: Task) => void;
  onApprove: (task: Task) => Promise<void>;
  onReject: (task: Task) => Promise<void>;
  onNotify: (type: ToastType, title: string, message?: string) => void;
}

export function TaskSection({
  tasks,
  courses,
  completedIds,
  now,
  canManage,
  currentUserName,
  onAdd,
  onEdit,
  onToggleLocalDone,
  onDelete,
  onApprove,
  onReject,
  onNotify,
}: TaskSectionProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'done'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');

  const approvedTasks = useMemo(
    () => tasks.filter((t) => t.is_approved !== false),
    [tasks]
  );

  const pendingTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.is_approved === false)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [tasks]
  );

  const myPendingTasks = useMemo(
    () =>
      pendingTasks.filter(
        (t) => t.created_by.toLowerCase() === currentUserName.toLowerCase()
      ),
    [pendingTasks, currentUserName]
  );

  const courseOptions = useMemo(() => {
    const names = new Set<string>();
    courses.forEach((c) => names.add(c.name));
    approvedTasks.forEach((t) => {
      if (t.course_name) names.add(t.course_name);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [courses, approvedTasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...approvedTasks]
      .filter((t) => {
        const isDone = completedIds.has(t.id);
        if (statusFilter === 'active' && isDone) return false;
        if (statusFilter === 'done' && !isDone) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (courseFilter !== 'all' && t.course_name !== courseFilter) return false;
        if (q) {
          const hay = `${t.title} ${t.course_name} ${t.notes} ${t.created_by}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aDone = completedIds.has(a.id);
        const bDone = completedIds.has(b.id);
        if (aDone && !bDone) return 1;
        if (!aDone && bDone) return -1;
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      });
  }, [approvedTasks, completedIds, search, statusFilter, priorityFilter, courseFilter]);

  async function handleCopyToWhatsApp() {
    const activeList = [...approvedTasks]
      .filter((t) => new Date(t.deadline).getTime() >= now.getTime())
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());

    if (activeList.length === 0) {
      onNotify('info', 'Tidak Ada Tugas Aktif', 'Belum ada tugas mendatang untuk dibagikan.');
      return;
    }

    const lines = activeList.map((t, idx) => {
      const courseTag = t.course_name ? ` (${t.course_name})` : '';
      const dl = formatDateTimeId(t.deadline);
      const noteLine = t.notes ? `\n   Catatan: ${t.notes}` : '';
      return `${idx + 1}. *${t.title}*${courseTag}\n   Deadline: ${dl}${noteLine}`;
    });

    const text = `📚 *LIST TUGAS PERKULIAHAN*\n\n${lines.join('\n\n')}\n\n_Diperbarui via KuliahSync_`;
    try {
      await navigator.clipboard.writeText(text);
      onNotify(
        'success',
        'Disalin ke Clipboard!',
        `${activeList.length} tugas aktif siap ditempel ke grup WhatsApp.`
      );
    } catch {
      onNotify('error', 'Gagal Menyalin', 'Browser menolak akses clipboard.');
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
            <ListTodo className="h-5 w-5 text-indigo-600" />
            List Tugas Perkuliahan
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tugas otomatis terhapus dari database 3 hari setelah lewat deadline
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyToWhatsApp()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-950"
          >
            <Copy className="h-3.5 w-3.5" />
            Salin ke WA
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {canManage ? 'Tambah Tugas' : 'Ajukan Tugas'}
          </button>
        </div>
      </div>

      {/* Panel Persetujuan Tugas Khusus Admin & Akun Utama */}
      {canManage && pendingTasks.length > 0 && (
        <div className="space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50/80 p-4 dark:border-amber-800/80 dark:bg-amber-950/30">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-300">
            <Hourglass className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Permintaan Persetujuan Tugas ({pendingTasks.length})</span>
          </div>

          <div className="space-y-2">
            {pendingTasks.map((task) => (
              <div
                key={task.id}
                className="flex flex-col gap-3 rounded-xl border border-amber-200/80 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-slate-900"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="break-words text-sm font-bold text-slate-900 dark:text-slate-100">
                      {task.title}
                    </p>
                    {task.course_name && (
                      <span className="max-w-full truncate rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {task.course_name}
                      </span>
                    )}
                  </div>
                  {task.notes && (
                    <p className="break-words text-xs text-slate-600 dark:text-slate-300">
                      {task.notes}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      Diajukan oleh <strong className="text-slate-700 dark:text-slate-200">{task.created_by}</strong>
                    </span>
                    <span>• Deadline: {formatDateTimeId(task.deadline)}</span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onApprove(task)}
                    className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 sm:flex-none"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Setujui
                  </button>
                  <button
                    type="button"
                    onClick={() => void onReject(task)}
                    className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 sm:flex-none dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    Tolak
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Status Pengajuan Sendiri untuk Pengguna Biasa */}
      {!canManage && myPendingTasks.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
          <div className="flex items-center gap-1.5 font-bold">
            <Hourglass className="h-3.5 w-3.5 shrink-0" />
            <span>Pengajuan Tugas Kamu (Menunggu Persetujuan Admin)</span>
          </div>
          <ul className="space-y-1 pl-5 text-[11px] list-disc">
            {myPendingTasks.map((t) => (
              <li key={t.id}>
                <strong>{t.title}</strong>
                {t.course_name ? ` (${t.course_name})` : ''} — Deadline: {formatDateTimeId(t.deadline)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2 text-xs text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
        <Info className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
        <span>
          Tanda centang <strong>Selesai</strong> hanya tersimpan di perangkat kamu sendiri dan tidak
          memengaruhi tampilan di perangkat teman sekelas.
        </span>
      </div>

      {/* Filter & Pencarian */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul tugas, mata kuliah, atau pembuat..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <div className="col-span-2 flex rounded-xl bg-slate-100 p-0.5 text-xs sm:col-span-1 dark:bg-slate-800">
            {(
              [
                ['all', 'Semua'],
                ['active', 'Aktif'],
                ['done', 'Selesai'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  statusFilter === val
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 sm:w-auto sm:max-w-[190px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">Semua Mata Kuliah</option>
            {courseOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 sm:w-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">Semua Prioritas</option>
            <option value="high">Prioritas Tinggi</option>
            <option value="medium">Prioritas Sedang</option>
            <option value="low">Prioritas Rendah</option>
          </select>
        </div>
      </div>

      {/* Daftar Tugas */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          Belum ada tugas. Klik &ldquo;Tambah Tugas&rdquo; untuk menambahkan tugas kuliah.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => {
            const isDone = completedIds.has(task.id);
            const countdown = formatDeadlineCountdown(task.deadline, now, isDone);
            const prio = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium;

            return (
              <div
                key={task.id}
                className={`group rounded-2xl border bg-white p-4 transition dark:bg-slate-900 ${
                  isDone
                    ? 'border-slate-200/80 opacity-75 dark:border-slate-800'
                    : countdown.isOverdue
                    ? 'border-rose-200 bg-rose-50/30 dark:border-rose-900/60 dark:bg-rose-950/20'
                    : 'border-slate-200 hover:border-indigo-200 hover:shadow-xs dark:border-slate-800 dark:hover:border-indigo-800'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleLocalDone(task.id)}
                    title={
                      isDone
                        ? 'Tandai belum selesai (khusus perangkat ini)'
                        : 'Tandai selesai (khusus perangkat ini)'
                    }
                    className="mt-0.5 shrink-0 text-slate-400 transition hover:text-indigo-600"
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                        <h3
                          className={`break-words text-sm font-bold ${
                            isDone
                              ? 'text-slate-500 line-through dark:text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </h3>
                        {task.course_name && (
                          <span className="max-w-full truncate rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                            {task.course_name}
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <span
                          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${prio.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${prio.dot}`} />
                          {prio.label}
                        </span>

                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEdit(task)}
                              title="Edit tugas"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(task)}
                              title="Hapus tugas"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {task.notes && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {task.notes}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isDone
                            ? 'text-emerald-600'
                            : countdown.isOverdue
                            ? 'text-rose-600'
                            : countdown.isUrgent
                            ? 'text-amber-600'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        {countdown.text}
                      </span>

                      <span className="text-slate-400">
                        Deadline: {formatDateTimeId(task.deadline)}
                      </span>

                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        Ditambahkan oleh <strong>{task.created_by}</strong>
                      </span>

                      {task.updated_by && task.updated_by !== task.created_by && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                          Diperbarui oleh <strong>{task.updated_by}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
