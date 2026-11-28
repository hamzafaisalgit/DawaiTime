import { Modal, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { fixedColors, spacing } from '@/theme';

import { IconButton } from './IconButton';

const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;

function ZoomableImage({ uri }: { uri: string }) {
  const t = useT();
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      'worklet';
      scale.value = Math.min(MAX_SCALE, Math.max(1, savedScale.value * e.scale));
    },
    onDeactivate: () => {
      'worklet';
      savedScale.value = scale.value;
      if (scale.value <= 1) {
        x.value = withTiming(0);
        y.value = withTiming(0);
        savedX.value = 0;
        savedY.value = 0;
      }
    },
  });

  const pan = usePanGesture({
    onUpdate: (e) => {
      'worklet';
      if (scale.value <= 1) return;
      x.value = savedX.value + e.translationX;
      y.value = savedY.value + e.translationY;
    },
    onDeactivate: () => {
      'worklet';
      savedX.value = x.value;
      savedY.value = y.value;
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onActivate: () => {
      'worklet';
      const zoomIn = scale.value <= 1;
      const target = zoomIn ? DOUBLE_TAP_SCALE : 1;
      scale.value = withTiming(target);
      savedScale.value = target;
      x.value = withTiming(0);
      y.value = withTiming(0);
      savedX.value = 0;
      savedY.value = 0;
    },
  });

  const gesture = useSimultaneousGestures(pinch, pan, doubleTap);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.Image
        source={{ uri }}
        resizeMode="contain"
        style={[styles.image, animatedStyle]}
        accessibilityLabel={t('photo.a11y')}
      />
    </GestureDetector>
  );
}

interface PhotoViewerProps {
  uri: string | null;
  visible: boolean;
  onClose: () => void;
}

export function PhotoViewer({ uri, visible, onClose }: PhotoViewerProps) {
  const t = useT();
  return (
    <Modal visible={visible} onRequestClose={onClose} animationType="fade" statusBarTranslucent>
      <GestureHandlerRootView style={styles.root}>
        {uri ? <ZoomableImage uri={uri} /> : null}
        <SafeAreaView style={styles.top} edges={['top']} pointerEvents="box-none">
          <View style={styles.closeWrap}>
            <IconButton
              icon="x"
              accessibilityLabel={t('photo.close')}
              onPress={onClose}
              color={fixedColors.qrLight}
              background="rgba(0,0,0,0.45)"
            />
          </View>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  image: { flex: 1, width: '100%' },
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  closeWrap: { alignItems: 'flex-end', padding: spacing.md },
});
