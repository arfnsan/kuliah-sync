import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Clock,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  ListTodo,
  LogOut,
  Megaphone,
  Moon,
  Share2,
  ShieldCheck,
  Sun,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AnnouncementModal } from './components/AnnouncementModal';
import { AuthGate } from './components/AuthGate';
import { ConfirmModal } from './components/ConfirmModal';
import { CourseModal } from './components/CourseModal';
import { MonitoringSection } from './components/MonitoringSection';
import { PasswordModal } from './components/PasswordModal';
import { ScheduleSection } from './components/ScheduleSection';
import { ShareClassModal } from './components/ShareClassModal';
import { TaskModal } from './components/TaskModal';
import { TaskSection } from './components/TaskSection';
import { ToastContainer, type ToastItem, type ToastType } from './components/ToastContainer';
import { useRealtimeStore } from './hooks/useRealtimeStore';
import { getStoredSession, isPrimaryAdmin, saveSession, validateSession } from './lib/auth';
import { getCourseLiveStatus, getDayNumber } from './lib/time';
import { safeUuid } from './lib/uuid';
import type { AuthUser, Course, Task } from './types';

async function sendBrowserNotification(title: string, body: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: '/icon.svg',
          badge: '/icon.svg',
        });
        return;
      }
    }
    new Notification(title, { body, icon: '/icon.svg' });
  } catch {
    // Abaikan jika browser membatasi notifikasi
  }
}

function getInitialClassCode(): string {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get('kelas');
  if (fromUrl && fromUrl.trim()) {
    const clean = fromUrl.trim().toUpperCase();
    localStorage.setItem('kuliah_sync_class_code', clean);
    return clean;
  }
  return localStorage.getItem('kuliah_sync_class_code') || 'SEMESTER-5';
}

