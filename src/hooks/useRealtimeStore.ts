import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearAllActivityLogs,
  getLogsKey,
  readLocalActivityLogs,
  recordActivity,
  saveAndBroadcast,
} from '../lib/activity';
import { createSampleCourses } from '../lib/constants';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { safeUuid } from '../lib/uuid';
import type { ActivityLog, Announcement, Course, SyncMode, Task } from '../types';

const STORAGE_KEY_PREFIX = 'kuliah_sync_v2';
const LOCAL_DONE_PREFIX = 'kuliah_sync_done_v1';
const LOCAL_ANNOUNCEMENT_PREFIX = 'kuliah_sync_ann_v1';
const EXPIRE_AFTER_MS = 3 * 24 * 3600 * 1000; // 3 hari setelah deadline

interface LocalPayload {
  courses: Course[];
  tasks: Task[];
}

function getStorageKey(classCode: string): string {
  return `${STORAGE_KEY_PREFIX}:${classCode.toUpperCase()}`;
}

function getLocalDoneKey(classCode: string, userId?: string | null): string {
  return `${LOCAL_DONE_PREFIX}:${classCode.toUpperCase()}:${userId || 'anon'}`;
}

function getAnnouncementKey(classCode: string): string {
  return `${LOCAL_ANNOUNCEMENT_PREFIX}:${classCode.toUpperCase()}`;
}

function readLocalAnnouncement(classCode: string): Announcement | null {
  try {
    const raw = localStorage.getItem(getAnnouncementKey(classCode));
    return raw ? (JSON.parse(raw) as Announcement) : null;
  } catch {
    return null;
  }
}

function isTaskExpired(task: Task, nowMs = Date.now()): boolean {
  const deadlineMs = new Date(task.deadline).getTime();
  return nowMs - deadlineMs > EXPIRE_AFTER_MS;
}

function readLocalData(classCode: string): LocalPayload {
  const key = getStorageKey(classCode);
  const raw = localStorage.getItem(key);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as LocalPayload;
      if (Array.isArray(parsed.courses) && Array.isArray(parsed.tasks)) {
        const nowMs = Date.now();
        const activeTasks = parsed.tasks.filter((t) => !isTaskExpired(t, nowMs));
        if (activeTasks.length !== parsed.tasks.length) {
          localStorage.setItem(
            key,
            JSON.stringify({ courses: parsed.courses, tasks: activeTasks })
          );
        }
        return { courses: parsed.courses, tasks: activeTasks };
      }
    } catch {
      // Abaikan jika korup
    }
  }
  const initial: LocalPayload = {
    courses: createSampleCourses(classCode),
    tasks: [],
  };
  localStorage.setItem(key, JSON.stringify(initial));
  return initial;
}

