import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, EmptyState, Icon, IconButton, Screen, Text } from '@/components';
import { PersonFormModal } from '@/components/PersonFormModal';
import { RecipientPicker } from '@/components/RecipientPicker';
import { CARE_RECIPIENTS_KEY, useCareRecipients } from '@/hooks/useCareRecipients';
import { useT } from '@/i18n';
import { errorMessage } from '@/lib/errors';
import { FunctionCallError } from '@/lib/functions';
import { addCareRecipient, lastUsedRecipient, rememberRecipient } from '@/services/careRecipients';
import { createScannedPrescription, extractMedicines } from '@/services/prescriptions';
import { pickImage, PermissionDeniedError } from '@/services/storage';
import { useAuthStore } from '@/stores/authStore';
import { fixedColors, spacing, useColors, useThemedStyles, type RoleTheme } from '@/theme';

type Step = 'uploading' | 'reading';

const GUIDE = 36;

function CornerGuides() {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.guides} pointerEvents="none">
      <View style={[styles.corner, styles.topLeft]} />
      <View style={[styles.corner, styles.topRight]} />
      <View style={[styles.corner, styles.bottomLeft]} />
      <View style={[styles.corner, styles.bottomRight]} />
    </View>
  );
}

function ProgressSteps({ step }: { step: Step }) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const t = useT();
  const steps: { key: Step; label: string }[] = [
    { key: 'uploading', label: t('scan.uploading') },
    { key: 'reading', label: t('scan.reading') },
  ];
  const currentIndex = steps.findIndex((s) => s.key === step);

  return (
    <View style={styles.progress} accessibilityLiveRegion="polite">
      {steps.map((s, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        return (
          <View key={s.key} style={styles.progressRow}>
            {done ? (
              <Icon name="check-circle" size={22} color={shared.white} />
            ) : active ? (
              <ActivityIndicator color={shared.white} />
            ) : (
              <Icon name="circle" size={22} color="rgba(255,255,255,0.5)" />
            )}
            <Text variant="bodyStrong" color={active || done ? shared.white : 'rgba(255,255,255,0.6)'}>
              {s.label}
              {active ? '…' : ''}
            </Text>
          </View>
        );
      })}
      {step === 'reading' ? (
        <Text variant="caption" color="rgba(255,255,255,0.8)">
          {t('scan.wait')}
        </Text>
      ) : null}
    </View>
  );
}

interface PreviewOverlayProps {
  uri: string | null;
  step: Step | null;
  onRetake: () => void;
  onConfirm: () => void;
  // Caregivers choose who the prescription is for before it uploads.
  picker?: ReactNode;
}

function PreviewOverlay({ uri, step, onRetake, onConfirm, picker }: PreviewOverlayProps) {
  const styles = useThemedStyles(makeStyles);
  const t = useT();
  if (!uri) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={styles.black}>
        <Image source={{ uri }} style={styles.preview} resizeMode="contain" />
        <SafeAreaView edges={['bottom']} style={styles.previewBar}>
          {step ? (
            <ProgressSteps step={step} />
          ) : picker ? (
            picker
          ) : (
            <View style={styles.previewButtons}>
              <Button
                label={t('scan.retake')}
                variant="secondary"
                icon="rotate-ccw"
                fullWidth={false}
                style={styles.flex}
                onPress={onRetake}
              />
              <Button label={t('scan.usePhoto')} icon="check" fullWidth={false} style={styles.flex} onPress={onConfirm} />
            </View>
          )}
        </SafeAreaView>
      </View>
    </View>
  );
}

