import { RecentFileRecord, UserSettings, WorkflowDefinition } from '../types/omniforge';

const DB_NAME = 'omniforge-local-db';
const DB_VERSION = 1;
const SETTINGS_KEY = 'omniforge_settings_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  density: 'comfortable',
  locale: 'en',
  sidebarCollapsed: false,
  rememberRecentFiles: true,
  keepFileCopies: false,
  allowRemoteMarkdownImages: false,
  byokEndpoint: '',
  byokModel: '',
};

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('favorites')) db.createObjectStore('favorites', { keyPath: 'slug' });
      if (!db.objectStoreNames.contains('recentTools')) db.createObjectStore('recentTools', { keyPath: 'slug' });
      if (!db.objectStoreNames.contains('recentFiles')) db.createObjectStore('recentFiles', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('fileBlobs')) db.createObjectStore('fileBlobs', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('workflows')) db.createObjectStore('workflows', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback silently
  }
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function getFavorites(): Promise<string[]> {
  const rows = await idbGetAll<{ slug: string; addedAt: number }>('favorites');
  return rows.sort((a, b) => b.addedAt - a.addedAt).map((r) => r.slug);
}

export async function toggleFavorite(slug: string, currentlyFav: boolean): Promise<string[]> {
  if (currentlyFav) {
    await idbDelete('favorites', slug);
  } else {
    await idbPut('favorites', { slug, addedAt: Date.now() });
  }
  return getFavorites();
}

export async function recordRecentTool(slug: string): Promise<void> {
  await idbPut('recentTools', { slug, visitedAt: Date.now() });
}

export async function getRecentTools(limit = 16): Promise<string[]> {
  const rows = await idbGetAll<{ slug: string; visitedAt: number }>('recentTools');
  return rows
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, limit)
    .map((r) => r.slug);
}

async function makeImageThumbnail(file: File): Promise<string | undefined> {
  if (!file.type.startsWith('image/')) return undefined;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const max = 96;
        const scale = Math.min(max / img.width, max / img.height, 1);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/webp', 0.7));
      } catch {
        resolve(undefined);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(undefined);
    };
    img.src = url;
  });
}

export async function recordRecentFile(
  file: File,
  lastToolSlug: string | undefined,
  settings: UserSettings
): Promise<RecentFileRecord[]> {
  if (!settings.rememberRecentFiles) return getRecentFiles();
  const id = `${file.name}::${file.size}`;
  const thumbnailDataUrl = await makeImageThumbnail(file);
  const canKeepCopy = settings.keepFileCopies && file.size <= 25 * 1024 * 1024;
  const record: RecentFileRecord = {
    id,
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    lastToolSlug,
    thumbnailDataUrl,
    updatedAt: Date.now(),
    hasLocalCopy: canKeepCopy,
  };
  await idbPut('recentFiles', record);
  if (canKeepCopy) {
    await idbPut('fileBlobs', { id, blob: file, name: file.name, type: file.type });
  }
  return getRecentFiles();
}

export async function getRecentFiles(): Promise<RecentFileRecord[]> {
  const rows = await idbGetAll<RecentFileRecord>('recentFiles');
  return rows.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 30);
}

export async function getStoredFileCopy(id: string): Promise<File | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction('fileBlobs', 'readonly');
      const req = tx.objectStore('fileBlobs').get(id);
      req.onsuccess = () => {
        const res = req.result as { blob: Blob; name: string; type: string } | undefined;
        if (!res) resolve(null);
        else resolve(new File([res.blob], res.name, { type: res.type }));
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function clearRecentFiles(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(['recentFiles', 'fileBlobs'], 'readwrite');
      tx.objectStore('recentFiles').clear();
      tx.objectStore('fileBlobs').clear();
      tx.oncomplete = () => resolve();
    });
  } catch {
    // ignore
  }
}

export async function getSavedWorkflows(): Promise<WorkflowDefinition[]> {
  const rows = await idbGetAll<WorkflowDefinition>('workflows');
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveWorkflow(wf: WorkflowDefinition): Promise<WorkflowDefinition[]> {
  await idbPut('workflows', { ...wf, updatedAt: Date.now() });
  return getSavedWorkflows();
}

export async function deleteWorkflow(id: string): Promise<WorkflowDefinition[]> {
  await idbDelete('workflows', id);
  return getSavedWorkflows();
}

export async function getStorageUsage(): Promise<{ usageBytes: number; quotaBytes: number }> {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      return {
        usageBytes: est.usage ?? 0,
        quotaBytes: est.quota ?? 0,
      };
    }
  } catch {
    // ignore
  }
  return { usageBytes: 0, quotaBytes: 0 };
}

export async function eraseAllLocalData(): Promise<void> {
  try {
    localStorage.removeItem(SETTINGS_KEY);
  } catch {
    // ignore
  }
  try {
    const db = await openDB();
    const stores = Array.from(db.objectStoreNames);
    if (stores.length > 0) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(stores, 'readwrite');
        for (const s of stores) tx.objectStore(s).clear();
        tx.oncomplete = () => resolve();
      });
    }
  } catch {
    // ignore
  }
}
