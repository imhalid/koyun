import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef } from 'react';
import { Alert, Linking, Platform, Text, View } from 'react-native';
import { BackupError, createBackup, parseBackup, restoreBackup, type Backup } from '../lib/backup';
import { getAllTags, todayISO } from '../lib/db';
import { useI18n } from '../lib/i18n';
import { makeStyles, T, useTheme } from '../lib/theme';
import { Group, GroupItem, IconChip, SectionHeader } from './ui';

const PRIVACY_URL = 'https://koyun.halid.dev/gizlilik';

/** Far above any real herd; keeps a wrongly picked video out of memory. */
const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

/** Settings sections about the records themselves: backup, restore and the privacy policy. */
export function DataSettings() {
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const busy = useRef(false);

  /** One job at a time; anything unexpected ends in a message, not a crash. */
  const run = async (job: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await job();
    } catch (e) {
      const reason = e instanceof BackupError ? e.reason : null;
      Alert.alert(
        reason === 'invalid'
          ? t('settings.backupInvalid')
          : reason === 'newer'
            ? t('settings.backupNewer')
            : t('settings.backupFailed'),
      );
    } finally {
      busy.current = false;
    }
  };

  const save = () =>
    run(async () => {
      const backup = await createBackup(db);
      if (backup.animals.length === 0) return Alert.alert(t('settings.backupEmpty'));
      const file = new File(Paths.cache, `koyun-yedek-${todayISO()}.json`);
      file.create({ overwrite: true });
      await file.write(JSON.stringify(backup));
      // iOS reads the type from the file name and would append a second extension
      await Sharing.shareAsync(file.uri, Platform.OS === 'android' ? { mimeType: 'application/json' } : undefined);
    });

  const apply = (backup: Backup) =>
    run(async () => {
      await restoreBackup(db, backup);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(t('settings.restoreDone', { count: backup.animals.length }));
    });

  const restore = () =>
    run(async () => {
      // any type: apps that pass the file along often drop its JSON type
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (picked.canceled) return;
      const { uri, size } = picked.assets[0];
      if (size && size > MAX_BACKUP_BYTES) throw new BackupError('invalid', 'too large');
      const backup = parseBackup(await new File(uri).text());

      const current = (await getAllTags(db)).length;
      Alert.alert(
        t('settings.restoreTitle'),
        t(current > 0 ? 'settings.restoreReplace' : 'settings.restoreText', { current, count: backup.animals.length }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('settings.restore'),
            style: current > 0 ? 'destructive' : 'default',
            onPress: () => apply(backup),
          },
        ],
      );
    });

  return (
    <>
      <SectionHeader title={t('settings.backup')} />
      <Group>
        <Row index={0} count={2} icon="share-outline" title={t('settings.backupSave')} hint={t('settings.backupSaveHint')} onPress={save} />
        <Row index={1} count={2} icon="download-outline" title={t('settings.backupRestore')} hint={t('settings.backupRestoreHint')} onPress={restore} />
      </Group>

      <SectionHeader title={t('settings.about')} />
      <Row
        index={0}
        count={1}
        icon="shield-checkmark-outline"
        title={t('settings.privacy')}
        onPress={() => Linking.openURL(`${PRIVACY_URL}?lang=${lang}`).catch(() => {})}
      />
    </>
  );
}

function Row({
  index,
  count,
  icon,
  title,
  hint,
  onPress,
}: {
  index: number;
  count: number;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  hint?: string;
  onPress: () => void;
}) {
  const s = useStyles();
  const { colors: c } = useTheme();
  return (
    <GroupItem index={index} count={count} onPress={onPress}>
      <IconChip icon={icon} accent={c.neutral} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.title}>{title}</Text>
        {hint ? <Text style={s.hint}>{hint}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={c.outline} />
    </GroupItem>
  );
}

const useStyles = makeStyles((c) => ({
  title: { ...T.titleMedium, fontWeight: '700', color: c.text },
  hint: { ...T.bodyMedium, color: c.sub },
}));
