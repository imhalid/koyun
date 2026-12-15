import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../../lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const icon =
  (on: IconName, off: IconName) =>
  ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? on : off} size={26} color={color as string} />
  );

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.green,
        tabBarInactiveTintColor: C.sub,
        tabBarStyle: {
          backgroundColor: C.card,
          borderTopColor: C.line,
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 6,
        },
        tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontSize: 22, fontWeight: '700', color: C.text },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Okut', headerShown: false, tabBarIcon: icon('scan', 'scan-outline') }}
      />
      <Tabs.Screen
        name="herd"
        options={{ title: 'Sürü', tabBarIcon: icon('list', 'list-outline') }}
      />
      <Tabs.Screen
        name="upcoming"
        options={{ title: 'Yaklaşan', tabBarIcon: icon('calendar', 'calendar-outline') }}
      />
    </Tabs>
  );
}
