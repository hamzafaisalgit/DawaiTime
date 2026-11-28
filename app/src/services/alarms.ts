// Schedules dose alarms with Notifee. Android's AlarmManager fires them (SET_ALARM_CLOCK, exempt
// from Doze) and the notification itself rings, so alarms work with the app closed and the phone
// locked. Alarms are rebuilt from the database each time (rolling 7-day window) and use
// deterministic ids, so rescheduling never duplicates.

import notifee, {
  AlarmType,
  AndroidCategory,
  AndroidImportance,
  AndroidNotificationSetting,
  AndroidVisibility,
  TriggerType,
  type AndroidChannel,
  type Notification,
} from '@notifee/react-native';

import { amountText } from '@/i18n/labels';
import { dayPartFor, type DayPart } from '@/i18n/strings';
import { currentTranslator, translate, type TranslationKey } from '@/i18n/translate';
import { hasClip } from '@/lib/alarmClips';
import { caregiverAlarmTitle, joinNames } from '@/lib/careText';
import { supabase } from '@/lib/supabase';

import {
  buildEntries,
  doseGroups,
  loadActiveSchedules,
  loadLogs,
  logDoses,
  logKey,
  type DoseGroup,
} from './doses';
import { formatClock, slotKey } from './scheduleParser';

// Channel settings (sound, importance) are fixed once created, so changes need a new id.
export const ALARM_CHANNEL = 'dose-alarms-v2';
const OLD_CHANNELS = ['dose-alarms'];
const DAY_PARTS: readonly DayPart[] = ['morning', 'afternoon', 'evening', 'night'];
// Android's own default alarm tone, used when no recorded clip is in the build.
const DEFAULT_ALARM_SOUND_URI = 'content://settings/system/alarm_alert';

const WINDOW_DAYS = 7;
const SNOOZE_MS = 5 * 60_000;
const MISSED_AFTER_MS = 30 * 60_000;
const RING_FOR_MS = 2 * 60_000;
// Alarms ringing now or due this soon are never cancelled, replaced or re-created by a reschedule.
const HANDS_OFF_MS = 60_000;
const DOSE_PREFIX = 'dose_';
const SNOOZE_PREFIX = 'snooze_';
const TEST_PREFIX = 'test_';

export const ACTION_TAKEN = 'taken';
export const ACTION_SNOOZE = 'snooze';
export const ACTION_TURN_OFF = 'turn_off';

export class ExactAlarmsDisabledError extends Error {
  constructor() {
    super(translate('alarm.exactOff'));
  }
}

export interface AlarmDose {
  name: string;
  amount: string;
  timing: string;
  note: string | null;
}

// Everything the alarm screen and the action handlers need, carried in the notification itself
// so it works offline and from the background.
export interface AlarmPayload {
  scheduledAt: string;
  slotKey: string;
  dayPart: DayPart;
  alarmIds: string[];
  doses: AlarmDose[];
  dayInfo: string;
  test?: boolean;
  // Display text for caregivers: the notification title and who the medicine is for.
  title?: string;
  recipient?: string;
}

export function encodePayload(payload: AlarmPayload): Record<string, string> {
  return { kind: 'dose', payload: JSON.stringify(payload) };
}

export function decodePayload(data: Record<string, unknown> | undefined): AlarmPayload | null {
  if (!data || data.kind !== 'dose' || typeof data.payload !== 'string') return null;
  try {
    return JSON.parse(data.payload) as AlarmPayload;
  } catch {
    return null;
  }
}

export function isAlarmChannel(channelId: string | undefined): boolean {
  return Boolean(channelId?.startsWith(ALARM_CHANNEL));
}

// One channel per recorded Urdu clip (the notification sound is set by its channel on Android 8+),
// plus the base channel with the generic clip or the phone's alarm tone.
function channelIdFor(dayPart: DayPart): string {
  return hasClip(`alarm_${dayPart}`) ? `${ALARM_CHANNEL}-${dayPart}` : ALARM_CHANNEL;
}

function channelConfigs(): AndroidChannel[] {
  const common = {
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PUBLIC,
    vibration: true,
    vibrationPattern: [300, 700, 300, 700],
    bypassDnd: true,
  };
  const base: AndroidChannel = {
    ...common,
    id: ALARM_CHANNEL,
    name: 'Medicine alarms',
    description: 'Rings at each dose time',
    ...(hasClip('alarm_generic') ? { sound: 'alarm_generic' } : { soundURI: DEFAULT_ALARM_SOUND_URI }),
  };
  const voiced = DAY_PARTS.filter((part) => hasClip(`alarm_${part}`)).map(
    (part): AndroidChannel => ({
      ...common,
      id: `${ALARM_CHANNEL}-${part}`,
      name: `Medicine alarms (${part}, Urdu voice)`,
      description: `Rings with the ${part} Urdu voice clip`,
      sound: `alarm_${part}`,
    }),
  );
  return [base, ...voiced];
}

let channelsReady: Promise<void> | null = null;