export default function ScanScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const t = useT();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [flash, setFlash] = useState<'off' | 'on'>('off');
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const { isCaregiver, recipients } = useCareRecipients();
  const [choosing, setChoosing] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [addingPerson, setAddingPerson] = useState(false);
  const lastUsed = useQuery({
    queryKey: ['last-recipient', profile?.id],
    queryFn: () => lastUsedRecipient(profile?.id ?? ''),
    enabled: isCaregiver && Boolean(profile),
  });
  const known = (id: string | null | undefined) => (id && recipients.some((r) => r.id === id) ? id : null);
  const recipientId = known(picked) ?? known(lastUsed.data) ?? recipients[0]?.id ?? null;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const fromGallery = async () => {
    try {
      const uri = await pickImage('library');
      if (uri) setPhotoUri(uri);
    } catch (error) {
      Alert.alert(t('scan.photosFailed'), errorMessage(error));
    }
  };

  const capture = async () => {
    if (!camera.current || capturing) return;
    setCapturing(true);
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.85 });
      if (photo?.uri) setPhotoUri(photo.uri);
    } catch (error) {
      Alert.alert(t('scan.captureFailed'), errorMessage(error));
    } finally {
      setCapturing(false);
    }
  };

  const confirmPhoto = async (forRecipient: string | null = null) => {
    if (!photoUri) return;
    if (!profile) {
      Alert.alert(t('scan.signInNeeded'), t('scan.signInBody'));
      return;
    }
    setStep('uploading');
    let prescriptionId: string;
    try {
      prescriptionId = await createScannedPrescription(profile.id, photoUri, forRecipient);
      if (forRecipient) void rememberRecipient(profile.id, forRecipient);
    } catch (error) {
      setStep(null);
      const title = error instanceof PermissionDeniedError ? t('scan.permissionNeeded') : t('scan.uploadFailed');
      Alert.alert(title, errorMessage(error));
      return;
    }

    setStep('reading');
    let ocrError: string | undefined;
    try {
      await extractMedicines(prescriptionId);
    } catch (error) {
      ocrError = error instanceof FunctionCallError ? error.code : 'model_error';
    }
    void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
    router.replace({
      pathname: '/review',
      params: ocrError ? { id: prescriptionId, ocrError } : { id: prescriptionId },
    });
  };

  const addPerson = async (name: string, relation: string) => {
    if (!profile) throw new Error(t('errors.signInAgain'));
    const person = await addCareRecipient(profile.id, name, relation);
    await queryClient.invalidateQueries({ queryKey: CARE_RECIPIENTS_KEY });
    setPicked(person.id);
  };

  const overlay = (
    <>
      <PreviewOverlay
        uri={photoUri}
        step={step}
        onRetake={() => {
          setChoosing(false);
          setPhotoUri(null);
        }}
        onConfirm={() => (isCaregiver ? setChoosing(true) : void confirmPhoto())}
        picker={
          choosing ? (
            <RecipientPicker
              recipients={recipients}
              selectedId={recipientId}
              onSelect={setPicked}
              onAdd={() => setAddingPerson(true)}
              onBack={() => setChoosing(false)}
              onContinue={() => void confirmPhoto(recipientId)}
            />
          ) : undefined
        }
      />
      <PersonFormModal
        visible={addingPerson}
        title={t('care.addPerson')}
        submitLabel={t('common.add')}
        onClose={() => setAddingPerson(false)}
        onSubmit={addPerson}
      />
    </>
  );

  if (!permission) {
    return <View style={styles.black} />;
  }

  if (!permission.granted) {
    return (
      <Screen scroll={false}>
        <View style={styles.permission}>
          <EmptyState
            icon="camera-off"
            title={t('scan.cameraNeeded')}
            message={t('scan.cameraWhy')}
          />
          {permission.canAskAgain ? (
            <Button label={t('scan.allowCamera')} icon="camera" onPress={() => void requestPermission()} />
          ) : (
            <Button label={t('scan.openSettings')} icon="settings" onPress={() => void Linking.openSettings()} />
          )}
          <Button label={t('scan.gallery')} icon="image" variant="secondary" onPress={fromGallery} />
          <Button label={t('common.cancel')} variant="ghost" onPress={close} />
        </View>
        {overlay}
      </Screen>
    );
  }

  return (
    <View style={styles.black}>
      <StatusBar style="light" />
      <CameraView
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing="back"
        flash={flash}
        onCameraReady={() => setCameraReady(true)}
      />
      <CornerGuides />

      <SafeAreaView edges={['top']} style={styles.topBar}>
        <IconButton icon="x" accessibilityLabel={t('scan.close')} onPress={close} color={shared.white} background="rgba(0,0,0,0.35)" />
        <Text variant="bodyStrong" color={shared.white} style={styles.flexText} align="center">
          {t('scan.fit')}
        </Text>
        <IconButton
          icon={flash === 'on' ? 'zap' : 'zap-off'}
          accessibilityLabel={flash === 'on' ? t('scan.flashOff') : t('scan.flashOn')}
          onPress={() => setFlash((f) => (f === 'on' ? 'off' : 'on'))}
          color={shared.white}
          background="rgba(0,0,0,0.35)"
        />
      </SafeAreaView>

      <SafeAreaView edges={['bottom']} style={styles.bottomBar}>
        <IconButton icon="image" accessibilityLabel={t('scan.gallery')} onPress={() => void fromGallery()} color={shared.white} background="rgba(0,0,0,0.35)" size={24} />
        <Pressable
          onPress={() => void capture()}
          disabled={!cameraReady || capturing}
          accessibilityRole="button"
          accessibilityLabel={t('scan.takePhoto')}
          style={({ pressed }) => [styles.shutter, pressed && styles.shutterPressed]}
        >
          {capturing ? <ActivityIndicator color={fixedColors.alarmAccent} /> : <View style={styles.shutterInner} />}
        </Pressable>
        <View style={styles.spacer} />
      </SafeAreaView>

      {overlay}
    </View>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    black: { flex: 1, backgroundColor: '#000' },
    flex: { flex: 1 },
    flexText: { flex: 1, paddingHorizontal: spacing.sm },
    permission: { flex: 1, justifyContent: 'center', gap: spacing.sm },
    guides: {
      position: 'absolute',
      top: '16%',
      bottom: '22%',
      left: '7%',
      right: '7%',
    },
    corner: { position: 'absolute', width: GUIDE, height: GUIDE, borderColor: colors.white },
    topLeft: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 },
    topRight: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 },
    bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 },
    bottomRight: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 },
    topBar: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
    },
    bottomBar: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.xxl,
      paddingBottom: spacing.xxl,
    },
    shutter: {
      width: 78,
      height: 78,
      borderRadius: 39,
      borderWidth: 5,
      borderColor: colors.white,
      alignItems: 'center',
      justifyContent: 'center',
    },
    shutterPressed: { opacity: 0.7 },
    shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.white },
    spacer: { width: 44 },
    preview: { flex: 1, width: '100%' },
    previewBar: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.lg },
    previewButtons: { flexDirection: 'row', gap: spacing.md },
    progress: { gap: spacing.md, paddingVertical: spacing.sm },
    progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  });
