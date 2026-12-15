import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { migrate } from '../lib/db';
import { C } from '../lib/theme';

// step flows draw their own top bar
const flow = { headerShown: false, animation: 'slide_from_bottom', gestureEnabled: false } as const;

export default function RootLayout() {
  return (
    <KeyboardProvider>
      <SQLiteProvider databaseName="koyun.db" onInit={migrate}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: C.bg },
            headerShadowVisible: false,
            headerTintColor: C.text,
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: C.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="animal/[tag]" options={{ title: '' }} />
          <Stack.Screen name="register/[tag]" options={{ ...flow, animation: 'fade_from_bottom' }} />
          <Stack.Screen name="edit/[id]" options={flow} />
          <Stack.Screen name="vaccine/[id]" options={flow} />
          <Stack.Screen name="birth/[id]" options={flow} />
        </Stack>
      </SQLiteProvider>
    </KeyboardProvider>
  );
}
