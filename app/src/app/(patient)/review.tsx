import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, View } from 'react-native';

import {
  AppHeader,
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  Screen,
  Text,
  TextField,
} from '@/components';
import { MedicineCard } from '@/components/MedicineCard';
import { PrescriptionMenu } from '@/components/PrescriptionActions';
import { PhotoViewer } from '@/components/PhotoViewer';
import { useItemsEditor, type SaveState } from '@/hooks/useItemsEditor';
import { useT, type TranslationKey } from '@/i18n';
import { errorMessage } from '@/lib/errors';
import { FunctionCallError } from '@/lib/functions';
import {
  extractMedicines,
  fetchPrescription,
  loadSampleItems,
  signedPhotoUrls,
  updateDoctorName,
  type PrescriptionWithItems,
} from '@/services/prescriptions';
import { spacing, useColors, useThemedStyles, type RoleTheme } from '@/theme';

const READ_ERRORS: Record<string, { title: TranslationKey; message: TranslationKey }> = {
  not_a_prescription: { title: 'review.notRx', message: 'review.notRxBody' },
  unreadable: { title: 'review.unreadable', message: 'review.unreadableBody' },
  timeout: { title: 'review.timeout', message: 'review.timeoutBody' },
  network: { title: 'review.network', message: 'review.networkBody' },
};
const DEFAULT_READ_ERROR = { title: 'review.failed', message: 'review.failedBody' } as const;

