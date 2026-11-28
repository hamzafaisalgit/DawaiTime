import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert } from 'react-native';

import { useT, type Translate } from '@/i18n';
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

function deleteCopy(ctx: DeleteContext, t: Translate): { title: string; message: string } {
  const permanent = t('actions.permanent');
  if (ctx.heldAt) {
    return {
      title: t('actions.cancelReservationTitle'),
      message: `${t('actions.cancelReservationBody', { pharmacy: ctx.heldAt })} ${permanent}`,
    };
  }
  const title = t('actions.deleteTitle');
  if (ctx.openRequests > 0) {
    return { title, message: `${t('actions.openRequestsBody')} ${permanent}` };
  }
  switch (ctx.status) {
    case 'scanned':
      return { title, message: `${t('actions.scannedBody')} ${permanent}` };
    case 'sent':
      return { title, message: `${t('actions.sentBody')} ${permanent}` };
    case 'collected':
    case 'active':
      return { title, message: `${t('actions.activeBody')} ${permanent}` };
    default:
      return { title, message: `${t('actions.defaultBody')} ${permanent}` };
  }
}

// The ⋯ menu and long-press actions for one prescription. `leave` sends the user home after a
// delete, for screens that show the deleted prescription.
export function usePrescriptionActions({ leave = false }: { leave?: boolean } = {}) {
  const queryClient = useQueryClient();
  const t = useT();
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
      Alert.alert(t('actions.openFailed'), errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const runStop = async (ctx: DeleteContext) => {
    setWorking(true);
    try {
      await stopReminders(ctx.alarmIds);
      refreshAll(ctx.id);
      showToast(t('actions.remindersStopped'), t('actions.remindersStoppedBody'));
    } catch (error) {
      Alert.alert(t('actions.stopFailed'), errorMessage(error));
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
      showToast(t('actions.deleted'));
    } catch (error) {
      Alert.alert(t('actions.deleteFailed'), errorMessage(error));
    } finally {
      setWorking(false);
    }
  };

  const confirmStop = (ctx: DeleteContext) => {
    Alert.alert(t('actions.stopTitle'), t('actions.stopBody'), [
      { text: t('actions.keepReminders'), style: 'cancel' },
      { text: t('actions.stopReminders'), onPress: () => void runStop(ctx) },
    ]);
  };

  const confirmDelete = (ctx: DeleteContext) => {
    if (ctx.remindersOn) {
      Alert.alert(t('actions.stopOrDeleteTitle'), t('actions.stopOrDeleteBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('actions.stopReminders'), onPress: () => void runStop(ctx) },
        { text: t('actions.delete'), style: 'destructive', onPress: () => void runDelete(ctx) },
      ]);
      return;
    }
    const { title, message } = deleteCopy(ctx, t);
    Alert.alert(title, message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('actions.delete'), style: 'destructive', onPress: () => void runDelete(ctx) },
    ]);
  };

  const actions: SheetAction[] = context
    ? [
        ...(context.remindersOn
          ? [{ label: t('actions.stopReminders'), icon: 'bell-off' as const, onPress: () => confirmStop(context) }]
          : []),
        {
          label: t('actions.deletePrescription'),
          icon: 'trash-2',
          danger: true,
          onPress: () => confirmDelete(context),
        },
      ]
    : [];

  const sheet: ReactNode = (
    <ActionSheet
      visible={context !== null}
      title={t('common.prescription')}
      actions={actions}
      onClose={() => setContext(null)}
    />
  );

  return { open, busy: loading || working, sheet };
}

// Header button for prescription screens.
export function PrescriptionMenu({ prescriptionId }: { prescriptionId: string | undefined }) {
  const theme = useRoleTheme();
  const t = useT();
  const { open, busy, sheet } = usePrescriptionActions({ leave: true });

  return (
    <>
      {busy ? (
        <ActivityIndicator color={theme.accent} style={{ width: sizes.touch }} />
      ) : (
        <IconButton
          icon="more-horizontal"
          accessibilityLabel={t('actions.menuA11y')}
          onPress={() => (prescriptionId ? void open(prescriptionId) : undefined)}
        />
      )}
      {sheet}
    </>
  );
}
