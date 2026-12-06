-- Jalankan SQL ini di Supabase SQL Editor untuk mengaktifkan database, role admin, histori aktivitas, & sinkronisasi real-time.

create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  password_hash text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  class_code text not null default 'SEMESTER-5',
  name text not null,
  code text default '',
  lecturer text default '',
  contact text default '',
  room text default '',
  location_note text default '',
  day_of_week int not null check (day_of_week between 1 and 6), -- 1 = Senin, 6 = Sabtu
  start_time text not null, -- Format "HH:MM"
  end_time text not null,   -- Format "HH:MM"
  color text not null default 'indigo',
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  class_code text not null default 'SEMESTER-5',
  title text not null,
  course_name text not null default '',
  deadline timestamptz not null,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  notes text default '',
  created_by text not null default 'Mahasiswa',
  updated_by text not null default 'Mahasiswa',
  is_approved boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  class_code text not null default 'SEMESTER-5',
  actor_name text not null,
  action text not null,
  target_type text not null check (target_type in ('auth', 'task', 'course', 'user')),
  detail text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  class_code text not null unique,
  title text not null default 'Info Perkuliahan',
  content text not null default '',
  is_active boolean not null default true,
  updated_by text not null default 'Muhammad Arifin Ikhsan',
  updated_at timestamptz not null default now()
);

create table if not exists public.user_task_completions (
  user_id uuid not null references public.app_users(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  class_code text not null default 'SEMESTER-5',
  completed_at timestamptz not null default now(),
  primary key (user_id, task_id)
);

-- Fungsi pembersihan otomatis tugas yang sudah melewati deadline > 3 hari
create or replace function public.cleanup_expired_tasks()
returns void
language sql
security definer
as $$
  delete from public.tasks
  where deadline < (now() - interval '3 days');
$$;

-- Aktifkan Row Level Security (RLS)
alter table public.app_users enable row level security;
alter table public.courses enable row level security;
alter table public.tasks enable row level security;
alter table public.activity_logs enable row level security;
alter table public.announcements enable row level security;
alter table public.user_task_completions enable row level security;

create policy "Public read users" on public.app_users for select using (true);
create policy "Public insert users" on public.app_users for insert with check (true);
create policy "Public update users" on public.app_users for update using (true);
create policy "Public delete users" on public.app_users for delete using (true);

create policy "Public read courses" on public.courses for select using (true);
create policy "Public insert courses" on public.courses for insert with check (true);
create policy "Public update courses" on public.courses for update using (true);
create policy "Public delete courses" on public.courses for delete using (true);

create policy "Public read tasks" on public.tasks for select using (true);
create policy "Public insert tasks" on public.tasks for insert with check (true);
create policy "Public update tasks" on public.tasks for update using (true);
create policy "Public delete tasks" on public.tasks for delete using (true);

create policy "Public read logs" on public.activity_logs for select using (true);
create policy "Public insert logs" on public.activity_logs for insert with check (true);
create policy "Public delete logs" on public.activity_logs for delete using (true);

create policy "Public read announcements" on public.announcements for select using (true);
create policy "Public insert announcements" on public.announcements for insert with check (true);
create policy "Public update announcements" on public.announcements for update using (true);
create policy "Public delete announcements" on public.announcements for delete using (true);

create policy "Public read completions" on public.user_task_completions for select using (true);
create policy "Public insert completions" on public.user_task_completions for insert with check (true);
create policy "Public delete completions" on public.user_task_completions for delete using (true);

-- Izin akses API untuk role anon & authenticated
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;

-- Aktifkan Realtime pada tabel jadwal, tugas, histori, pengumuman, & ceklis per akun
alter publication supabase_realtime add table public.courses;
alter publication supabase_realtime add table public.tasks;
alter publication supabase_realtime add table public.activity_logs;
alter publication supabase_realtime add table public.announcements;
alter publication supabase_realtime add table public.user_task_completions;