export default function ReviewScreen() {
  const styles = useThemedStyles(makeStyles);
  const { id, ocrError } = useLocalSearchParams<{ id: string; ocrError?: string }>();
  const t = useT();
  const query = useQuery({
    queryKey: ['prescription', id],
    queryFn: () => fetchPrescription(id),
    enabled: Boolean(id),
  });

  if (!query.data) {
    return (
      <Screen header={<AppHeader title={t('review.title')} />} scroll={false}>
        {query.isError ? (
          <EmptyState
            icon="alert-circle"
            title={t('actions.openFailed')}
            message={errorMessage(query.error)}
            actionLabel={t('common.tryAgain')}
            onAction={() => void query.refetch()}
          />
        ) : (
          <ActivityIndicator style={styles.loading} />
        )}
      </Screen>
    );
  }

  // Remount the editor whenever the server copy is reloaded (after a retry or the sample).
  return (
    <ReviewEditor
      key={query.dataUpdatedAt}
      prescription={query.data}
      initialError={query.data.prescription_items.length === 0 ? (ocrError ?? null) : null}
      onReload={async () => {
        await query.refetch();
      }}
    />
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const t = useT();
  if (state === 'idle') return null;
  const label =
    state === 'saving' ? t('review.saving') : state === 'saved' ? t('review.saved') : t('review.notSaved');
  const color = state === 'error' ? shared.danger : shared.textSecondary;
  return (
    <View style={styles.saveIndicator} accessibilityLiveRegion="polite">
      {state === 'saved' ? <Icon name="check" size={14} color={color} /> : null}
      <Text variant="caption" color={color}>
        {label}
      </Text>
    </View>
  );
}

interface ReviewEditorProps {
  prescription: PrescriptionWithItems;
  initialError: string | null;
  onReload: () => Promise<void>;
}

function ReviewEditor({ prescription, initialError, onReload }: ReviewEditorProps) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const t = useT();
  const queryClient = useQueryClient();
  const editor = useItemsEditor(prescription.id, prescription.prescription_items);
  const [doctorName, setDoctorName] = useState(prescription.doctor_name ?? '');
  const doctorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [readError, setReadError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState<'reading' | 'sample' | 'adding' | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const photo = useQuery({
    queryKey: ['prescription-photo', prescription.image_path],
    queryFn: async () =>
      prescription.image_path
        ? ((await signedPhotoUrls([prescription.image_path]))[prescription.image_path] ?? null)
        : null,
    staleTime: 30 * 60_000,
  });

  const items = editor.items;
  const hasItems = items.length > 0;
  const allNamed = items.every((i) => i.medicine_name.trim().length > 0);
  const failure = readError ? (READ_ERRORS[readError] ?? DEFAULT_READ_ERROR) : null;

  const changeDoctor = (text: string) => {
    setDoctorName(text);
    if (doctorTimer.current) clearTimeout(doctorTimer.current);
    doctorTimer.current = setTimeout(() => {
      void updateDoctorName(prescription.id, text).catch(() => undefined);
    }, 700);
  };

  const retryReading = async () => {
    setBusy('reading');
    try {
      await extractMedicines(prescription.id);
      setReadError(null);
      await onReload();
    } catch (error) {
      setReadError(error instanceof FunctionCallError ? error.code : 'model_error');
    } finally {
      setBusy(null);
    }
  };

  const loadSample = async () => {
    setBusy('sample');
    try {
      await loadSampleItems(prescription.id);
      await onReload();
    } catch (error) {
      Alert.alert(t('review.sampleFailed'), errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const addMedicine = async () => {
    setBusy('adding');
    try {
      await editor.add();
    } catch (error) {
      Alert.alert(t('review.addFailed'), errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const removeMedicine = (itemId: string) => {
    editor.remove(itemId).catch((error: unknown) => {
      Alert.alert(t('review.removeFailed'), errorMessage(error));
    });
  };

  const leaveTo = async (pathname: '/choose-pharmacies' | '/schedule') => {
    setLeaving(true);
    const saved = await editor.flushAll();
    setLeaving(false);
    if (!saved) {
      Alert.alert(t('review.notSaved'), t('review.notSavedBody'));
      return;
    }
    void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
    router.push({ pathname, params: { id: prescription.id } });
  };

  return (
    <Screen
      header={
        <AppHeader
          title={t('review.title')}
          subtitle={t('review.subtitle')}
          right={
            <>
              <SaveIndicator state={editor.saveState} />
              <PrescriptionMenu prescriptionId={prescription.id} />
            </>
          }
        />
      }
      footer={
        <>
          <Button
            label={t('review.send')}
            icon="send"
            onPress={() => void leaveTo('/choose-pharmacies')}
            disabled={!hasItems || !allNamed || busy !== null}
            loading={leaving}
          />
          <Button
            label={t('review.skip')}
            variant="ghost"
            size="sm"
            onPress={() => void leaveTo('/schedule')}
            disabled={!hasItems || !allNamed || busy !== null || leaving}
          />
        </>
      }
    >
      <Card>
        <View style={styles.photoRow}>
          <Pressable
            onPress={() => setViewerOpen(true)}
            disabled={!photo.data}
            accessibilityRole="imagebutton"
            accessibilityLabel={t('review.openPhoto')}
          >
            {photo.data ? (
              <Image source={{ uri: photo.data }} style={styles.thumb} />
            ) : (
              <View style={[styles.thumb, styles.thumbEmpty]}>
                <Icon name="image" size={22} color={shared.textMuted} />
              </View>
            )}
          </Pressable>
          <View style={styles.flex}>
            <Badge label={t('common.unverified')} tone="warning" icon="alert-circle" />
            <Text variant="caption" color={shared.textSecondary}>
              {t('review.notChecked')}
            </Text>
          </View>
        </View>
        <TextField
          label={t('review.doctor')}
          value={doctorName}
          onChangeText={changeDoctor}
          placeholder={t('review.optional')}
          autoCapitalize="words"
        />
      </Card>

      {!hasItems ? (
        <Card style={failure ? styles.failure : undefined}>
          <Text variant="heading">{failure ? t(failure.title) : t('review.addTitle')}</Text>
          <Text color={shared.textSecondary}>
            {failure ? t(failure.message) : t('review.addBody')}
          </Text>
          <Button
            label={busy === 'reading' ? t('review.readingNow') : t('common.tryAgain')}
            icon="refresh-cw"
            onPress={() => void retryReading()}
            loading={busy === 'reading'}
            disabled={busy !== null}
          />
          <Button
            label={t('review.manual')}
            icon="edit-3"
            variant="secondary"
            onPress={() => void addMedicine()}
            disabled={busy !== null}
          />
          <Button
            label={t('review.sample')}
            variant="ghost"
            onPress={() => void loadSample()}
            loading={busy === 'sample'}
            disabled={busy !== null}
          />
        </Card>
      ) : null}

      {items.map((item, index) => (
        <MedicineCard
          key={item.id}
          item={item}
          index={index}
          onChange={(patch) => editor.change(item.id, patch)}
          onDelete={() => removeMedicine(item.id)}
        />
      ))}

      {hasItems ? (
        <Button
          label={t('review.addMedicine')}
          icon="plus"
          variant="secondary"
          onPress={() => void addMedicine()}
          loading={busy === 'adding'}
          disabled={busy !== null}
        />
      ) : null}

      <PhotoViewer uri={photo.data ?? null} visible={viewerOpen} onClose={() => setViewerOpen(false)} />
    </Screen>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    loading: { marginTop: spacing.xxxl },
    flex: { flex: 1, gap: spacing.xs },
    photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    thumb: { width: 72, height: 96, borderRadius: 12, backgroundColor: colors.border },
    thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
    failure: { backgroundColor: colors.warningBg, borderColor: colors.warningBg },
    saveIndicator: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: spacing.sm },
  });
