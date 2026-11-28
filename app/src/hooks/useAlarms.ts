import notifee, { EventType } from '@notifee/react-native';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { handleAlarmAction } from '@/services/alarmEvents';
import {
  ACTION_TURN_OFF,
  decodePayload,
  isAlarmChannel,
  recordMissedDoses,
  rescheduleAll,
  type AlarmPayload,
} from '@/services/alarms';

let lastOpened: string | null = null;
let initialCheck: Promise<boolean> = Promise.resolve(false);

// Resolves once the launch-time check for a ringing alarm is done; true if it opened the alarm.
export function initialAlarmCheck(): Promise<boolean> {
  return initialCheck;
}

export function openAlarmScreen(notificationId: string, payload: AlarmPayload, turnOff = false) {
  const key = `${notificationId}:${turnOff}`;
  if (lastOpened === key) return;
  lastOpened = key;
  router.push({
    pathname: '/alarm',
    params: { payload: JSON.stringify(payload), notificationId, mode: turnOff ? 'turnoff' : 'ring' },
  });
}

async function alarmOnScreen(): Promise<boolean> {
  const displayed = await notifee.getDisplayedNotifications();
  return displayed.some((d) => isAlarmChannel(d.notification.android?.channelId));
}

// Keeps the rolling 7-day window of alarms filled and records missed doses. While an alarm is
// ringing (often the reason the app just came to the front) it waits for the next resume.
export function useAlarmMaintenance(patientId: string | undefined) {
  useEffect(() => {
    if (!patientId) return;
    const warn = (error: unknown) =>
      console.warn('alarm maintenance failed', error instanceof Error ? error.message : error);
    const run = () => {
      // Missed doses are recorded even if rescheduling is blocked (e.g. exact alarms turned off).
      alarmOnScreen()
        .catch(() => false)
        .then((ringing) => (ringing ? undefined : rescheduleAll()))
        .catch(warn)
        .finally(() => void recordMissedDoses().catch(warn));
    };
    run();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => subscription.remove();
  }, [patientId]);
}

// The app was opened by an alarm (full-screen intent over the lock screen, a tap, or the
// "Turn off" button), possibly from a killed process: route to the alarm screen.
async function openRingingAlarm(): Promise<boolean> {
  const initial = await notifee.getInitialNotification();
  const initialPayload = decodePayload(initial?.notification.data);
  if (initial && initialPayload && initial.notification.id) {
    openAlarmScreen(
      initial.notification.id,
      initialPayload,
      initial.pressAction.id === ACTION_TURN_OFF,
    );
    return true;
  }
  // A full-screen launch doesn't always count as a press; find the alarm that is still ringing.
  const displayed = await notifee.getDisplayedNotifications();
  const ringing = displayed.find(
    (d) => isAlarmChannel(d.notification.android?.channelId) && decodePayload(d.notification.data),
  );
  const payload = decodePayload(ringing?.notification.data);
  if (ringing?.id && payload) {
    openAlarmScreen(ringing.id, payload);
    return true;
  }
  return false;
}

// Opens the full-screen alarm when one rings or is tapped while the app is running or launching.
// This only navigates: the notification keeps ringing (it is the only alarm sound) until the user
// acts on it or it times out, so nothing here may cancel, update or re-post it.
export function useAlarmRouting(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    initialCheck = openRingingAlarm().catch(() => false);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void openRingingAlarm().catch(() => undefined);
    });

    const unsubscribe = notifee.onForegroundEvent((event) => {
      const notification = event.detail.notification;
      const payload = decodePayload(notification?.data);
      if (!payload || !notification?.id) return;

      if (event.type === EventType.ACTION_PRESS) {
        if (event.detail.pressAction?.id === ACTION_TURN_OFF) {
          openAlarmScreen(notification.id, payload, true);
        }
        void handleAlarmAction(event);
        return;
      }
      if (event.type === EventType.PRESS) {
        openAlarmScreen(notification.id, payload);
      }
      // Notifee can report the app as foreground while it is only alive behind the lock screen;
      // open the screen on delivery only when the user is actually in the app.
      if (event.type === EventType.DELIVERED && AppState.currentState === 'active') {
        openAlarmScreen(notification.id, payload);
      }
    });

    return () => {
      subscription.remove();
      unsubscribe();
    };
  }, [enabled]);
}
