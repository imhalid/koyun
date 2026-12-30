import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useRef } from 'react';
import { Alert, Linking, Text, View } from 'react-native';
import { openFileRoute, useShareBackup } from '../lib/backupFile';
import { useI18n } from '../lib/i18n';
import { makeStyles, T, useTheme } from '../lib/theme';
import { Group, GroupItem, IconChip, SectionHeader } from './ui';

const PRIVACY_URL = 'https://koyun.halid.dev/gizlilik';

/** Settings sections about the records themselves: sending, backup, restore and the privacy policy. */
export function DataSettings() {
  const { t, lang } = useI18n();
  const save = useShareBackup();
  const picking = useRef(false);

  const pick = async () => {
    if (picking.current) return;
    picking.current = true;
    try {
      // any type: apps that pass the file along often drop its JSON type
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (!picked.canceled) router.push(openFileRoute({ uri: picked.assets[0].uri, from: 'pick' }));
    } catch {
      Alert.alert(t('settings.backupFailed'));
    } finally {
      picking.current = false;
    }
  };

  return (
    <>
      <SectionHeader title={t('settings.records')} />
      <Group>
        <Row index={0} count={3} icon="qr-code-outline" title={t('send.title')} hint={t('send.hint')} onPress={() => router.push('/send')} />
        <Row index={1} count={3} icon="share-outline" title={t('settings.backupSave')} hint={t('settings.backupSaveHint')} onPress={save} />
        <Row index={2} count={3} icon="download-outline" title={t('settings.backupRestore')} hint={t('settings.backupRestoreHint')} onPress={pick} />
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