export function App() {
  const [classCode, setClassCode] = useState<string>(getInitialClassCode);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => getStoredSession());
  const [now, setNow] = useState<Date>(() => new Date());
  const [activeTab, setActiveTab] = useState<'all' | 'schedule' | 'tasks' | 'monitoring'>('all');
  const [selectedDay, setSelectedDay] = useState<number | 'all'>('all');

  const [darkMode, setDarkMode] = useState<boolean>(
    () => localStorage.getItem('kuliah_sync_dark') === '1'
  );
  const [notifEnabled, setNotifEnabled] = useState<boolean>(
    () =>
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      localStorage.getItem('kuliah_sync_notif') === '1'
  );

  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [courseDefaultDay, setCourseDefaultDay] = useState(1);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [passwordModalState, setPasswordModalState] = useState<{
    open: boolean;
    mode: 'self' | 'admin_reset';
    targetUser: AuthUser | null;
  }>({ open: false, mode: 'self', targetUser: null });
  const [announcementModal, setAnnouncementModal] = useState<{
    open: boolean;
    mode: 'view' | 'edit';
  }>({ open: false, mode: 'view' });
  const hasShownAnnouncementRef = useRef(false);
  const lastSeenAnnUpdatedAtRef = useRef<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => Promise<void> | void;
  }>({
    open: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, title: string, message?: string) => {
      const id = safeUuid();
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const handleInvalidSession = useCallback(() => {
    saveSession(null);
    setCurrentUser(null);
    setActiveTab('all');
    hasShownAnnouncementRef.current = false;
    lastSeenAnnUpdatedAtRef.current = null;
    showToast(
      'error',
      'Sesi Tidak Valid',
      'Akunmu tidak ditemukan di server. Silakan masuk atau daftar kembali.'
    );
  }, [showToast]);

  // Validasi sesi tersimpan terhadap database (memperbarui ID/role atau keluar otomatis jika akun dihapus)
  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    void validateSession(currentUser).then((validUser) => {
      if (cancelled) return;
      if (!validUser) {
        handleInvalidSession();
      } else if (
        validUser.id !== currentUser.id ||
        validUser.role !== currentUser.role ||
        validUser.name !== currentUser.name
      ) {
        setCurrentUser(validUser);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, handleInvalidSession]);

  const {
    courses,
    tasks,
    activityLogs,
    announcement,
    completedIds,
    loading,
    syncMode,
    realtimeStatus,
    errorMsg,
    clearError,
    pushLog,
    clearLogs,
    toggleLocalDone,
    addCourse,
    updateCourse,
    deleteCourse,
    addTask,
    updateTask,
    deleteTask,
    approveTask,
    rejectTask,
    saveAnnouncement,
  } = useRealtimeStore(classCode, currentUser?.id, handleInvalidSession);

  // Tampilkan pop-up pengumuman perkuliahan saat membuka / refresh, dan notif real-time jika ada pesan baru dari admin
  useEffect(() => {
    if (!currentUser || loading) return;

    if (!announcement || !announcement.is_active || !announcement.content.trim()) {
      lastSeenAnnUpdatedAtRef.current = announcement?.updated_at ?? null;
      return;
    }

    const isInitialLoad = !hasShownAnnouncementRef.current;
    const isNewUpdate =
      lastSeenAnnUpdatedAtRef.current !== null &&
      lastSeenAnnUpdatedAtRef.current !== announcement.updated_at;

    lastSeenAnnUpdatedAtRef.current = announcement.updated_at;

    if (isInitialLoad) {
      hasShownAnnouncementRef.current = true;
      setAnnouncementModal({ open: true, mode: 'view' });
    } else if (isNewUpdate && announcement.updated_by !== currentUser.name) {
      showToast(
        'info',
        `Pengumuman Baru: ${announcement.title}`,
        `Dari ${announcement.updated_by} — klik ikon toa untuk membaca.`
      );
      setAnnouncementModal({ open: true, mode: 'view' });
    }

    // Kirim Browser Notification jika fitur notifikasi aktif & pesan ini belum pernah dinotifikasikan
    if (
      notifEnabled &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      announcement.updated_by !== currentUser.name
    ) {
      const storageKey = `kuliah_sync_last_ann_notif:${classCode}`;
      const lastNotifiedAt = localStorage.getItem(storageKey);
      if (lastNotifiedAt !== announcement.updated_at) {
        void sendBrowserNotification(
          `Pengumuman Baru: ${announcement.title}`,
          announcement.content.slice(0, 140)
        );
        localStorage.setItem(storageKey, announcement.updated_at);
      }
    }
  }, [currentUser, loading, announcement, notifEnabled, classCode, showToast]);

  // Sinkronkan class `dark` pada <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('kuliah_sync_dark', darkMode ? '1' : '0');
  }, [darkMode]);

  // Jam real-time setiap 15 detik
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  // Pengingat Browser Notification untuk tugas mendesak (<= 24 jam)
  useEffect(() => {
    if (!currentUser || !notifEnabled || typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') return;

    let notified = new Set<string>();
    try {
      const notifiedRaw = sessionStorage.getItem('kuliah_sync_notified_ids');
      if (notifiedRaw) notified = new Set<string>(JSON.parse(notifiedRaw) as string[]);
    } catch {
      notified = new Set<string>();
    }

    const urgent = tasks.filter((t) => {
      if (t.is_approved === false || completedIds.has(t.id) || notified.has(t.id)) return false;
      const diff = new Date(t.deadline).getTime() - now.getTime();
      return diff <= 24 * 3600 * 1000;
    });

    if (urgent.length > 0) {
      urgent.forEach((t) => {
        const isOverdue = new Date(t.deadline).getTime() <= now.getTime();
        void sendBrowserNotification(
          isOverdue ? `Tugas Terlambat: ${t.title}` : `Pengingat Tugas: ${t.title}`,
          `${t.course_name ? `${t.course_name} • ` : ''}${
            isOverdue ? 'Sudah melewati deadline!' : 'Deadline kurang dari 24 jam!'
          }`
        );
        notified.add(t.id);
      });
      sessionStorage.setItem('kuliah_sync_notified_ids', JSON.stringify(Array.from(notified)));
    }
  }, [currentUser, notifEnabled, tasks, completedIds, now]);

  async function handleToggleNotif() {
    if (typeof Notification === 'undefined') {
      showToast('error', 'Tidak Didukung', 'Browser ini tidak mendukung notifikasi desktop.');
      return;
    }

    if (notifEnabled) {
      setNotifEnabled(false);
      localStorage.setItem('kuliah_sync_notif', '0');
      showToast('info', 'Pengingat Dimatikan', 'Notifikasi deadline browser dinonaktifkan.');
      return;
    }

    const perm =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();

    if (perm === 'granted') {
      setNotifEnabled(true);
      localStorage.setItem('kuliah_sync_notif', '1');
      showToast(
        'success',
        'Pengingat Aktif',
        'Kamu akan diingatkan jika ada tugas < 24 jam atau pengumuman baru.'
      );
    } else {
      showToast('error', 'Izin Ditolak', 'Aktifkan izin notifikasi di pengaturan browser.');
    }
  }

  function handleClassCodeChange(next: string) {
    setClassCode(next);
    localStorage.setItem('kuliah_sync_class_code', next);
    const url = new URL(window.location.href);
    url.searchParams.set('kelas', next);
    window.history.replaceState({}, '', url.toString());
  }

  function handleLogout() {
    saveSession(null);
    setCurrentUser(null);
    setActiveTab('all');
    hasShownAnnouncementRef.current = false;
    lastSeenAnnUpdatedAtRef.current = null;
    showToast('info', 'Berhasil Keluar', 'Kamu telah keluar dari akun.');
  }

  const stats = useMemo(() => {
    const todayNum = getDayNumber(now);
    const todayCourses = courses.filter((c) => c.day_of_week === todayNum);
    const ongoingCourse = todayCourses.find((c) => getCourseLiveStatus(c, now) === 'ongoing');
    const approvedTasks = tasks.filter((t) => t.is_approved !== false);
    const activeTasks = approvedTasks.filter((t) => !completedIds.has(t.id));
    const doneTasks = approvedTasks.filter((t) => completedIds.has(t.id));
    const urgentTasks = activeTasks.filter(
      (t) => new Date(t.deadline).getTime() - now.getTime() <= 24 * 3600 * 1000
    );

    return {
      todayCount: todayCourses.length,
      ongoingCourse,
      activeCount: activeTasks.length,
      doneCount: doneTasks.length,
      urgentCount: urgentTasks.length,
    };
  }, [courses, tasks, completedIds, now]);

  const formattedClock = useMemo(
    () =>
      new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(now),
    [now]
  );

  // Wajib login terlebih dahulu sebelum masuk ke dashboard utama
  if (!currentUser) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <AuthGate
          classCode={classCode}
          syncMode={syncMode}
          realtimeStatus={realtimeStatus}
          onSuccess={(user) => setCurrentUser(user)}
          onNotify={showToast}
        />
      </>
    );
  }

  const isMainAccount = isPrimaryAdmin(currentUser);
  const canManageSchedule = isMainAccount || currentUser.role === 'admin';

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs sm:h-10 sm:w-10">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <h1 className="text-sm font-bold tracking-tight text-slate-900 sm:text-lg dark:text-slate-100">
                    KuliahSync
                  </h1>
                  <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 sm:px-2 sm:text-[11px] dark:bg-slate-800 dark:text-slate-200">
                    {classCode}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 sm:text-[11px] dark:text-slate-400">
                  {formattedClock}
                </p>
              </div>
            </div>

            {/* Status Real-time tampil kompak di kanan atas pada mobile */}
            <div
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold sm:hidden ${
                realtimeStatus === 'connected'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : realtimeStatus === 'local'
                  ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {realtimeStatus === 'connecting' ? (
                <WifiOff className="h-3 w-3" />
              ) : (
                <Wifi className="h-3 w-3" />
              )}
              <span>{realtimeStatus === 'connected' ? 'Cloud' : realtimeStatus === 'local' ? 'Lokal' : 'Sync'}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:justify-end sm:gap-2">
            {/* Status Real-time Desktop */}
            <div
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${
                realtimeStatus === 'connected'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : realtimeStatus === 'local'
                  ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
              title={
                syncMode === 'supabase'
                  ? 'Terhubung ke Supabase Realtime'
                  : 'Mode Lokal (LocalStorage + Sync antar tab)'
              }
            >
              {realtimeStatus === 'connecting' ? (
                <WifiOff className="h-3.5 w-3.5" />
              ) : (
                <Wifi className="h-3.5 w-3.5" />
              )}
              <span className="hidden md:inline">
                {realtimeStatus === 'connected'
                  ? 'Cloud Real-time'
                  : realtimeStatus === 'local'
                  ? 'Mode Lokal'
                  : 'Menghubungkan...'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Tombol Pengumuman Perkuliahan */}
              {(isMainAccount || (announcement?.is_active && announcement.content.trim())) && (
                <button
                  type="button"
                  onClick={() =>
                    setAnnouncementModal({
                      open: true,
                      mode: isMainAccount ? 'edit' : 'view',
                    })
                  }
                  title={
                    isMainAccount
                      ? 'Atur pesan pengumuman perkuliahan'
                      : 'Lihat pengumuman perkuliahan'
                  }
                  className="relative rounded-xl border border-indigo-200 bg-indigo-50 p-1.5 text-indigo-600 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950"
                >
                  <Megaphone className="h-4 w-4" />
                  {announcement?.is_active && announcement.content.trim() && (
                    <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-rose-500" />
                  )}
                </button>
              )}

              {/* Toggle Pengingat Deadline & Pengumuman */}
              <button
                type="button"
                onClick={() => void handleToggleNotif()}
                title={
                  notifEnabled
                    ? 'Matikan notifikasi tugas & pengumuman'
                    : 'Aktifkan notifikasi tugas & pengumuman'
                }
                className={`rounded-xl border p-1.5 transition ${
                  notifEnabled
                    ? 'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-400'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {notifEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
              </button>

              {/* Toggle Dark Mode */}
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
                className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                title="Kelas & Bagikan"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:px-3 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Share2 className="h-4 w-4 text-indigo-600 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Kelas & Bagikan</span>
              </button>
            </div>

            <div className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
              {isMainAccount ? (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <span className="break-words">{currentUser.name}</span>
              {isMainAccount && (
                <span className="shrink-0 rounded bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                  Utama
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  setPasswordModalState({
                    open: true,
                    mode: 'self',
                    targetUser: currentUser,
                  })
                }
                title="Ganti password"
                className="shrink-0 rounded-md p-1 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900"
              >
                <KeyRound className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                title="Keluar akun"
                className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-5 pb-24 sm:px-6 sm:py-6">
        {errorMsg && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="font-semibold underline hover:no-underline"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Ringkasan Statistik */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Kuliah Hari Ini</span>
              <CalendarDays className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {stats.todayCount}
            </p>
            <p className="mt-0.5 break-words text-[11px] text-slate-500 dark:text-slate-400">
              {stats.ongoingCourse
                ? `Sedang berlangsung: ${stats.ongoingCourse.name}`
                : 'Tidak ada kelas berlangsung saat ini'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Tugas Aktif</span>
              <BookOpen className="h-4 w-4 text-sky-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {stats.activeCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Belum dicentang di akunmu
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Mendesak (&le; 24 Jam)</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-600">{stats.urgentCount}</p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Segera dikerjakan
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Selesai (Akun Kamu)</span>
              <CheckSquare className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-600">{stats.doneCount}</p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Sinkron di semua perangkatmu
            </p>
          </div>
        </div>

        {/* Tab Navigasi Desktop */}
        <div className="hidden flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 sm:flex sm:w-fit dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              ['all', 'Semua (Dashboard)'],
              ['schedule', 'Jadwal Kuliah'],
              ['tasks', 'List Tugas'],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === tab
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}

          {isMainAccount && (
            <button
              type="button"
              onClick={() => setActiveTab('monitoring')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'monitoring'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/60'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Monitoring Kelas
            </button>
          )}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
            Memuat data jadwal & tugas...
          </div>
        ) : (
          <div className="space-y-8">
            {activeTab === 'monitoring' && isMainAccount && (
              <MonitoringSection
                currentUser={currentUser}
                tasks={tasks}
                activityLogs={activityLogs}
                onLogAction={pushLog}
                onClearLogs={clearLogs}
                onNotify={showToast}
                onResetPassword={(acc) =>
                  setPasswordModalState({
                    open: true,
                    mode: 'admin_reset',
                    targetUser: acc,
                  })
                }
                onRequestConfirm={(opts) =>
                  setConfirmState({ open: true, ...opts })
                }
              />
            )}

            {(activeTab === 'all' || activeTab === 'tasks') && (
              <TaskSection
                tasks={tasks}
                courses={courses}
                completedIds={completedIds}
                now={now}
                canManage={canManageSchedule}
                currentUserName={currentUser.name}
                onAdd={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
                onEdit={(task) => {
                  if (!canManageSchedule) return;
                  setEditingTask(task);
                  setTaskModalOpen(true);
                }}
                onApprove={async (task) => {
                  try {
                    await approveTask(task, currentUser.name);
                    showToast('success', 'Tugas Disetujui', `"${task.title}" kini tampil di daftar tugas kelas.`);
                  } catch (err) {
                    showToast(
                      'error',
                      'Gagal Menyetujui',
                      err instanceof Error ? err.message : 'Terjadi kesalahan.'
                    );
                  }
                }}
                onReject={async (task) => {
                  try {
                    await rejectTask(task, currentUser.name);
                    showToast('info', 'Pengajuan Ditolak', `"${task.title}" telah ditolak dan dihapus.`);
                  } catch (err) {
                    showToast(
                      'error',
                      'Gagal Menolak',
                      err instanceof Error ? err.message : 'Terjadi kesalahan.'
                    );
                  }
                }}
                onToggleLocalDone={async (taskId) => {
                  const wasDone = completedIds.has(taskId);
                  try {
                    const ok = await toggleLocalDone(taskId);
                    if (ok) {
                      showToast(
                        'info',
                        wasDone ? 'Status Selesai Dibatalkan' : 'Tugas Ditandai Selesai',
                        'Tersimpan khusus untuk akunmu (sinkron di HP & PC).'
                      );
                    }
                  } catch (err) {
                    showToast(
                      'error',
                      'Gagal Memperbarui Status',
                      err instanceof Error ? err.message : 'Coba ulangi beberapa saat lagi.'
                    );
                  }
                }}
                onDelete={(task) =>
                  setConfirmState({
                    open: true,
                    title: 'Hapus Tugas?',
                    message: `Tugas "${task.title}" akan dihapus dari daftar tugas kelas.`,
                    confirmLabel: 'Ya, Hapus Tugas',
                    onConfirm: async () => {
                      try {
                        await deleteTask(task.id, currentUser.name, task.title);
                        showToast('success', 'Tugas Berhasil Dihapus', `"${task.title}" telah dihapus.`);
                      } catch (err) {
                        showToast(
                          'error',
                          'Gagal Menghapus Tugas',
                          err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus.'
                        );
                      }
                    },
                  })
                }
              />
            )}

            {(activeTab === 'all' || activeTab === 'schedule') && (
              <ScheduleSection
                courses={courses}
                now={now}
                selectedDay={selectedDay}
                isAdmin={canManageSchedule}
                onSelectDay={setSelectedDay}
                onAdd={(defaultDay = 1) => {
                  setEditingCourse(null);
                  setCourseDefaultDay(defaultDay);
                  setCourseModalOpen(true);
                }}
                onEdit={(course) => {
                  setEditingCourse(course);
                  setCourseModalOpen(true);
                }}
                onDelete={(course) =>
                  setConfirmState({
                    open: true,
                    title: 'Hapus Jadwal Kuliah?',
                    message: `Mata kuliah "${course.name}" akan dihapus dari jadwal kelas.`,
                    confirmLabel: 'Ya, Hapus Jadwal',
                    onConfirm: async () => {
                      try {
                        await deleteCourse(course.id, currentUser.name, course.name);
                        showToast('success', 'Jadwal Berhasil Dihapus', `"${course.name}" telah dihapus.`);
                      } catch (err) {
                        showToast(
                          'error',
                          'Gagal Menghapus Jadwal',
                          err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus.'
                        );
                      }
                    },
                  })
                }
              />
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
        onClose={() => setConfirmState((prev) => ({ ...prev, open: false }))}
      />

      <CourseModal
        open={courseModalOpen}
        initial={editingCourse}
        defaultDay={courseDefaultDay}
        onClose={() => setCourseModalOpen(false)}
        onSave={async (data) => {
          try {
            if (editingCourse) {
              await updateCourse(editingCourse.id, data, currentUser.name);
              showToast('success', 'Jadwal Diperbarui', `${data.name} berhasil disimpan.`);
            } else {
              await addCourse(data, currentUser.name);
              showToast('success', 'Jadwal Ditambahkan', `${data.name} berhasil ditambahkan.`);
            }
          } catch (err) {
            showToast(
              'error',
              'Gagal Menyimpan Jadwal',
              err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.'
            );
            throw err;
          }
        }}
      />

      <TaskModal
        open={taskModalOpen}
        initial={editingTask}
        courses={courses}
        currentUserName={currentUser.name}
        requiresApproval={!canManageSchedule}
        onClose={() => setTaskModalOpen(false)}
        onSave={async (data) => {
          try {
            if (editingTask) {
              await updateTask(editingTask.id, data, currentUser.name);
              showToast('success', 'Tugas Diperbarui', `${data.title} berhasil disimpan.`);
            } else {
              await addTask(data);
              if (!canManageSchedule) {
                showToast(
                  'info',
                  'Pengajuan Terkirim',
                  `"${data.title}" menunggu persetujuan Admin sebelum tampil di list.`
                );
              } else {
                showToast('success', 'Tugas Ditambahkan', `${data.title} berhasil ditambahkan.`);
              }
            }
          } catch (err) {
            showToast(
              'error',
              'Gagal Menyimpan Tugas',
              err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.'
            );
            throw err;
          }
        }}
      />

      <ShareClassModal
        open={shareModalOpen}
        classCode={classCode}
        syncMode={syncMode}
        onChangeClassCode={handleClassCodeChange}
        onClose={() => setShareModalOpen(false)}
      />

      <PasswordModal
        open={passwordModalState.open}
        mode={passwordModalState.mode}
        targetUser={passwordModalState.targetUser}
        onClose={() =>
          setPasswordModalState((prev) => ({ ...prev, open: false }))
        }
        onNotify={showToast}
        onSuccess={async (targetName) => {
          await pushLog(
            currentUser.name,
            passwordModalState.mode === 'self' ? 'Ganti Password' : 'Reset Password',
            'user',
            passwordModalState.mode === 'self'
              ? 'Mengubah password akun sendiri'
              : `Mereset password akun ${targetName}`
          );
        }}
      />

      <AnnouncementModal
        open={announcementModal.open}
        initialMode={announcementModal.mode}
        announcement={announcement}
        canEdit={isMainAccount}
        onClose={() => setAnnouncementModal((prev) => ({ ...prev, open: false }))}
        onSave={async (input) => {
          try {
            await saveAnnouncement(input, currentUser.name);
            showToast(
              'success',
              'Pengumuman Disimpan',
              input.is_active
                ? 'Pesan perkuliahan akan tampil otomatis saat aplikasi dibuka/refresh.'
                : 'Pengumuman disimpan dalam kondisi disembunyikan.'
            );
          } catch (err) {
            showToast(
              'error',
              'Gagal Menyimpan Pengumuman',
              err instanceof Error ? err.message : 'Terjadi kesalahan.'
            );
            throw err;
          }
        }}
      />

      {/* Navigasi Bawah Khusus Mobile */}
      <nav
        aria-label="Navigasi Mobile"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-md sm:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className={`grid gap-1 ${isMainAccount ? 'grid-cols-4' : 'grid-cols-3'}`}>
          {(
            [
              ['all', 'Beranda', LayoutGrid],
              ['tasks', 'Tugas', ListTodo],
              ['schedule', 'Jadwal', CalendarDays],
            ] as const
          ).map(([tab, label, Icon]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                activeTab === tab
                  ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}

          {isMainAccount && (
            <button
              type="button"
              onClick={() => setActiveTab('monitoring')}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                activeTab === 'monitoring'
                  ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Monitor</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
