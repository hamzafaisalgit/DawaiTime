import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, UrduText } from '@/components';
import { useNow } from '@/hooks/useNow';
import { useLanguage, useT, type TranslationKey } from '@/i18n';
import { amountText, fromEnglish } from '@/i18n/labels';
import { alarmActions, dayPartFor, spokenLines } from '@/i18n/strings';
import { clipFor, rawResourceUri } from '@/lib/alarmClips';
import { errorMessage } from '@/lib/errors';
import { formatClockTime } from '@/lib/format';
import { rescheduleAll, snooze, stopRinging, type AlarmPayload } from '@/services/alarms';
import { logDoses } from '@/services/doses';
import { fixedColors, palettes, radii, spacing } from '@/theme';

// The alarm keeps its light look (accent background, white cards) in dark mode too.
const shared = palettes.light;
const ACCENT = fixedColors.alarmAccent;

type Phase = 'ringing' | 'reason' | 'done';

// The English reason is what gets saved; the label is shown in the chosen language.
const REASONS: readonly { value: string; label: TranslationKey }[] = [
  { value: 'Ran out', label: 'skip.ranOut' },
  { value: 'Feeling unwell', label: 'skip.unwell' },
  { value: 'Doctor stopped it', label: 'skip.doctor' },
  { value: 'Other', label: 'skip.other' },
];

const SAMPLE: AlarmPayload = {
  scheduledAt: new Date().toISOString(),
  slotKey: 'sample',
  dayPart: dayPartFor(new Date().getHours()),
  alarmIds: [],
  doses: [{ name: 'Panadol 500mg', amount: '1 tablet', timing: 'After meal', note: null }],
  dayInfo: 'Sample alarm',
  test: true,
};

function parsePayload(raw: string | undefined): AlarmPayload {
  if (!raw) return SAMPLE;
  try {
    return JSON.parse(raw) as AlarmPayload;
  } catch {
    return SAMPLE;
  }
}

// Only used when the screen is opened without a ringing notification (e.g. a preview); when a
// notification is ringing, its own looping sound is the alarm and this stays silent.
function useAlarmSound(enabled: boolean, clip: string | null) {
  const player = useRef<AudioPlayer | null>(null);

  useEffect(() => {
    if (!enabled) return;
    Vibration.vibrate([0, 700, 500], true);
    if (clip) {
      void setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
      }).catch(() => undefined);
      try {
        const p = createAudioPlayer({ uri: rawResourceUri(clip) });
        p.loop = true;
        p.play();
        player.current = p;
      } catch {
        player.current = null;
      }
    }
    return () => {
      Vibration.cancel();
      player.current?.remove();
      player.current = null;
    };
  }, [enabled, clip]);

  return () => {
    Vibration.cancel();
    player.current?.pause();
  };
}

