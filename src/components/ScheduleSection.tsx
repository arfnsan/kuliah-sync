import { Calendar, Clock, Edit2, ExternalLink, Lock, MapPin, Phone, Plus, Trash2, User } from 'lucide-react';
import { COURSE_COLORS, DAYS_OF_WEEK } from '../lib/constants';
import { parseContactLink } from '../lib/contact';
import { getCourseLiveStatus, getDayNumber, timeToMinutes } from '../lib/time';
import type { Course } from '../types';

interface ScheduleSectionProps {
  courses: Course[];
  now: Date;
  selectedDay: number | 'all';
  isAdmin: boolean;
  onSelectDay: (day: number | 'all') => void;
  onAdd: (defaultDay?: number) => void;
  onEdit: (course: Course) => void;
  onDelete: (course: Course) => void;
}

export function ScheduleSection({
  courses,
  now,
  selectedDay,
  isAdmin,
  onSelectDay,
  onAdd,
  onEdit,
  onDelete,
}: ScheduleSectionProps) {
  const todayNum = getDayNumber(now);

  const visibleDays =
    selectedDay === 'all'
      ? DAYS_OF_WEEK
      : DAYS_OF_WEEK.filter((d) => d.value === selectedDay);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
            <Calendar className="h-5 w-5 text-indigo-600" />
            Jadwal Perkuliahan Semester 5
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Zona waktu WITA • Klik kontak dosen untuk langsung chat WhatsApp / Telegram
          </p>
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={() =>
              onAdd(
                selectedDay === 'all'
                  ? todayNum >= 1 && todayNum <= 6
                    ? todayNum
                    : 1
                  : selectedDay
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Tambah Jadwal
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5" />
            Jadwal dikelola oleh Akun Utama (Admin)
          </span>
        )}
      </div>

      {/* Filter Hari */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <button
          type="button"
          onClick={() => onSelectDay('all')}
          className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
            selectedDay === 'all'
              ? 'bg-slate-900 text-white dark:bg-indigo-600'
              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800'
          }`}
        >
          Semua Hari
        </button>
        {DAYS_OF_WEEK.map((d) => {
          const isToday = d.value === todayNum;
          const count = courses.filter((c) => c.day_of_week === d.value).length;
          return (
            <button
              key={d.value}
              type="button"
              onClick={() => onSelectDay(d.value)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                selectedDay === d.value
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800'
              }`}
            >
              <span>{d.label}</span>
              {isToday && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    selectedDay === d.value
                      ? 'bg-white/20 text-white'
                      : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                  }`}
                >
                  Hari ini
                </span>
              )}
              {count > 0 && (
                <span
                  className={`text-[10px] ${
                    selectedDay === d.value ? 'text-indigo-100' : 'text-slate-400'
                  }`}
                >
                  ({count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Daftar Jadwal */}
      <div className="space-y-5">
        {visibleDays.map((day) => {
          const dayCourses = courses
            .filter((c) => c.day_of_week === day.value)
            .sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));

          const isToday = day.value === todayNum;

          return (
            <div
              key={day.value}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {day.label}
                  </h3>
                  {isToday && (
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:ring-indigo-800">
                      Hari Ini
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400">
                  {dayCourses.length} mata kuliah
                </span>
              </div>

              {dayCourses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400 dark:border-slate-800">
                  Tidak ada jadwal kuliah di hari {day.label}.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {dayCourses.map((course) => {
                    const palette = COURSE_COLORS[course.color] || COURSE_COLORS.indigo;
                    const liveStatus = getCourseLiveStatus(course, now);
                    const parsedContact = course.contact ? parseContactLink(course.contact) : null;

                    return (
                      <div
                        key={course.id}
                        className={`group relative overflow-hidden rounded-xl border p-3.5 transition ${palette.bg} ${palette.border} dark:border-slate-700/80 dark:bg-slate-800/70 ${
                          liveStatus === 'ongoing'
                            ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900'
                            : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {course.code && (
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${palette.badge}`}
                                >
                                  {course.code}
                                </span>
                              )}
                              {liveStatus === 'ongoing' && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                                  Berlangsung
                                </span>
                              )}
                              {liveStatus === 'upcoming' && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                  Berikutnya
                                </span>
                              )}
                            </div>
                            <h4 className={`mt-1 break-words text-sm font-bold ${palette.text} dark:text-slate-100`}>
                              {course.name}
                            </h4>
                          </div>

                          {isAdmin && (
                            <div className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => onEdit(course)}
                                title="Edit jadwal"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-white/80 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDelete(course)}
                                title="Hapus jadwal"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-white/80 hover:text-rose-600 dark:text-slate-300 dark:hover:bg-slate-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="mt-2.5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                          <div className="flex flex-wrap gap-x-4 gap-y-1">
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {course.start_time} – {course.end_time} WITA
                            </span>
                            {course.room && (
                              <span className="inline-flex items-center gap-1 font-medium">
                                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                                {course.room}
                              </span>
                            )}
                          </div>

                          {course.location_note && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Lokasi: {course.location_note}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
                            {course.lecturer && (
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3.5 w-3.5 text-slate-400" />
                                {course.lecturer}
                              </span>
                            )}
                            {parsedContact && (
                              parsedContact.href ? (
                                <a
                                  href={parsedContact.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex max-w-full items-center gap-1 rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-50 dark:bg-slate-900 dark:text-emerald-400 dark:ring-emerald-800"
                                >
                                  <Phone className="h-3 w-3 shrink-0" />
                                  <span className="break-words">{parsedContact.label}</span>
                                  <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                </a>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  <Phone className="h-3 w-3 text-slate-400" />
                                  {parsedContact.label}
                                </span>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
