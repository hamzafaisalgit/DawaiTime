import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import {
  AppHeader,
  Badge,
  Button,
  Card,
  DocumentRow,
  IconButton,
  Screen,
  Text,
  TextField,
} from '@/components';
import { errorMessage } from '@/lib/errors';
import { addressFor, getCurrentCoordinates, type Coordinates } from '@/services/location';
import {
  DOCUMENT_TYPES,
  listDocuments,
  resubmitPharmacy,
  saveDetails,
  submitPharmacy,
  uploadDocument,
} from '@/services/pharmacy';
import { pickImage, PermissionDeniedError, type ImageSource } from '@/services/storage';
import { useAuthStore } from '@/stores/authStore';
import { spacing, useColors, useThemedStyles, type RoleTheme } from '@/theme';
import type { DocType } from '@/types/models';

interface FieldErrors {
  name?: string;
  pharmacistName?: string;
  address?: string;
}

export default function PharmacyRegisterScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);
  const pharmacy = useAuthStore((s) => s.pharmacy);
  const setPharmacy = useAuthStore((s) => s.setPharmacy);
  const signOut = useAuthStore((s) => s.signOut);

  const [name, setName] = useState(pharmacy?.name ?? '');
  const [pharmacistName, setPharmacistName] = useState(
    pharmacy?.pharmacist_name ?? profile?.full_name ?? '',
  );
  const [address, setAddress] = useState(pharmacy?.address ?? '');
  const [ntn, setNtn] = useState(pharmacy?.ntn ?? '');
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [uploadingType, setUploadingType] = useState<DocType | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const docsQuery = useQuery({
    queryKey: ['pharmacy-documents', pharmacy?.id],
    queryFn: () => listDocuments(pharmacy?.id ?? ''),
    enabled: Boolean(pharmacy),
  });
  const uploaded = new Set(docsQuery.data?.map((d) => d.type) ?? []);

  const isResubmission = pharmacy?.status === 'info_requested';
  const hasLocation = coords !== null || Boolean(pharmacy?.location);
  const dirty =
    !pharmacy ||
    coords !== null ||
    name.trim() !== pharmacy.name ||
    pharmacistName.trim() !== pharmacy.pharmacist_name ||
    address.trim() !== pharmacy.address ||
    ntn.trim() !== (pharmacy.ntn ?? '');
  const detailsReady = Boolean(pharmacy) && uploaded.size === DOCUMENT_TYPES.length && ntn.trim() !== '';
  const canSubmit = detailsReady && hasLocation;

  const validate = (): boolean => {
    const found: FieldErrors = {};
    if (!name.trim()) found.name = 'Enter the shop name.';
    if (!pharmacistName.trim()) found.pharmacistName = 'Enter the pharmacist in charge.';
    if (!address.trim()) found.address = 'Enter the shop address or use your location.';
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  const save = async (): Promise<boolean> => {
    if (!profile || !validate()) return false;
    setSaving(true);
    try {
      const saved = await saveDetails(profile.id, pharmacy, {
        name,
        pharmacistName,
        address,
        ntn,
        coords,
      });
      setPharmacy(saved);
      setCoords(null);
      return true;
    } catch (error) {
      Alert.alert('Could not save details', errorMessage(error));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const locateShop = async () => {
    setLocating(true);
    try {
      const current = await getCurrentCoordinates();
      setCoords(current);
      const found = await addressFor(current);
      if (found) setAddress(found);
    } catch (error) {
      Alert.alert('Location unavailable', errorMessage(error));
    } finally {
      setLocating(false);
    }
  };

  const uploadFrom = async (type: DocType, source: ImageSource) => {
    if (!pharmacy) return;
    try {
      const uri = await pickImage(source);
      if (!uri) return;
      setUploadingType(type);
      await uploadDocument(pharmacy.id, type, uri);
      await queryClient.invalidateQueries({ queryKey: ['pharmacy-documents', pharmacy.id] });
    } catch (error) {
      const title = error instanceof PermissionDeniedError ? 'Permission needed' : 'Upload failed';
      Alert.alert(title, errorMessage(error));
    } finally {
      setUploadingType(null);
    }
  };

  const chooseSource = (type: DocType, label: string) => {
    Alert.alert(label, 'Make sure the whole document is visible and readable.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Gallery', onPress: () => void uploadFrom(type, 'library') },
      { text: 'Camera', onPress: () => void uploadFrom(type, 'camera') },
    ]);
  };

  const submit = async () => {
    if (dirty && !(await save())) return;
    setSubmitting(true);
    try {
      const result = isResubmission ? await resubmitPharmacy() : await submitPharmacy();
      setPharmacy(result);
      router.replace('/pending');
    } catch (error) {
      Alert.alert('Could not submit', errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const canGoBack = router.canGoBack();

  return (
    <Screen
      header={
        <AppHeader
          title={isResubmission ? 'Update your application' : 'Register your pharmacy'}
          subtitle="Step 1 shop details, step 2 documents"
          back={canGoBack}
          right={
            canGoBack ? undefined : (
              <IconButton icon="log-out" accessibilityLabel="Sign out" onPress={() => void signOut()} />
            )
          }
        />
      }
      footer={
        <>
          <Button
            label={isResubmission ? 'Resubmit for review' : 'Submit for review'}
            onPress={submit}
            loading={submitting}
            disabled={!canSubmit || saving || uploadingType !== null}
          />
          {!hasLocation ? (
            <Text variant="caption" color={shared.danger} align="center">
              Pin your shop&apos;s location so nearby patients can find you.
            </Text>
          ) : null}
          {!detailsReady ? (
            <Text variant="caption" color={shared.textSecondary} align="center">
              Upload all 4 documents and add your NTN number to submit.
            </Text>
          ) : null}
        </>
      }
    >
      {isResubmission && pharmacy?.admin_note ? (
        <Card style={styles.noteCard}>
          <Text variant="label" color={shared.warningText}>
            Admin note
          </Text>
          <Text>{pharmacy.admin_note}</Text>
        </Card>
      ) : null}

      <Card>
        <Text variant="heading">Shop details</Text>
        <TextField label="Shop name" value={name} onChangeText={setName} error={errors.name} placeholder="Shifa Medical Store" />
        <TextField
          label="Pharmacist in charge"
          value={pharmacistName}
          onChangeText={setPharmacistName}
          error={errors.pharmacistName}
          autoCapitalize="words"
        />
        <TextField
          label="Address"
          value={address}
          onChangeText={setAddress}
          error={errors.address}
          multiline
          placeholder="Shop number, street, area, city"
        />
        <View style={styles.locationRow}>
          <Button
            label={hasLocation ? 'Update my location' : 'Use my current location'}
            icon="map-pin"
            variant="secondary"
            size="sm"
            fullWidth={false}
            loading={locating}
            onPress={locateShop}
          />
          {hasLocation ? (
            <Badge label={coords ? 'Location found, save to keep' : 'Location pinned'} tone="success" />
          ) : null}
        </View>
        {!hasLocation ? (
          <Text variant="caption" color={shared.textSecondary}>
            Stand inside your shop and tap the button so nearby patients can find you.
          </Text>
        ) : null}
        <TextField
          label="NTN number"
          value={ntn}
          onChangeText={setNtn}
          autoCapitalize="characters"
          placeholder="1234567-8"
        />
        <Button
          label={pharmacy ? 'Save changes' : 'Save and continue'}
          variant={pharmacy && !dirty ? 'secondary' : 'primary'}
          onPress={() => void save()}
          loading={saving}
          disabled={Boolean(pharmacy) && !dirty}
        />
      </Card>

      <Card>
        <Text variant="heading">Documents</Text>
        <Text variant="caption" color={shared.textSecondary}>
          {pharmacy
            ? 'Clear photos of each document. Only DawaiYaad admins can see them.'
            : 'Save your shop details first, then upload documents.'}
        </Text>
        {DOCUMENT_TYPES.map(({ type, label }) => (
          <DocumentRow
            key={type}
            label={label}
            uploaded={uploaded.has(type)}
            uploading={uploadingType === type}
            disabled={!pharmacy || uploadingType !== null}
            onPress={() => chooseSource(type, label)}
          />
        ))}
      </Card>
    </Screen>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    noteCard: { backgroundColor: colors.warningBg, borderColor: colors.warningBg },
    locationRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  });