function ActionButton({ en, ur, onPress, disabled }: { en: string; ur: string; onPress: () => void; disabled?: boolean }) {
  // In Urdu mode the Urdu label leads and the English one is the small line under it.
  const urdu = useLanguage() === 'ur';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={urdu ? ur : en}
      style={({ pressed }) => [styles.action, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {urdu ? (
        <>
          <UrduText size={20} bold color={ACCENT} style={styles.actionUrdu}>
            {ur}
          </UrduText>
          <Text variant="caption" color={ACCENT}>
            {en}
          </Text>
        </>
      ) : (
        <>
          <Text variant="heading" color={ACCENT}>
            {en}
          </Text>
          <UrduText size={17} color={ACCENT} style={styles.actionUrdu}>
            {ur}
          </UrduText>
        </>
      )}
    </Pressable>
  );
}

export default function AlarmScreen() {
  const params = useLocalSearchParams<{ payload?: string; notificationId?: string; mode?: string }>();
  const [payload] = useState(() => parsePayload(params.payload));
  const [phase, setPhase] = useState<Phase>(params.mode === 'turnoff' ? 'reason' : 'ringing');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const t = useT();
  const now = useNow(1000);
  const clip = clipFor(payload.dayPart);
  const notificationId = params.notificationId;

  const stopSound = useAlarmSound(phase === 'ringing' && !notificationId, clip);
  const line = spokenLines[payload.dayPart];

  const finish = async (message: string) => {
    stopSound();
    await stopRinging(notificationId);
    setConfirmation(message);
    setPhase('done');
    void rescheduleAll().catch(() => undefined);
  };

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    try {
      await finish(await action());
    } catch (error) {
      Alert.alert(t('profile.saveFailed'), errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const taken = () =>
    run(async () => {
      if (!payload.test) await logDoses(payload.alarmIds, payload.scheduledAt, 'taken');
      return t('alarm.takenDone');
    });

  const later = () =>
    run(async () => {
      const at = await snooze(payload);
      return t('alarm.snoozedDone', { time: formatClockTime(at.toISOString()) });
    });

  const skip = (reason: string) =>
    run(async () => {
      if (!payload.test) await logDoses(payload.alarmIds, payload.scheduledAt, 'skipped', reason);
      return t('alarm.skippedDone');
    });

  // Choosing "Turn off" is an action too: stop the ringing before asking why.
  const turnOff = () => {
    stopSound();
    void stopRinging(notificationId);
    setPhase('reason');
  };

  const goHome = () => router.replace('/home');
  const time = new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Text variant="label" color="rgba(255,255,255,0.85)">
            {fromEnglish(payload.dayInfo, t)}
          </Text>
          <Text variant="display" color={shared.white} style={styles.time} accessibilityRole="header">
            {time}
          </Text>
          <UrduText size={21} color={shared.white} style={styles.urdu}>
            {line.ur}
          </UrduText>
        </View>

        <View style={styles.card}>
          {payload.recipient ? (
            <Text variant="label" color={shared.textSecondary}>
              {t('rxCard.for', { name: payload.recipient })}
            </Text>
          ) : null}
          {payload.doses.map((dose, index) => (
            <View key={`${dose.name}-${index}`} style={[styles.dose, index > 0 && styles.doseDivider]}>
              <Text variant="heading" color={shared.text}>
                {dose.name}
              </Text>
              <Text color={shared.textSecondary}>
                {amountText(dose.amount, t)} · {fromEnglish(dose.timing, t)}
                {dose.note ? ` · ${dose.note}` : ''}
              </Text>
            </View>
          ))}
        </View>

        {phase === 'ringing' ? (
          <View style={styles.actions}>
            <ActionButton en={alarmActions.taken.en} ur={alarmActions.taken.ur} onPress={() => void taken()} disabled={busy} />
            <ActionButton en={alarmActions.snooze.en} ur={alarmActions.snooze.ur} onPress={() => void later()} disabled={busy} />
            <ActionButton en={alarmActions.turnOff.en} ur={alarmActions.turnOff.ur} onPress={turnOff} disabled={busy} />
          </View>
        ) : null}

        {phase === 'reason' ? (
          <View style={styles.actions}>
            <Text variant="heading" color={shared.white} align="center">
              {t('alarm.why')}
            </Text>
            <View style={styles.reasons}>
              {REASONS.map((reason) => (
                <Pressable
                  key={reason.value}
                  onPress={() => void skip(reason.value)}
                  disabled={busy}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.reason, pressed && styles.pressed]}
                >
                  <Text variant="bodyStrong" color={ACCENT}>
                    {t(reason.label)}
                  </Text>
                </Pressable>
              ))}
            </View>
            {params.mode !== 'turnoff' ? (
              <Pressable onPress={() => setPhase('ringing')} accessibilityRole="button" style={styles.link}>
                <Text variant="bodyStrong" color={shared.white}>
                  {t('common.goBack')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {phase === 'done' ? (
          <View style={styles.actions}>
            <Text variant="heading" color={shared.white} align="center">
              {confirmation}
            </Text>
            <ActionButton en={t('alarm.backHome')} ur={alarmActions.backHome.ur} onPress={goHome} />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ACCENT },
  content: { flexGrow: 1, padding: spacing.xl, gap: spacing.xl, justifyContent: 'space-between' },
  top: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xl },
  time: { fontSize: 72, lineHeight: 80 },
  urdu: { textAlign: 'center' },
  card: { backgroundColor: shared.surface, borderRadius: radii.card, padding: spacing.lg },
  dose: { gap: 2, paddingVertical: spacing.sm },
  doseDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: shared.border },
  actions: { gap: spacing.md },
  action: {
    backgroundColor: shared.surface,
    borderRadius: radii.button,
    minHeight: 72,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionUrdu: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.6 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  reason: {
    backgroundColor: shared.surface,
    borderRadius: 999,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  link: { alignItems: 'center', minHeight: 44, justifyContent: 'center' },
});
