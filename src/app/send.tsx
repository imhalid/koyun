import Ionicons from '@expo/vector-icons/Ionicons';
import { useKeepAwake } from 'expo-keep-awake';
import { Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TransferCode } from '../components/TransferCode';
import { Group, GroupItem, IconChip } from '../components/ui';
import { createBackup } from '../lib/backup';
import { useShareBackup } from '../lib/backupFile';
import { useI18n } from '../lib/i18n';
import { CONTENT, makeStyles, R, T, useTheme } from '../lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const STEPS: { key: 'send.step1' | 'send.step2' | 'send.step3'; icon: IconName }[] = [
  { key: 'send.step1', icon: 'phone-portrait-outline' },
  { key: 'send.step2', icon: 'scan-outline' },
  { key: 'send.step3', icon: 'qr-code-outline' },
];

const APP_SITE = 'koyun.halid.dev';

/**
 * Shows all records as a moving code; the other phone reads it in its Scan tab.
 * For a phone that is not here, the same records go out as a file.
 * The text here has no digits on purpose: until it sees the code, that phone
 * is looking for tag numbers.
 */
export default function SendScreen() {
  useKeepAwake();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { t } = useI18n();
  const { colors: c } = useTheme();
  const s = useStyles();
  const shareFile = useShareBackup();
  const [text, setText] = useState<string | null>(null);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    let gone = false;
    createBackup(db).then((b) => {
      if (gone) return;
      if (b.animals.length) setText(JSON.stringify(b));
      else setEmpty(true);
    });
    return () => {
      gone = true;
    };
  }, [db]);

  // as large as fits, leaving the steps visible on a tablet lying on its side
  const size = Math.min(width - 32 - 2 * PAD, height * 0.6, 480);

  return (
    <>
      <Stack.Screen options={{ title: t('send.title') }} />
      <ScrollView
        style={{ backgroundColor: c.bg }}
        contentContainerStyle={{ ...CONTENT, padding: 16, paddingTop: 4, gap: 16, paddingBottom: insets.bottom + 32 }}
      >
        {empty ? (
          <Text style={s.empty}>{t('send.empty')}</Text>
        ) : (
          <>
            <View style={s.card} accessible accessibilityRole="image" accessibilityLabel={t('send.step3')}>
              {text ? (
                <TransferCode text={text} size={size} />
              ) : (
                <View style={{ width: size, height: size, justifyContent: 'center' }}>
                  <ActivityIndicator color="#000" size="large" />
                </View>
              )}
            </View>
            <Group>
              {STEPS.map(({ key, icon }, i) => (
                <GroupItem key={key} index={i} count={STEPS.length}>
                  <IconChip icon={icon} accent={c.neutral} />
                  <Text style={s.step}>{t(key, { tab: t('tabs.scan') })}</Text>
                </GroupItem>
              ))}
            </Group>
            <Text style={s.note}>{t('send.note', { done: t('receive.done') })}</Text>
            <GroupItem index={0} count={1} onPress={shareFile}>
              <IconChip icon="document-attach-outline" accent={c.neutral} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.fileTitle}>{t('send.file')}</Text>
                <Text style={s.fileHint}>{t('send.fileHint')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={c.outline} />
            </GroupItem>
            <Text style={s.note}>{t('send.noApp', { url: APP_SITE })}</Text>
          </>
        )}
      </ScrollView>
    </>
  );
}

const PAD = 8;

const useStyles = makeStyles((c) => ({
  card: { alignSelf: 'center', padding: PAD, borderRadius: R.xl, backgroundColor: '#fff', overflow: 'hidden' },
  step: { flex: 1, ...T.titleMedium, fontWeight: '700', color: c.text },
  fileTitle: { ...T.titleMedium, fontWeight: '700', color: c.text },
  fileHint: { ...T.bodyMedium, color: c.sub },
  note: { ...T.bodyMedium, color: c.sub, paddingHorizontal: 8 },
  empty: { ...T.bodyLarge, color: c.sub, textAlign: 'center', paddingTop: 72 },
}));
