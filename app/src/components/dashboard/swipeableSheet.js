import { useReducedMotion, useThemeStyles } from './theme';
import React, { useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sharedStyles as baseSharedStyles } from './sharedStyles';

const AnimatedSafeArea = Animated.createAnimatedComponent(SafeAreaView);
const dismissDistance = 60;
const tapSlop = 8;

export default function SwipeableSheet({ children, style, onDismiss }) {
  const styles = useThemeStyles(baseStyles);
  const sharedStyles = useThemeStyles(baseSharedStyles);
  const reducedMotion = useReducedMotion();
  const [offset] = useState(() => new Animated.Value(0));
  const startY = useRef(0);

  function reset() {
    if (reducedMotion) {
      offset.setValue(0);
      return;
    }
    Animated.timing(offset, { toValue: 0, duration: 150, useNativeDriver: true }).start();
  }

  function attemptDismiss() {
    if (onDismiss() === false) reset();
  }

  function dismiss(distanceValue) {
    if (reducedMotion) {
      offset.setValue(distanceValue);
      if (onDismiss() === false) reset();
      return;
    }
    Animated.timing(offset, {
      toValue: distanceValue,
      duration: 150,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && onDismiss() === false) reset();
    });
  }

  function finish({ nativeEvent }) {
    const distance = nativeEvent.pageY - startY.current;
    if (Math.abs(distance) < tapSlop) {
      attemptDismiss();
      return;
    }
    if (distance < dismissDistance) {
      reset();
      return;
    }
    dismiss(Math.max(240, distance + 140));
  }

  return (
    <AnimatedSafeArea edges={['bottom', 'left', 'right']}
      style={[sharedStyles.alertPanel, style, { transform: [{ translateY: offset }] }]}
      accessibilityViewIsModal onAccessibilityEscape={attemptDismiss}>
      <View style={styles.grabArea} accessible accessibilityRole="button"
        accessibilityLabel="Close sheet" accessibilityHint="Swipe down to dismiss"
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'activate') attemptDismiss();
        }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={({ nativeEvent }) => {
          offset.stopAnimation();
          startY.current = nativeEvent.pageY;
        }}
        onResponderMove={({ nativeEvent }) => offset.setValue(Math.max(0, nativeEvent.pageY - startY.current))}
        onResponderRelease={finish} onResponderTerminate={reset}>
        <View pointerEvents="none" style={styles.grabBar} />
      </View>
      {children}
    </AnimatedSafeArea>
  );
}

const baseStyles = StyleSheet.create({
  grabArea: { alignSelf: 'stretch', height: 44, alignItems: 'center', justifyContent: 'center',
    ...Platform.select({ web: { touchAction: 'none' } }) },
  grabBar: { width: 44, height: 4, borderRadius: 2, backgroundColor: '#CCD9E2' },
});