export function ensureAlarmChannel(): Promise<void> {
  channelsReady ??= (async () => {
    for (const id of OLD_CHANNELS) await notifee.deleteChannel(id).catch(() => undefined);
    await notifee.createChannels(channelConfigs());
  })().catch((error: unknown) => {
    channelsReady = null;
    throw error;
  });
  return channelsReady;
}

const DAY_PART_TITLE: Record<DayPart, TranslationKey> = {
  morning: 'alarm.title.morning',
  afternoon: 'alarm.title.afternoon',
  evening: 'alarm.title.evening',
  night: 'alarm.title.night',
};

function buildNotification(id: string, payload: AlarmPayload): Notification {
  const channelId = channelIdFor(payload.dayPart);
  return {
    id,
    title: payload.title ?? translate(DAY_PART_TITLE[payload.dayPart]),
    body: payload.doses.map((d) => `${d.name} · ${amountText(d.amount, currentTranslator())}`).join('\n'),
    data: encodePayload(payload),
    android: {
      channelId,
      category: AndroidCategory.ALARM,
      importance: AndroidImportance.HIGH,
      visibility: AndroidVisibility.PUBLIC,
      // Insistent: the channel's sound and vibration repeat until an action or the timeout.
      loopSound: true,
      ongoing: true,
      autoCancel: false,
      lightUpScreen: true,
      timeoutAfter: RING_FOR_MS,
      showTimestamp: true,
      // The app opens on launch and routes to the alarm screen using this notification's data.
      pressAction: { id: 'default', launchActivity: 'default' },
      fullScreenAction: { id: 'default', launchActivity: 'default' },
      actions: [
        { title: translate('alarm.notifTaken'), pressAction: { id: ACTION_TAKEN } },
        { title: translate('alarm.notifSnooze'), pressAction: { id: ACTION_SNOOZE } },
        { title: translate('alarm.notifTurnOff'), pressAction: { id: ACTION_TURN_OFF, launchActivity: 'default' } },
      ],
    },
  };
}

export async function exactAlarmsAllowed(): Promise<boolean> {
  const settings = await notifee.getNotificationSettings();
  return settings.android.alarm !== AndroidNotificationSetting.DISABLED;
}

// Alarm-clock alarms only: no silent fallback to inexact timing.
async function scheduleAt(notification: Notification, timestamp: number): Promise<void> {
  if (!(await exactAlarmsAllowed())) throw new ExactAlarmsDisabledError();
  await notifee.createTriggerNotification(notification, {
    type: TriggerType.TIMESTAMP,
    timestamp,
    alarmManager: { type: AlarmType.SET_ALARM_CLOCK },
  });
}

function payloadFor(group: DoseGroup): AlarmPayload {
  const minutes = group.at.getHours() * 60 + group.at.getMinutes();
  const first = group.doses[0];
  const dayInfo =
    first && first.totalDays
      ? translate('alarm.dayOf', { day: Math.min(first.day, first.totalDays), total: first.totalDays })
      : translate('alarm.ongoing');
  const people = group.doses.flatMap((d) =>
    d.recipientName ? [{ name: d.recipientName, relation: d.recipientRelation }] : [],
  );
  const title = caregiverAlarmTitle(people);
  return {
    ...(title ? { title, recipient: joinNames([...new Set(people.map((p) => p.name))]) } : {}),
    scheduledAt: group.at.toISOString(),
    slotKey: slotKey(minutes),
    dayPart: dayPartFor(group.at.getHours()),
    alarmIds: group.doses.map((d) => d.alarmId),
    doses: group.doses.map((d) => ({
      name: [d.name, d.strength].filter(Boolean).join(' '),
      amount: d.amountLabel,
      timing: d.timingLabel,
      note: d.doseNote,
    })),
    dayInfo: `${dayInfo} · ${translate(group.doses.every((d) => d.verified) ? 'common.verified' : 'common.unverified')}`,
  };
}

