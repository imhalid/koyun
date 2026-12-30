import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef } from 'react';
import { Alert, Platform } from 'react-native';
import { BackupError, createBackup, parseBackup, type Backup } from './backup';
import { todayISO } from './db';
import { useI18n } from './i18n';

/** Far above any real herd; keeps a wrongly picked video out of memory. */
const MAX_BYTES = 50 * 1024 * 1024;

// ---------- out ----------

/**
 * JSON inside, but with our own ending: iPhones show a .json file as raw text
 * instead of opening the app. Both endings can be opened (see app.json).
 */
const EXTENSION = 'koyun';

/** Writes all records to one file and hands it to the app the user picks. */
export function useShareBackup() {
  const db = useSQLiteContext();
  const { t } = useI18n();
  const busy = useRef(false);

  return useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const backup = await createBackup(db);
      if (backup.animals.length === 0) return Alert.alert(t('settings.backupEmpty'));
      const file = new File(Paths.cache, `koyun-takip-${todayISO()}.${EXTENSION}`);
      file.create({ overwrite: true });
      await file.write(JSON.stringify(backup));
      // iOS reads the type from the file name and would append a second extension
      await Sharing.shareAsync(file.uri, Platform.OS === 'android' ? { mimeType: 'application/octet-stream' } : undefined);
    } catch {
      Alert.alert(t('settings.backupFailed'));
    } finally {
      busy.current = false;
    }
  }, [db, t]);
}

// ---------- in ----------

/** tap: opened from another app; pick: chosen in Settings. */
type IncomingFile = { uri: string; from: 'tap' | 'pick' };

let incoming: IncomingFile | null = null;

/**
 * Remembers the file and returns the route that shows it. The address stays out
 * of the route itself: the router decodes its parameters twice, which breaks
 * Android's file addresses.
 */
export function openFileRoute(file: IncomingFile) {
  incoming = file;
  return { pathname: '/open', params: { at: String(Date.now()) } } as const;
}

export const incomingFile = () => incoming;

/** Throws a BackupError when it is not one of our files. */
export async function readBackup(uri: string): Promise<Backup> {
  const file = new File(uri);
  if (file.size > MAX_BYTES) throw new BackupError('invalid', 'too large');
  const text = await file.text();
  // iOS puts a copy of every opened file into the app's documents and leaves it there
  if (uri.includes('/Documents/Inbox/')) file.delete();
  return parseBackup(text);
}
