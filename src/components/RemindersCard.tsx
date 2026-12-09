import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, View } from 'react-native';
import { GlowCard } from './GlowCard';
import { Txt } from './Txt';
import { useApp } from '@/store/useApp';
import { formatMinutes } from '@/logic/reminders';
import { getPermission, PermissionState, requestPermission, sendTestNotification } from '@/lib/notifications';
import { alpha, colors, radius } from '@/theme';
import * as fx from '@/lib/haptics';

const STEP = 30;

function TimeRow({ label, hint, minutes, onChange }: { label: string; hint: string; minutes: number; onChange: (m: number) => void }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Txt variant="label" color={colors.text}>{label}</Txt>
        <Txt variant="caption" color={colors.muted}>{hint}</Txt>
      </View>
      <Pressable onPress={() => { fx.tap(); onChange(minutes - STEP); }} style={styles.step} accessibilityRole="button" accessibilityLabel={`${label} earlier`}>
        <Txt variant="title" color={colors.cyan}>−</Txt>
      </Pressable>
      <Txt variant="label" color={colors.text} style={styles.time}>{formatMinutes(minutes)}</Txt>
      <Pressable onPress={() => { fx.tap(); onChange(minutes + STEP); }} style={styles.step} accessibilityRole="button" accessibilityLabel={`${label} later`}>
        <Txt variant="title" color={colors.cyan}>+</Txt>
      </Pressable>
    </View>
  );
}

/** Reminder settings: on/off, the two reminder times, and a test button that plays the chime. */
export function RemindersCard() {
  const prefs = useApp((s) => s.reminders);
  const setReminders = useApp((s) => s.setReminders);
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [testNote, setTestNote] = useState<string | null>(null);

  const check = useCallback(() => { void getPermission().then(setPermission); }, []);
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (n) => { if (n === 'active') check(); });
    return () => sub.remove();
  }, [check]);

  const toggle = async () => {
    const next = !prefs.enabled;
    await setReminders({ enabled: next });
    if (next) setPermission(await requestPermission());
  };

  const test = async () => {
    const state = permission === 'granted' ? 'granted' : await requestPermission();
    setPermission(state);
    if (state !== 'granted') { setTestNote('Allow notifications first.'); return; }
    const ok = await sendTestNotification();
    setTestNote(ok ? 'Sent. It should arrive in a couple of seconds.' : 'Could not send the test.');
  };

  return (
    <GlowCard glow={colors.cyan}>
      <View style={styles.between}>
        <Txt variant="title">Reminders</Txt>
        <Pressable onPress={() => { void toggle(); }} accessibilityRole="switch" accessibilityState={{ checked: prefs.enabled }} style={styles.btn}>
          <Txt variant="label" color={prefs.enabled ? colors.green : colors.muted}>{prefs.enabled ? 'On' : 'Off'}</Txt>
        </Pressable>
      </View>
      <Txt variant="caption" color={colors.muted} style={{ marginTop: 4 }}>
        A chime when your streak is at risk and when quests are due. Everything stays on your phone.
      </Txt>

      {prefs.enabled && (
        <View style={{ marginTop: 10, gap: 10 }}>
          <TimeRow label="Streak check" hint="Evening nudge if nothing is cleared yet" minutes={prefs.streakAt} onChange={(m) => { void setReminders({ streakAt: m }); }} />
          <TimeRow label="Due quests" hint="Morning heads-up on the due date" minutes={prefs.dueAt} onChange={(m) => { void setReminders({ dueAt: m }); }} />
          {permission === 'denied' && (
            <Pressable onPress={() => { void Linking.openSettings(); }} accessibilityRole="button" style={[styles.warn]}>
              <Txt variant="caption" color={colors.gold}>Notifications are blocked for this app. Tap to open settings and allow them.</Txt>
            </Pressable>
          )}
          <View style={styles.between}>
            <Pressable onPress={() => { void test(); }} accessibilityRole="button" style={styles.btn}>
              <Txt variant="label" color={colors.cyan}>🔔 Send a test</Txt>
            </Pressable>
            {testNote && <Txt variant="caption" color={colors.muted} style={{ flex: 1, marginLeft: 10 }}>{testNote}</Txt>}
          </View>
        </View>
      )}
    </GlowCard>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: alpha(colors.cyan, 0.5), alignItems: 'center', justifyContent: 'center' },
  time: { minWidth: 76, textAlign: 'center' },
  btn: { alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  warn: { padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: alpha(colors.gold, 0.5), backgroundColor: alpha(colors.gold, 0.08) },
});
