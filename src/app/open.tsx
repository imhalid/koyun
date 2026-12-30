import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReceiveDone, type ReceiveResult } from '../components/Receive';
import { Button } from '../components/ui';
import { BackupError, mergeBackup, restoreBackup, type Backup } from '../lib/backup';
import { incomingFile, readBackup } from '../lib/backupFile';
import { getAllTags } from '../lib/db';
import { useI18n } from '../lib/i18n';
import { CONTENT, makeStyles, T, useTheme } from '../lib/theme';

const herd = () => router.dismissTo('/');

/** A records file opened from another app, or picked in Settings. */
export default function OpenScreen() {
  const { at } = useLocalSearchParams<{ at: string }>();
  // another file may be opened while this screen is up
  return <OpenedFile key={at} />;
}

function OpenedFile() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { colors: c } = useTheme();
  const s = useStyles();
  const [file] = useState(incomingFile);
  const [found, setFound] = useState<{ backup: Backup; own: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<ReceiveResult | null>(null);

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        if (!file) throw new Error('no file');
        const backup = await readBackup(file.uri);
        const own = (await getAllTags(db)).length;
        if (!gone) setFound({ backup, own });
      } catch (e) {
        if (gone) return;
        const reason = e instanceof BackupError ? e.reason : null;
        setResult({
          error: reason === 'invalid' ? 'settings.backupInvalid' : reason === 'newer' ? 'settings.backupNewer' : 'open.unreadable',
        });
      }
    })();
    return () => {
      gone = true;
    };
  }, [db, file]);

  const save = async (write: () => Promise<ReceiveResult>) => {
    if (saving) return;
    setSaving(true);
    try {
      const done = await write();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setResult(done);
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setResult({ error: 'settings.backupFailed' });
    }
  };

  const add = ({ backup }: { backup: Backup }) => save(() => mergeBackup(db, backup));

  const replace = ({ backup, own }: { backup: Backup; own: number }) => {
    const count = backup.animals.length;
    Alert.alert(t('settings.restoreTitle'), t('settings.restoreReplace', { current: own, count }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.restore'),
        style: 'destructive',
        onPress: () =>
          save(async () => {
            await restoreBackup(db, backup);
            return { restored: count };
          }),
      },
    ]);
  };

  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[s.page, { paddingBottom: insets.bottom + 32 }]}
    >
      {result ? (
        <ReceiveDone result={result} onHerd={herd} />
      ) : !found ? (
        <ActivityIndicator color={c.primary} size="large" />
      ) : (
        <>
          <View style={s.icon}>
            <Ionicons name="document-text" size={52} color={c.onPrimaryContainer} />
          </View>
          <Text style={s.title}>{t('open.found', { count: found.backup.animals.length })}</Text>
          {found.own > 0 && <Text style={s.text}>{t('open.keeps')}</Text>}
          <Button
            title={t('open.add')}
            icon="add"
            disabled={saving}
            onPress={() => add(found)}
            style={{ alignSelf: 'stretch', marginTop: 8 }}
          />
          {/* going back to an old backup; not offered for files sent by others */}
          {file?.from === 'pick' && found.own > 0 && (
            <Button
              title={t('open.replace')}
              kind="ghost"
              disabled={saving}
              onPress={() => replace(found)}
              style={{ alignSelf: 'stretch' }}
            />
          )}
        </>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles((c) => ({
  page: { ...CONTENT, flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  icon: {
    width: 112,
    height: 112,
    borderRadius: 40,
    backgroundColor: c.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: { ...T.headlineSmall, color: c.text, textAlign: 'center' },
  text: { ...T.bodyLarge, color: c.sub, textAlign: 'center' },
}));
