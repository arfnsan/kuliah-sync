export type CourseColor = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';

export type TaskPriority = 'low' | 'medium' | 'high';

export type UserRole = 'admin' | 'member';

export interface AuthUser {
  id: string;
  name: string;
  role: UserRole;
  created_at: string;
}

export interface Course {
  id: string;
  class_code: string;
  name: string;
  code: string;
  lecturer: string;
  contact: string;
  room: string;
  location_note: string;
  day_of_week: number; // 1 = Senin ... 6 = Sabtu
  start_time: string;  // "HH:MM"
  end_time: string;    // "HH:MM"
  color: CourseColor;
  created_at: string;
}

export interface Task {
  id: string;
  class_code: string;
  title: string;
  course_name: string;
  deadline: string; // ISO string
  priority: TaskPriority;
  notes: string;
  created_by: string;
  updated_by: string;
  is_approved?: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  class_code: string;
  actor_name: string;
  action: string;
  target_type: 'auth' | 'task' | 'course' | 'user';
  detail: string;
  created_at: string;
}

export interface Announcement {
  id: string;
  class_code: string;
  title: string;
  content: string;
  is_active: boolean;
  updated_by: string;
  updated_at: string;
}

export type SyncMode = 'supabase' | 'local';
