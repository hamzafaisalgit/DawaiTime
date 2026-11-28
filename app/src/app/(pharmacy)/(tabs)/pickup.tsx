import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, StyleSheet, View } from 'react-native';

import {
  AppHeader,
  Badge,
  Button,
  Card,
  EmptyState,
  Screen,
  Text,
  TextField,
} from '@/components';
import { formatClockTime, formatRupees } from '@/lib/format';
import { FunctionCallError } from '@/lib/functions';
import { errorMessage } from '@/lib/errors';
import {
  confirmPickup,
  lookupPickup,
  type PickupKey,
  type PickupLookup,
} from '@/services/pharmacyInbox';
import { spacing, useColors, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

const QR_PREFIX = 'dawaiyaad:pickup:';

const PICKUP_ERRORS: Record<string, string> = {
  not_found: 'No reservation matches this code. Check the code with the patient.',
  wrong_pharmacy: 'This reservation is for a different pharmacy.',
  already_collected: 'This order was already handed over.',
  expired: 'This reservation has expired. Ask the patient to reserve again.',
  cancelled: 'This reservation was cancelled by the patient.',
  bad_request: 'That is not a valid pickup code. Codes look like DT-1234.',
};

function pickupError(error: unknown): string {
  if (error instanceof FunctionCallError) return PICKUP_ERRORS[error.code] ?? error.message;
  return errorMessage(error);
}

// Old "DY-" and new "DT-" codes share one set of digits; the server matches either prefix.
function normaliseCode(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  return digits.length === 4 ? `DT-${digits}` : null;
}

function OrderDetails({
  order,
  confirming,
  onConfirm,
  onCancel,
}: {
  order: PickupLookup;
  confirming: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const theme = useRoleTheme();
  const status = order.reservation.status;
  const available = order.items.filter((i) => i.availability !== 'out');

  return (
    <>
      <Card>
        <View style={styles.rowBetween}>
          <Text variant="title" color={theme.accent}>
            {order.reservation.pickup_code}
          </Text>
          {status === 'collected' ? (
            <Badge label="Already handed over" tone="success" />
          ) : status === 'expired' ? (
            <Badge label="Expired" tone="danger" />
          ) : (
            <Badge label={`Held until ${formatClockTime(order.reservation.held_until)}`} tone="info" />
          )}
        </View>
        <Text variant="heading">{order.patient.full_name || 'Patient'}</Text>
        {order.patient.phone ? (
          <Button
            label={order.patient.phone}
            icon="phone"
            variant="ghost"
            size="sm"
            fullWidth={false}
            onPress={() => void Linking.openURL(`tel:${order.patient.phone}`)}
          />
        ) : null}
      </Card>

      <Card>
        <Text variant="label" color={shared.textSecondary}>
          Items to hand over
        </Text>
        {available.map((item) => (
          <View key={item.id} style={styles.rowBetween}>
            <View style={styles.flex}>
              <Text variant="bodyStrong">
                {item.availability === 'same_salt' && item.substitute_name
                  ? item.substitute_name
                  : `${item.medicine_name} ${item.strength ?? ''}`.trim()}
              </Text>
              <Text variant="caption" color={shared.textSecondary}>
                {item.total_qty ? `Qty ${item.total_qty}` : 'Qty as prescribed'}
                {item.availability === 'same_salt' ? ` · instead of ${item.medicine_name}` : ''}
              </Text>
            </View>
            <Text variant="bodyStrong" color={shared.price}>
              {formatRupees(item.price)}
            </Text>
          </View>
        ))}
        <View style={[styles.rowBetween, styles.totalRow]}>
          <Text variant="heading">Total</Text>
          <Text variant="heading" color={shared.price}>
            {formatRupees(order.total)}
          </Text>
        </View>
      </Card>

      {status === 'reserved' ? (
        <Button label="Mark as handed over" icon="check" onPress={onConfirm} loading={confirming} />
      ) : (
        <Text color={shared.textSecondary} align="center">
          {status === 'collected' ? PICKUP_ERRORS.already_collected : PICKUP_ERRORS.expired}
        </Text>
      )}
      <Button label="Scan another" variant="ghost" onPress={onCancel} disabled={confirming} />
    </>
  );
}

export default function PickupScanScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(false);
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState<PickupKey | null>(null);
  const [order, setOrder] = useState<PickupLookup | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  // Barcode events fire many times per second; only handle one at a time.
  const handling = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const reset = () => {
    setKey(null);
    setOrder(null);
    setDone(false);
    setCode('');
    setCodeError(null);
    handling.current = false;
  };

  const lookup = async (next: PickupKey) => {
    setBusy(true);
    try {
      const result = await lookupPickup(next);
      setKey(next);
      setOrder(result);
    } catch (error) {
      Alert.alert('Could not find the order', pickupError(error));
      handling.current = false;
    } finally {
      setBusy(false);
    }
  };

  const onScanned = (result: BarcodeScanningResult) => {
    if (handling.current) return;
    handling.current = true;
    if (!result.data.startsWith(QR_PREFIX)) {
      Alert.alert('Not a DawaiTime code', 'Ask the patient to open their reservation QR code.', [
        { text: 'OK', onPress: () => (handling.current = false) },
      ]);
      return;
    }
    void lookup({ token: result.data.slice(QR_PREFIX.length) });
  };

  const submitCode = () => {
    const normalised = normaliseCode(code);
    if (!normalised) {
      setCodeError('Enter the 4 digits of the code, for example DT-1234.');
      return;
    }
    setCodeError(null);
    void lookup({ code: normalised });
  };

  const confirm = async () => {
    if (!key) return;
    setConfirming(true);
    try {
      await confirmPickup(key);
      setDone(true);
    } catch (error) {
      Alert.alert('Could not mark as handed over', pickupError(error));
    } finally {
      setConfirming(false);
    }
  };

  if (done) {
    return (
      <Screen header={<AppHeader title="Pickup" back={false} />} edges={['top']}>
        <EmptyState
          icon="check-circle"
          title="Handed over"
          message="The patient's alarms can now be set."
        />
        <Button
          label="Back to requests"
          onPress={() => {
            reset();
            router.navigate('/requests');
          }}
        />
        <Button label="Scan another" variant="secondary" onPress={reset} />
      </Screen>
    );
  }

  if (order) {
    return (
      <Screen header={<AppHeader title="Order details" back={false} />} edges={['top']}>
        <OrderDetails order={order} confirming={confirming} onConfirm={() => void confirm()} onCancel={reset} />
      </Screen>
    );
  }

  const canScan = permission?.granted && !manual;

  return (
    <Screen
      header={<AppHeader title="Pickup scan" subtitle="Scan the patient's QR code" back={false} />}
      edges={['top']}
    >
      {canScan ? (
        <View style={styles.cameraWrap}>
          {focused ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={busy ? undefined : onScanned}
            />
          ) : null}
          <View style={styles.frame} pointerEvents="none" />
          {busy ? (
            <View style={styles.busy}>
              <ActivityIndicator color={shared.white} />
            </View>
          ) : null}
        </View>
      ) : null}

      {!manual && permission && !permission.granted ? (
        <Card>
          <Text variant="bodyStrong">Camera access needed to scan QR codes</Text>
          {permission.canAskAgain ? (
            <Button label="Allow camera" icon="camera" onPress={() => void requestPermission()} />
          ) : (
            <Button label="Open settings" icon="settings" onPress={() => void Linking.openSettings()} />
          )}
        </Card>
      ) : null}

      {manual ? (
        <Card>
          <TextField
            label="Pickup code"
            value={code}
            onChangeText={setCode}
            error={codeError}
            placeholder="DT-1234"
            autoCapitalize="characters"
            keyboardType="default"
            onSubmitEditing={submitCode}
          />
          <Button label="Find order" onPress={submitCode} loading={busy} />
        </Card>
      ) : null}

      <Button
        label={manual ? 'Scan QR code instead' : 'Enter code manually'}
        variant="secondary"
        icon={manual ? 'maximize' : 'type'}
        onPress={() => {
          setManual((m) => !m);
          setCodeError(null);
        }}
      />
      <Text variant="caption" color={shared.textSecondary} align="center">
        The QR code is on the patient&apos;s Reserved screen. The code is single-use.
      </Text>
    </Screen>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    totalRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.sm },
    cameraWrap: {
      height: 320,
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: '#000',
      alignItems: 'center',
      justifyContent: 'center',
    },
    frame: {
      width: 200,
      height: 200,
      borderRadius: 20,
      borderWidth: 3,
      borderColor: colors.white,
    },
    busy: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  });
