import { Tabs } from 'expo-router/js-tabs';
import { FloatingTabBar } from '../../components/TabBar';
import { useI18n } from '../../lib/i18n';
import { useTheme } from '../../lib/theme';

// Open on the herd list (index), even though the scanner tab is drawn first.
export const unstable_settings = { anchor: 'index' };

/** Tab screens draw their own large title; the tab bar floats over the content.
 * The herd list is the `index` route so the app opens on it; the scanner lives at `scan`. */
export default function TabsLayout() {
  const { t } = useI18n();
  const { colors: c } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg }, animation: 'fade' }}
    >
      <Tabs.Screen name="scan" options={{ title: t('tabs.scan') }} />
      <Tabs.Screen name="index" options={{ title: t('tabs.herd') }} />
      <Tabs.Screen name="upcoming" options={{ title: t('tabs.upcoming') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
    </Tabs>
  );
}
