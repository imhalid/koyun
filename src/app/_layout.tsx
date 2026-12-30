import { Stack, ThemeProvider, DarkTheme, DefaultTheme, type Theme } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { migrate } from '../lib/db';
import { useTheme } from '../lib/theme';

/** The herd stays underneath when a file starts the app on another screen. */
export const unstable_settings = { anchor: '(tabs)' };

// step flows draw their own top bar
const flow = { headerShown: false, animation: 'slide_from_bottom', gestureEnabled: false } as const;

/** Root view colour behind the navigators, so screen changes never flash white. */
function setRootBackground(color: string) {
  try {
    // required lazily: a dev build made before expo-system-ui was added has no native module
    const SystemUI = require('expo-system-ui') as typeof import('expo-system-ui');
    SystemUI.setBackgroundColorAsync(color).catch(() => {});
  } catch {}
}

export default function RootLayout() {
  const { colors: c, dark } = useTheme();

  const navTheme = useMemo<Theme>(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark,
      colors: {
        ...base.colors,
        primary: c.primary,
        background: c.bg,
        card: c.bg,
        text: c.text,
        border: c.line,
        notification: c.error,
      },
    };
  }, [c, dark]);

  useEffect(() => setRootBackground(c.bg), [c.bg]);

  return (
    <KeyboardProvider>
      <SQLiteProvider databaseName="koyun.db" onInit={migrate}>
        <ThemeProvider value={navTheme}>
          <StatusBar style={dark ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: c.bg },
              headerShadowVisible: false,
              headerTintColor: c.text,
              headerBackButtonDisplayMode: 'minimal',
              contentStyle: { backgroundColor: c.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="animal/[tag]" options={{ title: '' }} />
            <Stack.Screen name="send" options={{ title: '' }} />
            <Stack.Screen name="open" options={{ title: '' }} />
            <Stack.Screen name="register/[tag]" options={{ ...flow, animation: 'fade_from_bottom' }} />
            <Stack.Screen name="edit/[id]" options={flow} />
            <Stack.Screen name="vaccine/[id]" options={flow} />
            <Stack.Screen name="birth/[id]" options={flow} />
          </Stack>
        </ThemeProvider>
      </SQLiteProvider>
    </KeyboardProvider>
  );
}
