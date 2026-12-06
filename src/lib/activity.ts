import { isSupabaseConfigured, supabase } from './supabase';
import { safeUuid } from './uuid';
import type { ActivityLog } from '../types';

const LOCAL_LOGS_PREFIX = 'kuliah_sync_logs_v1';

export function getLogsKey(classCode: string): string {
  return `${LOCAL_LOGS_PREFIX}:${classCode.toUpperCase()}`;
}

export function readLocalActivityLogs(classCode: string): ActivityLog[] {
  try {
    const raw = localStorage.getItem(getLogsKey(classCode));
    return raw ? (JSON.parse(raw) as ActivityLog[]) : [];
  } catch {
    return [];
  }
}

export async function recordActivity(input: {
  classCode: string;
  actorName: string;
  action: string;
  targetType: ActivityLog['target_type'];
  detail: string;
}): Promise<ActivityLog | null> {
  const normalizedCode = (input.classCode.trim() || 'SEMESTER-5').toUpperCase();

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('activity_logs')
      .insert({
        class_code: normalizedCode,
        actor_name: input.actorName,
        action: input.action,
        target_type: input.targetType,
        detail: input.detail,
      })
      .select()
      .single();

    if (error) return null;
    return data as ActivityLog;
  }

  const entry: ActivityLog = {
    id: safeUuid(),
    class_code: normalizedCode,
    actor_name: input.actorName,
    action: input.action,
    target_type: input.targetType,
    detail: input.detail,
    created_at: new Date().toISOString(),
  };

  const existing = readLocalActivityLogs(normalizedCode);
  const next = [entry, ...existing].slice(0, 200);
  const key = getLogsKey(normalizedCode);
  localStorage.setItem(key, JSON.stringify(next));

  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(key);
    ch.postMessage(next);
    ch.close();
  }

  return entry;
}

export async function clearAllActivityLogs(classCode: string): Promise<void> {
  const normalizedCode = (classCode.trim() || 'SEMESTER-5').toUpperCase();

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('activity_logs')
      .delete()
      .eq('class_code', normalizedCode);
    if (error) throw new Error(error.message);
    return;
  }

  const key = getLogsKey(normalizedCode);
  localStorage.setItem(key, JSON.stringify([]));
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(key);
    ch.postMessage([]);
    ch.close();
  }
}
