import { recordActivity } from './activity';
import { isSupabaseConfigured, supabase } from './supabase';
import { safeUuid } from './uuid';
import type { AuthUser, UserRole } from '../types';

const SESSION_KEY = 'kuliah_sync_session_v1';
const LOCAL_USERS_KEY = 'kuliah_sync_users_v1';

interface StoredUserRecord extends AuthUser {
  password_hash: string;
}

function toHex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const pairs = hex.match(/.{1,2}/g) || [];
  return new Uint8Array(pairs.map((p) => parseInt(p, 16)));
}

async function derivePbkdf2Hex(password: string, salt: Uint8Array): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return toHex(bits);
}

/** Hash password menggunakan PBKDF2-SHA256 dengan salt acak 16 byte */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hashHex = await derivePbkdf2Hex(password, salt);
  return `${toHex(salt)}:${hashHex}`;
}

/** Verifikasi password terhadap hash tersimpan */
export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const [saltHex, hashHex] = storedHash.split(':');
  if (!saltHex || !hashHex) return false;
  return (await derivePbkdf2Hex(password, fromHex(saltHex))) === hashHex;
}

export const PRIMARY_ADMIN_NAME = 'Muhammad Arifin Ikhsan';

export function isPrimaryAdmin(
  userOrName: { name: string } | string | null | undefined
): boolean {
  if (!userOrName) return false;
  const name = typeof userOrName === 'string' ? userOrName : userOrName.name;
  return name.trim().toLowerCase() === PRIMARY_ADMIN_NAME.toLowerCase();
}

function readLocalUsers(): StoredUserRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredUserRecord[];
    return parsed.map((u) => ({
      ...u,
      role: isPrimaryAdmin(u.name) ? 'admin' : u.role || 'member',
    }));
  } catch {
    return [];
  }
}

export function getStoredSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    return {
      ...parsed,
      role: isPrimaryAdmin(parsed.name) ? 'admin' : parsed.role || 'member',
    };
  } catch {
    return null;
  }
}

export function saveSession(user: AuthUser | null): void {
  if (user) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

/**
 * Memvalidasi sesi tersimpan terhadap database/storage agar ID & role selalu valid
 * (mencegah error foreign key jika akun dihapus atau dibuat ulang).
 */
export async function validateSession(session: AuthUser): Promise<AuthUser | null> {
  if (isSupabaseConfigured && supabase) {
    const byId = await supabase
      .from('app_users')
      .select('id, name, role, created_at')
      .eq('id', session.id)
      .maybeSingle();

    if (byId.error) {
      // Gangguan jaringan sementara: pertahankan sesi lokal agar tidak tiba-tiba logout
      return session;
    }

    let row = byId.data;
    if (!row) {
      // Coba cocokkan berdasarkan nama (jika sesi lama dari mode lokal / akun dibuat ulang)
      const byName = await supabase
        .from('app_users')
        .select('id, name, role, created_at')
        .ilike('name', session.name.trim())
        .maybeSingle();
      if (byName.error) return session;
      row = byName.data;
    }

    if (!row) {
      saveSession(null);
      return null;
    }

    const synced: AuthUser = {
      id: row.id as string,
      name: row.name as string,
      role: isPrimaryAdmin(row.name as string)
        ? 'admin'
        : ((row.role as UserRole) || 'member'),
      created_at: row.created_at as string,
    };
    saveSession(synced);
    return synced;
  }

  const users = readLocalUsers();
  const found =
    users.find((u) => u.id === session.id) ||
    users.find((u) => u.name.toLowerCase() === session.name.trim().toLowerCase());

  if (!found) {
    saveSession(null);
    return null;
  }

  const synced: AuthUser = {
    id: found.id,
    name: found.name,
    role: isPrimaryAdmin(found.name) ? 'admin' : found.role || 'member',
    created_at: found.created_at,
  };
  saveSession(synced);
  return synced;
}

export async function registerAccount(
  rawName: string,
  password: string,
  classCode = 'SEMESTER-5'
): Promise<AuthUser> {
  const name = rawName.trim();
  if (name.length < 2) {
    throw new Error('Nama minimal 2 karakter.');
  }
  if (password.length < 4) {
    throw new Error('Password minimal 4 karakter.');
  }

  const passwordHash = await hashPassword(password);

  if (isSupabaseConfigured && supabase) {
    const existing = await supabase
      .from('app_users')
      .select('id')
      .ilike('name', name)
      .maybeSingle();

    if (existing.data) {
      throw new Error('Nama akun sudah terdaftar. Silakan masuk (login).');
    }

    // Hanya akun "Muhammad Arifin Ikhsan" yang otomatis menjadi Akun Utama (admin)
    const role: UserRole = isPrimaryAdmin(name) ? 'admin' : 'member';

    const { data, error } = await supabase
      .from('app_users')
      .insert({ name, password_hash: passwordHash, role })
      .select('id, name, role, created_at')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new Error('Nama akun sudah terdaftar. Silakan masuk (login).');
      }
      throw new Error(error.message);
    }

    const user = data as AuthUser;
    saveSession(user);
    await recordActivity({
      classCode,
      actorName: user.name,
      action: 'Daftar Akun',
      targetType: 'auth',
      detail: `Mendaftar sebagai ${user.role === 'admin' ? 'Akun Utama (Admin)' : 'Anggota Kelas'}`,
    });
    return user;
  }

  const users = readLocalUsers();
  if (users.some((u) => u.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('Nama akun sudah terdaftar. Silakan masuk (login).');
  }

  const role: UserRole = isPrimaryAdmin(name) ? 'admin' : 'member';
  const newRecord: StoredUserRecord = {
    id: safeUuid(),
    name,
    role,
    password_hash: passwordHash,
    created_at: new Date().toISOString(),
  };
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify([...users, newRecord]));

  const user: AuthUser = {
    id: newRecord.id,
    name: newRecord.name,
    role: newRecord.role,
    created_at: newRecord.created_at,
  };
  saveSession(user);
  await recordActivity({
    classCode,
    actorName: user.name,
    action: 'Daftar Akun',
    targetType: 'auth',
    detail: `Mendaftar sebagai ${user.role === 'admin' ? 'Akun Utama (Admin)' : 'Anggota Kelas'}`,
  });
  return user;
}