function readLocalCompletedIds(classCode: string, userId?: string | null): Set<string> {
  try {
    const raw = localStorage.getItem(getLocalDoneKey(classCode, userId));
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function useRealtimeStore(
  classCode: string,
  userId?: string | null,
  onInvalidSession?: () => void
) {
  const normalizedCode = (classCode.trim() || 'SEMESTER-5').toUpperCase();
  const [courses, setCourses] = useState<Course[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<string>>(() =>
    userId ? readLocalCompletedIds(normalizedCode, userId) : new Set()
  );
  const [loading, setLoading] = useState(true);
  const [syncMode, setSyncMode] = useState<SyncMode>(
    isSupabaseConfigured ? 'supabase' : 'local'
  );
  const [realtimeStatus, setRealtimeStatus] = useState<'connected' | 'connecting' | 'local'>(
    isSupabaseConfigured ? 'connecting' : 'local'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const coursesRef = useRef(courses);
  const tasksRef = useRef(tasks);
  const completedIdsRef = useRef(completedIds);
  coursesRef.current = courses;
  tasksRef.current = tasks;
  completedIdsRef.current = completedIds;

  // Sinkronisasi status centang selesai per akun (antar HP & PC untuk akun yang sama)
  useEffect(() => {
    let active = true;

    if (!userId) {
      setCompletedIds(new Set());
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setCompletedIds(readLocalCompletedIds(normalizedCode, userId));
      const key = getLocalDoneKey(normalizedCode, userId);
      const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(key) : null;
      if (ch) {
        ch.onmessage = (ev: MessageEvent<string[]>) => {
          if (active && Array.isArray(ev.data)) setCompletedIds(new Set(ev.data));
        };
      }
      return () => {
        active = false;
        ch?.close();
      };
    }

    const client = supabase;

    async function fetchCompletions() {
      const { data, error } = await client
        .from('user_task_completions')
        .select('task_id')
        .eq('user_id', userId)
        .eq('class_code', normalizedCode);

      if (!active || error || !data) return;
      setCompletedIds(new Set(data.map((row) => row.task_id as string)));
    }

    void fetchCompletions();

    const channel = client
      .channel(`completions:${normalizedCode}:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_task_completions',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (!active) return;
          const row = payload.new as { task_id?: string; class_code?: string };
          if (row.task_id && (!row.class_code || row.class_code === normalizedCode)) {
            setCompletedIds((prev) => {
              if (prev.has(row.task_id!)) return prev;
              const next = new Set(prev);
              next.add(row.task_id!);
              return next;
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'user_task_completions',
        },
        (payload) => {
          if (!active) return;
          const old = payload.old as { user_id?: string; task_id?: string };
          if (old.task_id && (!old.user_id || old.user_id === userId)) {
            setCompletedIds((prev) => {
              if (!prev.has(old.task_id!)) return prev;
              const next = new Set(prev);
              next.delete(old.task_id!);
              return next;
            });
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      client.removeChannel(channel);
    };
  }, [normalizedCode, userId]);

  const persistLocal = useCallback(
    (nextCourses: Course[], nextTasks: Task[]) => {
      saveAndBroadcast(getStorageKey(normalizedCode), {
        courses: nextCourses,
        tasks: nextTasks,
      });
    },
    [normalizedCode]
  );

  const pushLog = useCallback(
    async (
      actorName: string,
      action: string,
      targetType: ActivityLog['target_type'],
      detail: string
    ) => {
      const created = await recordActivity({
        classCode: normalizedCode,
        actorName,
        action,
        targetType,
        detail,
      });
      if (created) {
        setActivityLogs((prev) =>
          prev.some((l) => l.id === created.id) ? prev : [created, ...prev].slice(0, 200)
        );
      }
    },
    [normalizedCode]
  );

  const clearLogs = useCallback(async () => {
    await clearAllActivityLogs(normalizedCode);
    setActivityLogs([]);
  }, [normalizedCode]);

  // Bersihkan tugas yang lewat deadline > 3 hari secara berkala
  useEffect(() => {
    const interval = setInterval(() => {
      const nowMs = Date.now();
      const currentTasks = tasksRef.current;
      const expired = currentTasks.filter((t) => isTaskExpired(t, nowMs));
      if (expired.length === 0) return;

      const active = currentTasks.filter((t) => !isTaskExpired(t, nowMs));
      setTasks(active);

      if (syncMode === 'supabase' && supabase) {
        const expiredIds = expired.map((t) => t.id);
        void supabase.from('tasks').delete().in('id', expiredIds);
      } else {
        persistLocal(coursesRef.current, active);
      }
    }, 60_000);
    return () => clearInterval(interval);
  }, [persistLocal, syncMode]);

  // Muat data awal & subscribe real-time
  useEffect(() => {
    let active = true;

    if (!isSupabaseConfigured || !supabase) {
      const data = readLocalData(normalizedCode);
      setCourses(data.courses);
      setTasks(data.tasks);
      setActivityLogs(readLocalActivityLogs(normalizedCode));
      setAnnouncement(readLocalAnnouncement(normalizedCode));
      setSyncMode('local');
      setRealtimeStatus('local');
      setLoading(false);

      const key = getStorageKey(normalizedCode);
      const logsKey = getLogsKey(normalizedCode);
      const annKey = getAnnouncementKey(normalizedCode);
      const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(key) : null;
      const logsCh = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(logsKey) : null;
      const annCh = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(annKey) : null;

      if (ch) {
        ch.onmessage = (ev: MessageEvent<LocalPayload>) => {
          if (!active) return;
          const nowMs = Date.now();
          setCourses(ev.data.courses);
          setTasks(ev.data.tasks.filter((t) => !isTaskExpired(t, nowMs)));
        };
      }
      if (logsCh) {
        logsCh.onmessage = (ev: MessageEvent<ActivityLog[]>) => {
          if (!active) return;
          setActivityLogs(ev.data);
        };
      }
      if (annCh) {
        annCh.onmessage = (ev: MessageEvent<Announcement | null>) => {
          if (!active) return;
          setAnnouncement(ev.data);
        };
      }
      const onStorage = (ev: StorageEvent) => {
        if (!active || !ev.newValue) return;
        if (ev.key === key) {
          try {
            const parsed = JSON.parse(ev.newValue) as LocalPayload;
            const nowMs = Date.now();
            setCourses(parsed.courses);
            setTasks(parsed.tasks.filter((t) => !isTaskExpired(t, nowMs)));
          } catch {
            // ignore
          }
        } else if (ev.key === logsKey) {
          try {
            setActivityLogs(JSON.parse(ev.newValue) as ActivityLog[]);
          } catch {
            // ignore
          }
        } else if (ev.key === annKey) {
          try {
            setAnnouncement(JSON.parse(ev.newValue) as Announcement | null);
          } catch {
            // ignore
          }
        }
      };
      window.addEventListener('storage', onStorage);

      return () => {
        active = false;
        ch?.close();
        logsCh?.close();
        annCh?.close();
        window.removeEventListener('storage', onStorage);
      };
    }

    // Mode Supabase Cloud Real-time
    setLoading(true);
    setErrorMsg(null);
    setSyncMode('supabase');
    setRealtimeStatus('connecting');

    const client = supabase;

    async function fetchInitial() {
      const cutoffIso = new Date(Date.now() - EXPIRE_AFTER_MS).toISOString();
      await client
        .from('tasks')
        .delete()
        .eq('class_code', normalizedCode)
        .lt('deadline', cutoffIso);

      const [coursesRes, tasksRes, logsRes, annRes] = await Promise.all([
        client
          .from('courses')
          .select('*')
          .eq('class_code', normalizedCode)
          .order('day_of_week', { ascending: true })
          .order('start_time', { ascending: true }),
        client
          .from('tasks')
          .select('*')
          .eq('class_code', normalizedCode)
          .order('deadline', { ascending: true }),
        client
          .from('activity_logs')
          .select('*')
          .eq('class_code', normalizedCode)
          .order('created_at', { ascending: false })
          .limit(200),
        client
          .from('announcements')
          .select('*')
          .eq('class_code', normalizedCode)
          .maybeSingle(),
      ]);

      if (!active) return;

      if (coursesRes.error || tasksRes.error) {
        setErrorMsg(
          coursesRes.error?.message || tasksRes.error?.message || 'Gagal memuat data dari Supabase'
        );
      } else {
        let fetchedCourses = (coursesRes.data as Course[]) || [];
        if (fetchedCourses.length === 0) {
          const seed = createSampleCourses(normalizedCode).map(
            ({ id: _id, created_at: _c, ...rest }) => rest
          );
          const { data: inserted } = await client.from('courses').insert(seed).select();
          if (inserted) {
            fetchedCourses = inserted as Course[];
          }
        }
        const nowMs = Date.now();
        const fetchedTasks = ((tasksRes.data as Task[]) || []).filter(
          (t) => !isTaskExpired(t, nowMs)
        );
        setCourses(fetchedCourses);
        setTasks(fetchedTasks);
        if (!logsRes.error && logsRes.data) {
          setActivityLogs(logsRes.data as ActivityLog[]);
        }
        if (!annRes.error) {
          setAnnouncement((annRes.data as Announcement | null) ?? null);
        }
      }
      setLoading(false);
    }

    fetchInitial();

    const channel = client
      .channel(`realtime:${normalizedCode}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'courses', filter: `class_code=eq.${normalizedCode}` },
        (payload) => {
          if (!active) return;
          const item = payload.new as Course;
          setCourses((prev) => (prev.some((c) => c.id === item.id) ? prev : [...prev, item]));
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'courses', filter: `class_code=eq.${normalizedCode}` },
        (payload) => {
          if (!active) return;
          const item = payload.new as Course;
          setCourses((prev) => prev.map((c) => (c.id === item.id ? item : c)));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'courses' },
        (payload) => {
          if (!active) return;
          const oldId = (payload.old as { id?: string }).id;
          if (oldId) setCourses((prev) => prev.filter((c) => c.id !== oldId));
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'tasks', filter: `class_code=eq.${normalizedCode}` },
        (payload) => {
          if (!active) return;
          const item = payload.new as Task;
          if (!isTaskExpired(item)) {
            setTasks((prev) => (prev.some((t) => t.id === item.id) ? prev : [...prev, item]));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'tasks', filter: `class_code=eq.${normalizedCode}` },
        (payload) => {
          if (!active) return;
          const item = payload.new as Task;
          setTasks((prev) =>
            prev.some((t) => t.id === item.id)
              ? prev.map((t) => (t.id === item.id ? item : t))
              : [...prev, item]
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'tasks' },
        (payload) => {
          if (!active) return;
          const oldId = (payload.old as { id?: string }).id;
          if (oldId) setTasks((prev) => prev.filter((t) => t.id !== oldId));
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity_logs',
          filter: `class_code=eq.${normalizedCode}`,
        },
        (payload) => {
          if (!active) return;
          const item = payload.new as ActivityLog;
          setActivityLogs((prev) =>
            prev.some((l) => l.id === item.id) ? prev : [item, ...prev].slice(0, 200)
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'activity_logs' },
        (payload) => {
          if (!active) return;
          const oldId = (payload.old as { id?: string }).id;
          if (oldId) setActivityLogs((prev) => prev.filter((l) => l.id !== oldId));
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'announcements',
          filter: `class_code=eq.${normalizedCode}`,
        },
        (payload) => {
          if (!active) return;
          if (payload.eventType === 'DELETE') {
            setAnnouncement(null);
          } else {
            setAnnouncement(payload.new as Announcement);
          }
        }
      )
      .subscribe((status) => {
        if (!active) return;
        if (status === 'SUBSCRIBED') setRealtimeStatus('connected');
        else setRealtimeStatus('connecting');
      });

    return () => {
      active = false;
      client.removeChannel(channel);
    };
  }, [normalizedCode]);

  const toggleLocalDone = useCallback(
    async (taskId: string): Promise<boolean> => {
      const willBeDone = !completedIdsRef.current.has(taskId);
      setCompletedIds((prev) => {
        const next = new Set(prev);
        if (willBeDone) next.add(taskId);
        else next.delete(taskId);
        return next;
      });

      if (syncMode === 'supabase' && supabase && userId) {
        const { error } = willBeDone
          ? await supabase
              .from('user_task_completions')
              .upsert({ user_id: userId, task_id: taskId, class_code: normalizedCode })
          : await supabase
              .from('user_task_completions')
              .delete()
              .eq('user_id', userId)
              .eq('task_id', taskId);

        if (error) {
          // Kembalikan state centang jika gagal tersimpan ke database
          setCompletedIds((prev) => {
            const reverted = new Set(prev);
            if (willBeDone) reverted.delete(taskId);
            else reverted.add(taskId);
            return reverted;
          });

          if (error.code === '23503') {
            if (error.message.includes('user_id')) {
              onInvalidSession?.();
              return false;
            }
            if (error.message.includes('task_id')) {
              setTasks((prev) => prev.filter((t) => t.id !== taskId));
              return false;
            }
          }

          throw new Error(error.message);
        }
        return true;
      }

      const nextSet = new Set(completedIdsRef.current);
      if (willBeDone) nextSet.add(taskId);
      else nextSet.delete(taskId);
      saveAndBroadcast(getLocalDoneKey(normalizedCode, userId), Array.from(nextSet));
      return true;
    },
    [normalizedCode, onInvalidSession, syncMode, userId]
  );

  // CRUD Mata Kuliah
  const addCourse = useCallback(
    async (input: Omit<Course, 'id' | 'class_code' | 'created_at'>, actorName: string) => {
      if (syncMode === 'supabase' && supabase) {
        const { data, error } = await supabase
          .from('courses')
          .insert({ ...input, class_code: normalizedCode })
          .select()
          .single();
        if (error) {
          setErrorMsg(error.message);
          throw new Error(error.message);
        }
        if (data) {
          const item = data as Course;
          setCourses((prev) => (prev.some((c) => c.id === item.id) ? prev : [...prev, item]));
        }
        await pushLog(actorName, 'Tambah Jadwal', 'course', `${input.code ? `[${input.code}] ` : ''}${input.name}`);
        return;
      }

      const newCourse: Course = {
        ...input,
        id: safeUuid(),
        class_code: normalizedCode,
        created_at: new Date().toISOString(),
      };
      setCourses((prev) => {
        const next = [...prev, newCourse];
        persistLocal(next, tasks);
        return next;
      });
      await pushLog(actorName, 'Tambah Jadwal', 'course', `${input.code ? `[${input.code}] ` : ''}${input.name}`);
    },
    [normalizedCode, persistLocal, pushLog, syncMode, tasks]
  );

  const updateCourse = useCallback(
    async (
      id: string,
      input: Partial<Omit<Course, 'id' | 'class_code' | 'created_at'>>,
      actorName: string
    ) => {
      if (syncMode === 'supabase' && supabase) {
        const { data, error } = await supabase
          .from('courses')
          .update(input)
          .eq('id', id)
          .select()
          .single();
        if (error) {
          setErrorMsg(error.message);
          throw new Error(error.message);
        }
        if (data) {
          const item = data as Course;
          setCourses((prev) => prev.map((c) => (c.id === id ? item : c)));
        }
        await pushLog(actorName, 'Edit Jadwal', 'course', input.name || 'Memperbarui jadwal kuliah');
        return;
      }
      setCourses((prev) => {
        const next = prev.map((c) => (c.id === id ? { ...c, ...input } : c));
        persistLocal(next, tasks);
        return next;
      });
      await pushLog(actorName, 'Edit Jadwal', 'course', input.name || 'Memperbarui jadwal kuliah');
    },
    [persistLocal, pushLog, syncMode, tasks]
  );

  const deleteCourse = useCallback(
    async (id: string, actorName: string, courseName?: string) => {
      if (syncMode === 'supabase' && supabase) {
        const { error } = await supabase.from('courses').delete().eq('id', id);
        if (error) {
          setErrorMsg(error.message);
          throw new Error(error.message);
        }
        setCourses((prev) => prev.filter((c) => c.id !== id));
        await pushLog(actorName, 'Hapus Jadwal', 'course', courseName || id);
        return;
      }
      setCourses((prev) => {
        const next = prev.filter((c) => c.id !== id);
        persistLocal(next, tasks);
        return next;
      });
      await pushLog(actorName, 'Hapus Jadwal', 'course', courseName || id);
    },
    [persistLocal, pushLog, syncMode, tasks]
  );

  // CRUD Tugas
  const addTask = useCallback(
    async (input: Omit<Task, 'id' | 'class_code' | 'created_at'>) => {
      if (syncMode === 'supabase' && supabase) {
        const { data, error } = await supabase
          .from('tasks')
          .insert({ ...input, class_code: normalizedCode })
          .select()
          .single();
        if (error) {
          setErrorMsg(error.message);
          throw new Error(error.message);
        }
        if (data) {
          const item = data as Task;
          setTasks((prev) => (prev.some((t) => t.id === item.id) ? prev : [...prev, item]));
        }
        const actionLabel = input.is_approved === false ? 'Ajukan Tugas' : 'Tambah Tugas';
        await pushLog(
          input.created_by,
          actionLabel,
          'task',
          `${input.title}${input.course_name ? ` (${input.course_name})` : ''}`
        );
        return;
      }

      const newTask: Task = {
        ...input,
        id: safeUuid(),
        class_code: normalizedCode,
        created_at: new Date().toISOString(),
      };
      setTasks((prev) => {
        const next = [...prev, newTask];
        persistLocal(courses, next);
        return next;
      });
      const actionLabel = input.is_approved === false ? 'Ajukan Tugas' : 'Tambah Tugas';
      await pushLog(
        input.created_by,
        actionLabel,
        'task',
        `${input.title}${input.course_name ? ` (${input.course_name})` : ''}`
      );
    },
    [courses, normalizedCode, persistLocal, pushLog, syncMode]
  );

  const updateTask = useCallback(
    async (
      id: string,
      input: Partial<Omit<Task, 'id' | 'class_code' | 'created_at'>>,
      actorName: string
    ) => {
      if (syncMode === 'supabase' && supabase) {
        const { data, error } = await supabase
          .from('tasks')
          .update(input)
          .eq('id', id)
          .select()
          .single();
        if (error) {
          setErrorMsg(error.message);
          throw new Error(error.message);
        }
        if (data) {
          const item = data as Task;
          setTasks((prev) => prev.map((t) => (t.id === id ? item : t)));
        }
        await pushLog(actorName, 'Edit Tugas', 'task', input.title || 'Memperbarui detail tugas');
        return;
      }
      setTasks((prev) => {
        const next = prev.map((t) => (t.id === id ? { ...t, ...input } : t));
        persistLocal(courses, next);
        return next;
      });
      await pushLog(actorName, 'Edit Tugas', 'task', input.title || 'Memperbarui detail tugas');
    },
    [courses, persistLocal, pushLog, syncMode]
  );

  const deleteTask = useCallback(
    async (id: string, actorName: string, taskTitle?: string) => {
      if (syncMode === 'supabase' && supabase) {
        const { error } = await supabase.from('tasks').delete().eq('id', id);
        if (error) {
          setErrorMsg(error.message);
          throw new Error(error.message);
        }
        setTasks((prev) => prev.filter((t) => t.id !== id));
        await pushLog(actorName, 'Hapus Tugas', 'task', taskTitle || id);
        return;
      }
      setTasks((prev) => {
        const next = prev.filter((t) => t.id !== id);
        persistLocal(courses, next);
        return next;
      });
      await pushLog(actorName, 'Hapus Tugas', 'task', taskTitle || id);
    },
    [courses, persistLocal, pushLog, syncMode]
  );

  const approveTask = useCallback(
    async (task: Task, actorName: string) => {
      if (syncMode === 'supabase' && supabase) {
        const { data, error } = await supabase
          .from('tasks')
          .update({ is_approved: true, updated_by: actorName })
          .eq('id', task.id)
          .select()
          .single();
        if (error) {
          setErrorMsg(error.message);
          throw new Error(error.message);
        }
        if (data) {
          const item = data as Task;
          setTasks((prev) => prev.map((t) => (t.id === task.id ? item : t)));
        }
        await pushLog(actorName, 'Setujui Tugas', 'task', `${task.title} (dari ${task.created_by})`);
        return;
      }
      setTasks((prev) => {
        const next = prev.map((t) =>
          t.id === task.id ? { ...t, is_approved: true, updated_by: actorName } : t
        );
        persistLocal(courses, next);
        return next;
      });
      await pushLog(actorName, 'Setujui Tugas', 'task', `${task.title} (dari ${task.created_by})`);
    },
    [courses, persistLocal, pushLog, syncMode]
  );

  const rejectTask = useCallback(
    async (task: Task, actorName: string) => {
      if (syncMode === 'supabase' && supabase) {
        const { error } = await supabase.from('tasks').delete().eq('id', task.id);
        if (error) {
          setErrorMsg(error.message);
          throw new Error(error.message);
        }
        setTasks((prev) => prev.filter((t) => t.id !== task.id));
        await pushLog(actorName, 'Tolak Tugas', 'task', `${task.title} (dari ${task.created_by})`);
        return;
      }
      setTasks((prev) => {
        const next = prev.filter((t) => t.id !== task.id);
        persistLocal(courses, next);
        return next;
      });
      await pushLog(actorName, 'Tolak Tugas', 'task', `${task.title} (dari ${task.created_by})`);
    },
    [courses, persistLocal, pushLog, syncMode]
  );

  const saveAnnouncement = useCallback(
    async (
      input: { title: string; content: string; is_active: boolean },
      actorName: string
    ) => {
      const payload = {
        class_code: normalizedCode,
        title: input.title.trim() || 'Info Perkuliahan',
        content: input.content.trim(),
        is_active: input.is_active,
        updated_by: actorName,
        updated_at: new Date().toISOString(),
      };

      if (syncMode === 'supabase' && supabase) {
        const { data, error } = await supabase
          .from('announcements')
          .upsert(payload, { onConflict: 'class_code' })
          .select()
          .single();
        if (error) {
          setErrorMsg(error.message);
          throw new Error(error.message);
        }
        setAnnouncement(data as Announcement);
        await pushLog(
          actorName,
          'Update Pengumuman',
          'course',
          `${payload.title}${payload.is_active ? ' (Aktif)' : ' (Disembunyikan)'}`
        );
        return;
      }

      const next: Announcement = {
        id: announcement?.id || safeUuid(),
        ...payload,
      };
      saveAndBroadcast(getAnnouncementKey(normalizedCode), next);
      setAnnouncement(next);
      await pushLog(
        actorName,
        'Update Pengumuman',
        'course',
        `${payload.title}${payload.is_active ? ' (Aktif)' : ' (Disembunyikan)'}`
      );
    },
    [announcement?.id, normalizedCode, pushLog, syncMode]
  );

  return {
    courses,
    tasks,
    activityLogs,
    announcement,
    completedIds,
    loading,
    syncMode,
    realtimeStatus,
    errorMsg,
    clearError: () => setErrorMsg(null),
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
  };
}
