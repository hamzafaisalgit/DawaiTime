import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { AppHeader, Badge, Button, Card, EmptyState, Icon, Screen, Text } from '@/components';
import { PharmacyMap, type MapPin } from '@/components/PharmacyMap';
import { useT } from '@/i18n';
import { demoPosition } from '@/lib/demoLocation';
import { errorMessage } from '@/lib/errors';
import { FunctionCallError } from '@/lib/functions';
import { getCurrentCoordinates, type Coordinates } from '@/services/location';
import {
  fetchNearbyPharmacies,
  formatDistance,
  MAX_PHARMACIES,
  sendToPharmacies,
  type NearbyPharmacy,
} from '@/services/requests';
import { rolePalettes, spacing, useColors, useRoleTheme, useThemedStyles, type RoleTheme } from '@/theme';

type LocationState = 'locating' | 'found' | 'unavailable';

const PRESELECT = 3;

function PharmacyRow({
  pharmacy,
  number,
  selected,
  onPress,
}: {
  pharmacy: NearbyPharmacy;
  number: number;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const theme = useRoleTheme();
  const t = useT();
  const distance = pharmacy.is_demo ? null : formatDistance(pharmacy.distance_km);

  return (
    <Card
      onPress={onPress}
      selected={selected}
      accessibilityLabel={[
        `${number}. ${pharmacy.name}`,
        distance ? t('choose.away', { distance }) : null,
        selected ? t('choose.selected') : null,
      ]
        .filter(Boolean)
        .join(', ')}
    >
      <View style={styles.row}>
        <View
          style={[
            styles.number,
            selected
              ? { backgroundColor: theme.accent, borderColor: theme.accent }
              : { borderColor: theme.accent },
          ]}
        >
          <Text variant="label" color={selected ? shared.onAccent : theme.accent}>
            {number}
          </Text>
        </View>
        <View style={styles.body}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {pharmacy.name}
          </Text>
          <Text variant="caption" color={shared.textSecondary} numberOfLines={1}>
            {pharmacy.address}
          </Text>
          <View style={styles.tags}>
            <Badge label={t('choose.verifiedPharmacy')} tone="success" icon="shield" />
            {distance ? <Badge label={distance} tone="neutral" icon="map-pin" /> : null}
            {pharmacy.is_demo ? <Badge label={t('choose.demo')} tone="info" /> : null}
          </View>
        </View>
        <Icon
          name={selected ? 'check-square' : 'square'}
          size={22}
          color={selected ? theme.accent : shared.textMuted}
        />
      </View>
    </Card>
  );
}

export default function ChoosePharmaciesScreen() {
  const styles = useThemedStyles(makeStyles);
  const shared = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useRoleTheme();
  const t = useT();
  const queryClient = useQueryClient();
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [locationState, setLocationState] = useState<LocationState>('locating');
  // null until the user touches the list; until then the nearest few are preselected.
  const [selection, setSelection] = useState<string[] | null>(null);

  useEffect(() => {
    let active = true;
    getCurrentCoordinates()
      .then((found) => {
        if (!active) return;
        setCoords(found);
        setLocationState('found');
      })
      .catch(() => {
        if (active) setLocationState('unavailable');
      });
    return () => {
      active = false;
    };
  }, []);

  const nearby = useQuery({
    queryKey: ['nearby-pharmacies', coords?.latitude ?? null, coords?.longitude ?? null],
    queryFn: () => fetchNearbyPharmacies(coords),
    enabled: locationState !== 'locating',
  });
  // Real pharmacies first (the RPC already orders them by distance), demo ones after.
  const pharmacies = useMemo(
    () => [...(nearby.data ?? [])].sort((a, b) => Number(a.is_demo) - Number(b.is_demo)),
    [nearby.data],
  );
  const selected = useMemo(
    () => selection ?? pharmacies.slice(0, PRESELECT).map((p) => p.id),
    [selection, pharmacies],
  );

  const toggle = (pharmacyId: string) => {
    if (selected.includes(pharmacyId)) {
      setSelection(selected.filter((s) => s !== pharmacyId));
      return;
    }
    if (selected.length >= MAX_PHARMACIES) {
      Alert.alert(t('choose.limitTitle'), t('choose.limitBody'));
      return;
    }
    setSelection([...selected, pharmacyId]);
  };

  const pins: MapPin[] = useMemo(
    () =>
      pharmacies.flatMap((p, index) => {
        const position =
          p.is_demo && coords
            ? demoPosition(p.id, coords)
            : p.latitude !== null && p.longitude !== null
              ? { latitude: p.latitude, longitude: p.longitude }
              : null;
        return position
          ? [{ id: p.id, number: index + 1, ...position, selected: selected.includes(p.id) }]
          : [];
      }),
    [pharmacies, selected, coords],
  );

  const send = useMutation({
    mutationFn: () => sendToPharmacies(id, selected, coords),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      void queryClient.invalidateQueries({ queryKey: ['prescription', id] });
      router.replace({ pathname: '/replies', params: { id } });
    },
    onError: (error) => {
      if (error instanceof FunctionCallError && error.code === 'pharmacy_unavailable') {
        setSelection(null);
        void nearby.refetch();
      }
      Alert.alert(t('choose.sendFailed'), errorMessage(error));
    },
  });

  const count = selected.length;

  return (
    <Screen
      header={<AppHeader title={t('choose.title')} subtitle={t('choose.subtitle', { max: MAX_PHARMACIES })} />}
      footer={
        <>
          <Text variant="caption" color={shared.textSecondary} align="center">
            {t('choose.privacy')}
          </Text>
          <Button
            label={count === 1 ? t('choose.sendOne') : t('choose.sendMany', { count })}
            icon="send"
            onPress={() => send.mutate()}
            loading={send.isPending}
            disabled={count === 0}
          />
        </>
      }
    >
      {locationState === 'locating' || nearby.isPending ? (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.accent} />
          <Text color={shared.textSecondary}>
            {locationState === 'locating' ? t('choose.locating') : t('choose.finding')}
          </Text>
        </View>
      ) : nearby.isError ? (
        <EmptyState
          icon="wifi-off"
          title={t('choose.loadFailed')}
          message={errorMessage(nearby.error)}
          actionLabel={t('common.tryAgain')}
          onAction={() => void nearby.refetch()}
        />
      ) : pharmacies.length === 0 ? (
        <EmptyState
          icon="map-pin"
          title={t('choose.none')}
          message={t('choose.noneBody')}
        />
      ) : (
        <>
          {pins.length > 0 ? (
            <PharmacyMap user={coords} pins={pins} accent={rolePalettes.light.patient.accent} onTogglePin={toggle} />
          ) : null}
          {locationState === 'unavailable' ? (
            <Card style={styles.notice}>
              <Text variant="caption" color={shared.warningText}>
                {t('choose.locationOff')}
              </Text>
            </Card>
          ) : null}
          <Text variant="label" color={shared.textSecondary}>
            {t('choose.count', { count, max: MAX_PHARMACIES })}
          </Text>
          {pharmacies.map((pharmacy, index) => (
            <PharmacyRow
              key={pharmacy.id}
              pharmacy={pharmacy}
              number={index + 1}
              selected={selected.includes(pharmacy.id)}
              onPress={() => toggle(pharmacy.id)}
            />
          ))}
        </>
      )}
    </Screen>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    loading: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxxl },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    number: {
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: { flex: 1, gap: spacing.xs },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    notice: { backgroundColor: colors.warningBg, borderColor: colors.warningBg },
  });