export async function loginAccount(
  rawName: string,
  password: string,
  classCode = 'SEMESTER-5'
): Promise<AuthUser> {
  const name = rawName.trim();
  if (!name || !password) {
    throw new Error('Nama dan password wajib diisi.');
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('app_users')
      .select('id, name, role, password_hash, created_at')
      .ilike('name', name)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) {
      throw new Error('Akun tidak ditemukan. Silakan daftar terlebih dahulu.');
    }

    const valid = await verifyPassword(password, data.password_hash as string);
    if (!valid) {
      throw new Error('Password salah.');
    }

    const user: AuthUser = {
      id: data.id as string,
      name: data.name as string,
      role: isPrimaryAdmin(data.name as string)
        ? 'admin'
        : ((data.role as UserRole) || 'member'),
      created_at: data.created_at as string,
    };
    saveSession(user);
    await recordActivity({
      classCode,
      actorName: user.name,
      action: 'Login',
      targetType: 'auth',
      detail: 'Masuk ke aplikasi',
    });
    return user;
  }

  const users = readLocalUsers();
  const found = users.find((u) => u.name.toLowerCase() === name.toLowerCase());
  if (!found) {
    throw new Error('Akun tidak ditemukan. Silakan daftar terlebih dahulu.');
  }

  const valid = await verifyPassword(password, found.password_hash);
  if (!valid) {
    throw new Error('Password salah.');
  }

  const user: AuthUser = {
    id: found.id,
    name: found.name,
    role: isPrimaryAdmin(found.name) ? 'admin' : found.role || 'member',
    created_at: found.created_at,
  };
  saveSession(user);
  await recordActivity({
    classCode,
    actorName: user.name,
    action: 'Login',
    targetType: 'auth',
    detail: 'Masuk ke aplikasi',
  });
  return user;
}

export async function listAccounts(): Promise<AuthUser[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('app_users')
      .select('id, name, role, created_at')
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data as AuthUser[]) || [];
  }

  return readLocalUsers().map(({ id, name, role, created_at }) => ({
    id,
    name,
    role,
    created_at,
  }));
}

export async function updateAccountRole(
  userId: string,
  role: UserRole
): Promise<void> {
  if (!isPrimaryAdmin(getStoredSession())) {
    throw new Error(`Hanya ${PRIMARY_ADMIN_NAME} yang dapat mengubah role akun.`);
  }

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('app_users')
      .update({ role })
      .eq('id', userId);
    if (error) throw new Error(error.message);
    return;
  }

  const users = readLocalUsers();
  const next = users.map((u) => (u.id === userId ? { ...u, role } : u));
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(next));
}

export async function deleteAccount(userId: string): Promise<void> {
  if (!isPrimaryAdmin(getStoredSession())) {
    throw new Error(`Hanya ${PRIMARY_ADMIN_NAME} yang dapat menghapus akun.`);
  }

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('app_users').delete().eq('id', userId);
    if (error) throw new Error(error.message);
    return;
  }

  const users = readLocalUsers().filter((u) => u.id !== userId);
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

export async function changeOwnPassword(
  userId: string,
  oldPassword: string,
  newPassword: string
): Promise<void> {
  if (newPassword.length < 4) {
    throw new Error('Password baru minimal 4 karakter.');
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('app_users')
      .select('password_hash')
      .eq('id', userId)
      .single();
    if (error || !data) throw new Error('Akun tidak ditemukan.');

    const valid = await verifyPassword(oldPassword, data.password_hash as string);
    if (!valid) throw new Error('Password lama salah.');

    const nextHash = await hashPassword(newPassword);
    const { error: updError } = await supabase
      .from('app_users')
      .update({ password_hash: nextHash })
      .eq('id', userId);
    if (updError) throw new Error(updError.message);
    return;
  }

  const users = readLocalUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) throw new Error('Akun tidak ditemukan.');

  const valid = await verifyPassword(oldPassword, target.password_hash);
  if (!valid) throw new Error('Password lama salah.');

  const nextHash = await hashPassword(newPassword);
  const next = users.map((u) =>
    u.id === userId ? { ...u, password_hash: nextHash } : u
  );
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(next));
}

export async function resetUserPasswordByAdmin(
  userId: string,
  newPassword: string
): Promise<void> {
  if (!isPrimaryAdmin(getStoredSession())) {
    throw new Error(`Hanya ${PRIMARY_ADMIN_NAME} yang dapat mereset password akun.`);
  }
  if (newPassword.length < 4) {
    throw new Error('Password baru minimal 4 karakter.');
  }

  const nextHash = await hashPassword(newPassword);

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('app_users')
      .update({ password_hash: nextHash })
      .eq('id', userId);
    if (error) throw new Error(error.message);
    return;
  }

  const users = readLocalUsers();
  const next = users.map((u) =>
    u.id === userId ? { ...u, password_hash: nextHash } : u
  );
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(next));
}
