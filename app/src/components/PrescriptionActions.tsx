import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert } from 'react-native';

import { errorMessage } from '@/lib/errors';
import {
  deletePrescription,
  loadDeleteContext,
  stopReminders,
  type DeleteContext,
} from '@/services/prescriptionDelete';
import { showToast } from '@/stores/bannerStore';
import { sizes, useRoleTheme } from '@/theme';

import { ActionSheet, type SheetAction } from './ActionSheet';
import { IconButton } from './IconButton';

const PERMANENT = "This can't be undone.";

function deleteCopy(ctx: DeleteContext): { title: string; message: string } {
  if (ctx.heldAt) {
    return {
      title: 'Cancel reservation and delete?',
      message: `Your reservation at ${ctx.heldAt} will be cancelled and the prescription deleted. ${PERMANENT}`,
    };
  }
  if (ctx.openRequests > 0) {
    return {
      title: 'Delete this prescription?',
      message: `Pharmacies still checking it will be told you cancelled. ${PERMANENT}`,
    };
  }
  switch (ctx.status) {
    case 'scanned':
      return {
        title: 'Delete this prescription?',
        message: `The photo and medicine list will be removed. ${PERMANENT}`,
      };
    case 'sent':
      return {
        title: 'Delete this prescription?',
        message: `No pharmacy is checking it any more. ${PERMANENT}`,
      };
    case 'collected':
    case 'active':
      return {
        title: 'Delete this prescription?',
        message: `Its alarms and dose history will be deleted too. ${PERMANENT}`,
      };
    default:
      return {
        title: 'Delete this prescription?',
        message: `The pharmacy replies will be deleted with it. ${PERMANENT}`,
      };
  }
}

// The ⋯ menu and long-press actions for one prescription. `leave` sends the user home after a
// delete, for screens that show the deleted prescription.
export function usePrescriptionActions({ leave = false }: { leave?: boolean } = {}) {
  const queryClient = useQueryClient();
  const [context, setContext] = useState<DeleteContext | null>(null);
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState(false);

  const refreshAll = (id: string) => {
    void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
    void queryClient.invalidateQueries({ queryKey: ['doses'] });
    void queryClient.invalidateQueries({ queryKey: ['schedule', id] });
  };

  const open = async (id: string) => {
    setLoading(true);
    try {
      setContext(await loadDeleteContext(id));
    } catch (error) {
      Alert.alert('Could not open this prescription', errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const runStop = async (ctx: DeleteContext) => {
    setWorking(true);
    try {
      await stopReminders(ctx.alarmIds);
      refreshAll(ctx.id);
      showToast('Reminders stopped', 'The prescription and its history are kept.');
    } catch (error) {
      Alert.alert('Could not stop reminders', errorMessage(error));
    } finally {
      setWorking(false);
    }
  };

  const runDelete = async (ctx: DeleteContext) => {
    setWorking(true);
    try {
      await deletePrescription(ctx);
      if (leave) router.replace('/home');
      for (const key of ['prescription', 'replies', 'reservation', 'schedule']) {
        queryClient.removeQueries({ queryKey: [key, ctx.id] });
      }
      refreshAll(ctx.id);
      showToast('Prescription deleted');
    } catch (error) {
      Alert.alert('Could not delete', errorMessage(error));
    } finally {
      setWorking(false);
    }
  };

  const confirmStop = (ctx: DeleteContext) => {
    Alert.alert(
      'Stop reminders?',
      'Alarms for this prescription will stop. The prescription and its dose history stay.',
      [
        { text: 'Keep reminders', style: 'cancel' },
        { text: 'Stop reminders', onPress: () => void runStop(ctx) },
      ],
    );
  };

  const confirmDelete = (ctx: DeleteContext) => {
    if (ctx.remindersOn) {
      Alert.alert(
        'Stop reminders or delete?',
        'Stop reminders turns off its alarms and keeps the prescription and dose history. Delete removes everything, including the history.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Stop reminders', onPress: () => void runStop(ctx) },
          { text: 'Delete', style: 'destructive', onPress: () => void runDelete(ctx) },
        ],
      );
      return;
    }
    const { title, message } = deleteCopy(ctx);
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void runDelete(ctx) },
    ]);
  };

  const actions: SheetAction[] = context
    ? [
        ...(context.remindersOn
          ? [{ label: 'Stop reminders', icon: 'bell-off' as const, onPress: () => confirmStop(context) }]
          : []),
        {
          label: 'Delete prescription',
          icon: 'trash-2',
          danger: true,
          onPress: () => confirmDelete(context),
        },
      ]
    : [];

  const sheet: ReactNode = (
    <ActionSheet
      visible={context !== null}
      title="Prescription"
      actions={actions}
      onClose={() => setContext(null)}
    />
  );

  return { open, busy: loading || working, sheet };
}

// Header button for prescription screens.
export function PrescriptionMenu({ prescriptionId }: { prescriptionId: string | undefined }) {
  const theme = useRoleTheme();
  const { open, busy, sheet } = usePrescriptionActions({ leave: true });

  return (
    <>
      {busy ? (
        <ActivityIndicator color={theme.accent} style={{ width: sizes.touch }} />
      ) : (
        <IconButton
          icon="more-horizontal"
          accessibilityLabel="Prescription options"
          onPress={() => (prescriptionId ? void open(prescriptionId) : undefined)}
        />
      )}
      {sheet}
    </>
  );
}