async function signedIn(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

// Ids of alarm notifications on screen now, plus scheduled ones that fire within HANDS_OFF_MS.
async function untouchableIds(now: number): Promise<{ ids: Set<string>; scheduled: Set<string> }> {
  const [displayed, triggers] = await Promise.all([
    notifee.getDisplayedNotifications(),
    notifee.getTriggerNotifications(),
  ]);
  const ids = new Set(displayed.flatMap((d) => (d.id ? [d.id] : [])));
  const scheduled = new Set<string>();
  for (const t of triggers) {
    const id = t.notification.id;
    if (!id) continue;
    scheduled.add(id);
    const at = t.trigger.type === TriggerType.TIMESTAMP ? t.trigger.timestamp : 0;
    if (at <= now + HANDS_OFF_MS) ids.add(id);
  }
  return { ids, scheduled };
}

async function cancelByPrefix(prefixes: string[], keep: Set<string> = new Set()) {
  const ids = await notifee.getTriggerNotificationIds();
  const stale = ids.filter((id) => prefixes.some((p) => id.startsWith(p)) && !keep.has(id));
  if (stale.length > 0) await notifee.cancelTriggerNotifications(stale);
}

let running: Promise<void> | null = null;

async function rescheduleNow(): Promise<void> {
  if (!(await signedIn())) {
    await cancelByPrefix([DOSE_PREFIX, SNOOZE_PREFIX]);
    return;
  }
  await ensureAlarmChannel();
  // Leave whatever is scheduled alone; the walkthrough asks for the permission.
  if (!(await exactAlarmsAllowed())) throw new ExactAlarmsDisabledError();

  const now = new Date();
  const until = new Date(now.getTime() + WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const entries = buildEntries(await loadActiveSchedules());
  const groups = doseGroups(entries, new Date(now.getTime() + 5_000), until);
  const logged = new Set((await loadLogs(now, until)).map((l) => logKey(l.alarm_id, l.scheduled_at)));
  const handsOff = await untouchableIds(now.getTime());

  const desired = new Map<string, DoseGroup>();
  for (const group of groups) {
    const id = `${DOSE_PREFIX}${group.key}`;
    if (handsOff.ids.has(id)) continue;
    // Due within the minute: only set it if it isn't set yet (reminders just started).
    if (group.at.getTime() <= now.getTime() + HANDS_OFF_MS && handsOff.scheduled.has(id)) continue;
    const pending = group.doses.filter((d) => !logged.has(logKey(d.alarmId, group.at)));
    if (pending.length === 0) continue;
    desired.set(id, { ...group, doses: pending });
  }

  await cancelByPrefix([DOSE_PREFIX], new Set([...desired.keys(), ...handsOff.ids]));
  for (const [id, group] of desired) {
    await scheduleAt(buildNotification(id, payloadFor(group)), group.at.getTime());
  }
}

// Serialised so app start, foregrounding and edits can all call it safely.
export function rescheduleAll(): Promise<void> {
  running ??= rescheduleNow().finally(() => {
    running = null;
  });
  return running;
}

export async function cancelAllAlarms(): Promise<void> {
  await cancelByPrefix([DOSE_PREFIX, SNOOZE_PREFIX, TEST_PREFIX]);
}

// Stops the ringing notification (and its looping sound).
export async function stopRinging(notificationId: string | undefined): Promise<void> {
  if (notificationId) await notifee.cancelNotification(notificationId).catch(() => undefined);
}

export async function snooze(payload: AlarmPayload): Promise<Date> {
  await ensureAlarmChannel();
  const at = new Date(Date.now() + SNOOZE_MS);
  const id = `${SNOOZE_PREFIX}${payload.slotKey}_${new Date(payload.scheduledAt).getTime()}`;
  await scheduleAt(buildNotification(id, payload), at.getTime());
  if (!payload.test) await logDoses(payload.alarmIds, payload.scheduledAt, 'snoozed');
  return at;
}

// Doses more than 30 minutes past with no action are recorded as missed.
export async function recordMissedDoses(): Promise<void> {
  if (!(await signedIn())) return;
  const now = Date.now();
  const from = new Date(now - 3 * 24 * 60 * 60 * 1000);
  const to = new Date(now - MISSED_AFTER_MS);
  const groups = doseGroups(buildEntries(await loadActiveSchedules()), from, to);
  const logged = new Set((await loadLogs(from, to)).map((l) => logKey(l.alarm_id, l.scheduled_at)));
  for (const group of groups) {
    const missing = group.doses.filter((d) => !logged.has(logKey(d.alarmId, group.at)));
    if (missing.length > 0) {
      await logDoses(
        missing.map((d) => d.alarmId),
        group.at,
        'missed',
        null,
        { overwrite: false },
      );
    }
  }
}

const SAMPLE_DOSE: AlarmDose = {
  name: 'Panadol 500mg',
  amount: '1 tablet',
  timing: 'After meal',
  note: null,
};

// A real alarm `delayMs` from now, using the next scheduled slot's medicines when there are any.
export async function scheduleTestAlarm(delayMs = 60_000): Promise<Date> {
  await ensureAlarmChannel();
  const at = new Date(Date.now() + delayMs);
  let doses: AlarmDose[] = [SAMPLE_DOSE];
  if (await signedIn()) {
    try {
      const now = new Date();
      const groups = doseGroups(
        buildEntries(await loadActiveSchedules()),
        now,
        new Date(now.getTime() + WINDOW_DAYS * 24 * 60 * 60 * 1000),
      );
      if (groups[0]) doses = payloadFor(groups[0]).doses;
    } catch {
      // Fall back to the sample medicine.
    }
  }
  const payload: AlarmPayload = {
    scheduledAt: at.toISOString(),
    slotKey: slotKey(at.getHours() * 60 + at.getMinutes()),
    dayPart: dayPartFor(at.getHours()),
    alarmIds: [],
    doses,
    dayInfo: translate('alarm.test', { time: formatClock(at.getHours() * 60 + at.getMinutes()) }),
    test: true,
  };
  await scheduleAt(buildNotification(`${TEST_PREFIX}${at.getTime()}`, payload), at.getTime());
  return at;
}
