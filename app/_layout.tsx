import React, { useEffect } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
// Import single weights (not the package index) so unused font files are not bundled.
import { Orbitron_700Bold } from '@expo-google-fonts/orbitron/700Bold';
import { Orbitron_900Black } from '@expo-google-fonts/orbitron/900Black';
import { Rajdhani_500Medium } from '@expo-google-fonts/rajdhani/500Medium';
import { Rajdhani_600SemiBold } from '@expo-google-fonts/rajdhani/600SemiBold';
import { Rajdhani_700Bold } from '@expo-google-fonts/rajdhani/700Bold';
import { RewardHost } from '@/components/RewardHost';
import { Txt } from '@/components/Txt';
import { useAutoBackup } from '@/hooks/useAutoBackup';
import { useReminderSync } from '@/hooks/useReminderSync';
import { useApp } from '@/store/useApp';
import { colors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Orbitron_700Bold, Orbitron_900Black, Rajdhani_500Medium, Rajdhani_600SemiBold, Rajdhani_700Bold,
  });
  const ready = useApp((s) => s.ready);
  const initError = useApp((s) => s.initError);
  const init = useApp((s) => s.init);

  useEffect(() => { void init(); }, [init]);
  useReminderSync();
  useAutoBackup();

  // Keep data fresh across midnight / app resume, and push a backup when leaving the app.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const { ready: isReady, refresh, syncNow } = useApp.getState();
      if (!isReady) return;
      if (next === 'active') void refresh();
      if (next === 'background') void syncNow();
    });
    return () => sub.remove();
  }, []);

  const done = (fontsLoaded || !!fontError) && (ready || !!initError);
  useEffect(() => { if (done) void SplashScreen.hideAsync(); }, [done]);

  if (!done) return null;

  if (initError) {
    return (
      <View style={styles.error}>
        <Txt variant="title" color={colors.red}>Could not open your data</Txt>
        <Txt variant="caption" color={colors.muted} style={{ textAlign: 'center', marginTop: 8 }}>{initError}</Txt>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="quest/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="note/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="sanctuary" options={{ animation: 'fade_from_bottom' }} />
        </Stack>
        <RewardHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 30 },
});
