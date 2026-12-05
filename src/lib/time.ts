import type { Course } from '../types';

/** Mengembalikan 1 (Senin) .. 6 (Sabtu), atau 0 (Minggu) */
export function getDayNumber(date: Date): number {
  return date.getDay(); // 0 = Minggu, 1 = Senin ... 6 = Sabtu
}

/** Konversi "HH:MM" menjadi total menit sejak 00:00 */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Status mata kuliah saat ini relatif terhadap waktu sekarang */
export function getCourseLiveStatus(
  course: Course,
  now: Date
): 'ongoing' | 'upcoming' | 'finished' | 'other_day' {
  const today = getDayNumber(now);
  if (course.day_of_week !== today) return 'other_day';

  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = timeToMinutes(course.start_time);
  const endMins = timeToMinutes(course.end_time);

  if (currentMins >= startMins && currentMins <= endMins) return 'ongoing';
  if (currentMins < startMins) return 'upcoming';
  return 'finished';
}

/** Format hitung mundur deadline secara real-time */
export function formatDeadlineCountdown(
  deadlineIso: string,
  now: Date,
  isDone: boolean
): { text: string; isOverdue: boolean; isUrgent: boolean } {
  const target = new Date(deadlineIso).getTime();
  const diffMs = target - now.getTime();

  if (isDone) {
    return { text: 'Selesai', isOverdue: false, isUrgent: false };
  }

  if (diffMs <= 0) {
    const absMins = Math.floor(Math.abs(diffMs) / 60000);
    if (absMins < 60) {
      return { text: `Terlambat ${Math.max(1, absMins)} mnt`, isOverdue: true, isUrgent: true };
    }
    const absHours = Math.floor(absMins / 60);
    if (absHours < 24) {
      return { text: `Terlambat ${absHours} jam`, isOverdue: true, isUrgent: true };
    }
    const absDays = Math.floor(absHours / 24);
    return { text: `Terlambat ${absDays} hari`, isOverdue: true, isUrgent: true };
  }

  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) {
    return { text: `${Math.max(1, mins)} menit lagi`, isOverdue: false, isUrgent: true };
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    const remMins = mins % 60;
    return {
      text: remMins > 0 ? `${hours} jam ${remMins} mnt lagi` : `${hours} jam lagi`,
      isOverdue: false,
      isUrgent: hours <= 12,
    };
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return {
    text: days === 1 && remHours < 6 ? 'Besok' : `${days} hari lagi`,
    isOverdue: false,
    isUrgent: days <= 1,
  };
}

export function formatDateTimeId(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

/** Format Date ke value input datetime-local (YYYY-MM-DDTHH:mm) */
export function toDateTimeLocalValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 24 * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
