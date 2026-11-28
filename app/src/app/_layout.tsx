import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import {
  NotoNastaliqUrdu_400Regular,
  NotoNastaliqUrdu_700Bold,
} from '@expo-google-fonts/noto-nastaliq-urdu';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { InAppBanner } from '@/components/InAppBanner';
import { queryClient } from '@/lib/queryClient';
import { loadAppearance } from '@/stores/appearanceStore';
import { startAuthListener, useAuthStore, useEffectiveRole } from '@/stores/authStore';
import { useRoleTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();
void loadAppearance();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    NotoNastaliqUrdu_400Regular,
    NotoNastaliqUrdu_700Bold,
  });
  const initialized = useAuthStore((s) => s.initialized);
  const session = useAuthStore((s) => s.session);
  const previewRole = useAuthStore((s) => s.previewRole);
  const role = useEffectiveRole();
  const theme = useRoleTheme();
  // Screen backgrounds during transitions and for screens that don't paint their own.
  const navigationTheme = useMemo<Theme>(() => {
    const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.accent,
        background: theme.background,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
      },
    };
  }, [theme]);

  useEffect(() => startAuthListener(), []);

  const ready = (fontsLoaded || fontError !== null) && initialized;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  const signedIn = session !== null || previewRole !== null;
  const isPatient = signedIn && (role === 'patient' || role === 'caregiver');
  const isPharmacy = signedIn && role === 'pharmacy';
  const isAdmin = signedIn && role === 'admin';

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="(auth)" />
            </Stack.Protected>
            <Stack.Protected guard={isPatient}>
              <Stack.Screen name="(patient)" />
              <Stack.Screen
                name="alarm"
                options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
              />
            </Stack.Protected>
            <Stack.Protected guard={isPharmacy}>
              <Stack.Screen name="(pharmacy)" />
            </Stack.Protected>
            <Stack.Protected guard={isAdmin}>
              <Stack.Screen name="admin-notice" />
            </Stack.Protected>
          </Stack>
          <InAppBanner />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
