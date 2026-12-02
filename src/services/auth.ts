import {
  clearSnapshotCache,
  createFreshSnapshot,
  deleteLegacySnapshot,
  deleteUserSnapshot,
  readKv,
  readLegacySnapshot,
  readUserSnapshot,
  setActiveStorageUser,
  tryImportFromCloud,
  updateLocalSnapshot,
  writeKv,
  writeUserSnapshot
} from './localStore';

const AUTH_REGISTRY_KEY = 'auth_registry';

interface AuthUser {
  username: string;
  displayName: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

interface AuthRegistry {
  users: AuthUser[];
  currentUsername: string | null;
}

export interface PublicUser {
  username: string;
  displayName: string;
  email: string;
  createdAt: string;
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

function toPublicUser(u: AuthUser): PublicUser {
  return {
    username: u.username,
    displayName: u.displayName,
    email: u.email,
    createdAt: u.createdAt
  };
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic FNV-1a mix for non-secure HTTP contexts
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

async function readRegistry(): Promise<AuthRegistry | null> {
  return readKv<AuthRegistry>(AUTH_REGISTRY_KEY);
}

async function writeRegistry(registry: AuthRegistry): Promise<void> {
  await writeKv(AUTH_REGISTRY_KEY, registry);
}

export const authService = {
  async init(): Promise<PublicUser | null> {
    let registry = await readRegistry();
    if (!registry) {
      const legacy = await readLegacySnapshot();
      let initialSnap = legacy;
      if (!initialSnap) {
        const cloudBase = import.meta.env.VITE_API_BASE_URL || '/api';
        initialSnap = (await tryImportFromCloud(cloudBase)) ?? createFreshSnapshot();
      }

      const salt = generateSalt();
      const passwordHash = await hashPassword('12345678', salt);
      const defaultUser: AuthUser = {
        username: 'vishnu2044',
        displayName: initialSnap.profile?.display_name || 'Vishnu',
        email: '',
        passwordHash,
        salt,
        createdAt: new Date().toISOString()
      };

      await writeUserSnapshot('vishnu2044', initialSnap);
      if (legacy) {
        await deleteLegacySnapshot();
      }

      registry = {
        users: [defaultUser],
        currentUsername: null
      };
      await writeRegistry(registry);
    }

    if (registry.currentUsername) {
      const active = registry.users.find((u) => u.username === normalizeUsername(registry!.currentUsername!));
      if (active) {
        setActiveStorageUser(active.username);
        return toPublicUser(active);
      }
      registry.currentUsername = null;
      await writeRegistry(registry);
    }

    setActiveStorageUser(null);
    return null;
  },

  async login(username: string, password: string): Promise<PublicUser> {
    const norm = normalizeUsername(username);
    if (!norm || !password) {
      throw new Error('Please enter both username and password.');
    }
    const registry = await readRegistry();
    if (!registry) {
      throw new Error('Auth storage not initialized.');
    }
    const user = registry.users.find((u) => u.username === norm);
    if (!user) {
      throw new Error('Invalid username or password.');
    }
    const hash = await hashPassword(password, user.salt);
    if (hash !== user.passwordHash) {
      throw new Error('Invalid username or password.');
    }

    registry.currentUsername = user.username;
    await writeRegistry(registry);
    setActiveStorageUser(user.username);
    clearSnapshotCache();
    return toPublicUser(user);
  },

  async signup(input: {
    username: string;
    displayName: string;
    email?: string;
    password: string;
  }): Promise<PublicUser> {
    const norm = normalizeUsername(input.username);
    if (!/^[a-z0-9_]{3,24}$/.test(norm)) {
      throw new Error('Username must be 3-24 characters using letters, numbers, or underscores.');
    }
    if (!input.displayName.trim()) {
      throw new Error('Please enter your display name.');
    }
    if (input.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    const registry = (await readRegistry()) ?? { users: [], currentUsername: null };
    if (registry.users.some((u) => u.username === norm)) {
      throw new Error('This username is already taken.');
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(input.password, salt);
    const newUser: AuthUser = {
      username: norm,
      displayName: input.displayName.trim(),
      email: (input.email ?? '').trim(),
      passwordHash,
      salt,
      createdAt: new Date().toISOString()
    };

    const freshSnap = createFreshSnapshot();
    await writeUserSnapshot(norm, freshSnap);

    registry.users.push(newUser);
    registry.currentUsername = norm;
    await writeRegistry(registry);
    setActiveStorageUser(norm);
    clearSnapshotCache();
    return toPublicUser(newUser);
  },

  async logout(): Promise<void> {
    const registry = await readRegistry();
    if (registry) {
      registry.currentUsername = null;
      await writeRegistry(registry);
    }
    setActiveStorageUser(null);
    clearSnapshotCache();
  },

  async updateAccountDetails(
    currentUsername: string,
    updates: { newUsername?: string; displayName: string; email: string }
  ): Promise<PublicUser> {
    const oldNorm = normalizeUsername(currentUsername);
    const newNorm = normalizeUsername(updates.newUsername ?? currentUsername);
    if (!/^[a-z0-9_]{3,24}$/.test(newNorm)) {
      throw new Error('Username must be 3-24 characters using letters, numbers, or underscores.');
    }
    if (!updates.displayName.trim()) {
      throw new Error('Display name cannot be empty.');
    }

    const registry = await readRegistry();
    if (!registry) throw new Error('Auth storage not initialized.');

    const idx = registry.users.findIndex((u) => u.username === oldNorm);
    if (idx === -1) throw new Error('Account not found.');

    if (newNorm !== oldNorm && registry.users.some((u) => u.username === newNorm)) {
      throw new Error('This username is already taken.');
    }

    if (newNorm !== oldNorm) {
      const snap = (await readUserSnapshot(oldNorm)) ?? createFreshSnapshot();
      await writeUserSnapshot(newNorm, snap);
      await deleteUserSnapshot(oldNorm);
    }

    const updatedUser: AuthUser = {
      ...registry.users[idx],
      username: newNorm,
      displayName: updates.displayName.trim(),
      email: updates.email.trim()
    };
    registry.users[idx] = updatedUser;
    if (registry.currentUsername === oldNorm) {
      registry.currentUsername = newNorm;
    }
    await writeRegistry(registry);
    setActiveStorageUser(newNorm);
    clearSnapshotCache();

    // Keep profile display_name in sync if profile exists
    await updateLocalSnapshot((snap) => {
      if (snap.profile) {
        snap.profile = { ...snap.profile, display_name: updatedUser.displayName };
      }
    });

    return toPublicUser(updatedUser);
  },

  async changePassword(
    username: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const norm = normalizeUsername(username);
    if (!currentPassword) {
      throw new Error('Please enter your current password.');
    }
    if (newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }

    const registry = await readRegistry();
    if (!registry) throw new Error('Auth storage not initialized.');

    const idx = registry.users.findIndex((u) => u.username === norm);
    if (idx === -1) throw new Error('Account not found.');

    const user = registry.users[idx];
    const currentHash = await hashPassword(currentPassword, user.salt);
    if (currentHash !== user.passwordHash) {
      throw new Error('Current password is incorrect.');
    }

    const newSalt = generateSalt();
    const newHash = await hashPassword(newPassword, newSalt);
    registry.users[idx] = {
      ...user,
      salt: newSalt,
      passwordHash: newHash
    };
    await writeRegistry(registry);
  }
};
