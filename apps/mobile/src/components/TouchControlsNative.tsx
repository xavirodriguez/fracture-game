import React, { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  DEFAULT_AIM_FIRE_THRESHOLD,
  clampStickVector,
} from '../fractureCore';
import { useMobileI18n } from '../i18n';
import { MOBILE_COLORS } from '../theme';

interface TouchControlsNativeProps {
  onMoveStick: (steer: number, throttle: number, active: boolean) => void;
  onAimStick: (aimDx: number, aimDy: number, firing: boolean, active: boolean) => void;
  onDriftChange: (active: boolean) => void;
  onTurboChange: (active: boolean) => void;
  bottomInset?: number;
  leftInset?: number;
  rightInset?: number;
}

const STICK_SIZE = 120;
const STICK_RADIUS = 44;
const KNOB_SIZE = 44;

export function TouchControlsNative({
  onMoveStick,
  onAimStick,
  onDriftChange,
  onTurboChange,
  bottomInset = 0,
  leftInset = 0,
  rightInset = 0,
}: TouchControlsNativeProps) {
  const { messages } = useMobileI18n();
  const [moveKnob, setMoveKnob] = useState({ x: 0, y: 0, active: false });
  const [aimKnob, setAimKnob] = useState({ x: 0, y: 0, active: false, firing: false });
  const [driftHeld, setDriftHeld] = useState(false);
  const [turboHeld, setTurboHeld] = useState(false);

  const moveCenter = STICK_SIZE / 2;
  const aimCenter = STICK_SIZE / 2;
  const lastMoveRef = useRef({ active: false });
  const lastAimRef = useRef({ active: false });

  const emitMove = useCallback(
    (localX: number, localY: number) => {
      const v = clampStickVector(localX - moveCenter, localY - moveCenter, STICK_RADIUS);
      lastMoveRef.current.active = true;
      setMoveKnob({ x: v.dx, y: v.dy, active: true });
      onMoveStick(v.nx, -v.ny, true);
    },
    [moveCenter, onMoveStick],
  );

  const resetMove = useCallback(() => {
    if (!lastMoveRef.current.active) return;
    lastMoveRef.current.active = false;
    setMoveKnob({ x: 0, y: 0, active: false });
    onMoveStick(0, 0, false);
  }, [onMoveStick]);

  const emitAim = useCallback(
    (localX: number, localY: number) => {
      const v = clampStickVector(localX - aimCenter, localY - aimCenter, STICK_RADIUS);
      const firing = v.magnitude > DEFAULT_AIM_FIRE_THRESHOLD;
      lastAimRef.current.active = true;
      setAimKnob({ x: v.dx, y: v.dy, active: true, firing });
      onAimStick(v.nx, v.ny, firing, true);
    },
    [aimCenter, onAimStick],
  );

  const resetAim = useCallback(() => {
    if (!lastAimRef.current.active) return;
    lastAimRef.current.active = false;
    setAimKnob({ x: 0, y: 0, active: false, firing: false });
    onAimStick(0, 0, false, false);
  }, [onAimStick]);

  const moveGesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .minDistance(0)
        .shouldCancelWhenOutside(false)
        .onBegin((e) => emitMove(e.x, e.y))
        .onUpdate((e) => emitMove(e.x, e.y))
        .onFinalize(() => resetMove()),
    [emitMove, resetMove],
  );

  const aimGesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .minDistance(0)
        .shouldCancelWhenOutside(false)
        .onBegin((e) => emitAim(e.x, e.y))
        .onUpdate((e) => emitAim(e.x, e.y))
        .onFinalize(() => resetAim()),
    [emitAim, resetAim],
  );

  const turboGesture = useMemo(
    () =>
      Gesture.Tap()
        .runOnJS(true)
        .maxDuration(60_000)
        .shouldCancelWhenOutside(false)
        .onBegin(() => {
          setTurboHeld(true);
          onTurboChange(true);
        })
        .onFinalize(() => {
          setTurboHeld(false);
          onTurboChange(false);
        }),
    [onTurboChange],
  );

  const driftGesture = useMemo(
    () =>
      Gesture.Tap()
        .runOnJS(true)
        .maxDuration(60_000)
        .shouldCancelWhenOutside(false)
        .onBegin(() => {
          setDriftHeld(true);
          onDriftChange(true);
        })
        .onFinalize(() => {
          setDriftHeld(false);
          onDriftChange(false);
        }),
    [onDriftChange],
  );

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.container,
        {
          paddingLeft: Math.max(18, leftInset + 10),
          paddingRight: Math.max(18, rightInset + 10),
          paddingBottom: Math.max(16, bottomInset + 8),
        },
      ]}
    >
      {/* Left stick: driving */}
      <View style={styles.stickColumn} pointerEvents="box-none">
        <GestureDetector gesture={moveGesture}>
          <View
            style={[
              styles.stickBase,
              moveKnob.active ? styles.stickBaseActive : styles.stickBaseIdle,
            ]}
          >
            <View style={styles.crosshairH} />
            <View style={styles.crosshairV} />
            <View
              style={[
                styles.knob,
                moveKnob.active ? styles.knobMoveActive : styles.knobIdle,
                { transform: [{ translateX: moveKnob.x }, { translateY: moveKnob.y }] },
              ]}
            />
          </View>
        </GestureDetector>
        <Text style={styles.stickLabel}>{messages.touch.drive}</Text>
      </View>

      {/* Right cluster: turbo/drift + turret stick */}
      <View style={styles.rightCluster} pointerEvents="box-none">
        <View style={styles.actionStack}>
          <GestureDetector gesture={turboGesture}>
            <View
              style={[
                styles.actionBtn,
                turboHeld ? styles.turboBtnActive : styles.actionBtnIdle,
              ]}
            >
              <Text style={[styles.actionText, turboHeld && styles.turboTextActive]}>
                {messages.touch.turbo}
              </Text>
            </View>
          </GestureDetector>
          <GestureDetector gesture={driftGesture}>
            <View
              style={[
                styles.actionBtn,
                driftHeld ? styles.driftBtnActive : styles.actionBtnIdle,
              ]}
            >
              <Text style={[styles.actionText, driftHeld && styles.driftTextActive]}>
                {messages.touch.drift}
              </Text>
            </View>
          </GestureDetector>
        </View>

        <View style={styles.stickColumn} pointerEvents="box-none">
          <GestureDetector gesture={aimGesture}>
            <View
              style={[
                styles.stickBase,
                aimKnob.firing
                  ? styles.stickBaseFiring
                  : aimKnob.active
                    ? styles.stickBaseActive
                    : styles.stickBaseIdle,
              ]}
            >
              <View style={styles.crosshairH} />
              <View style={styles.crosshairV} />
              <View
                style={[
                  styles.knob,
                  aimKnob.firing
                    ? styles.knobAimFiring
                    : aimKnob.active
                      ? styles.knobMoveActive
                      : styles.knobIdle,
                  { transform: [{ translateX: aimKnob.x }, { translateY: aimKnob.y }] },
                ]}
              />
            </View>
          </GestureDetector>
          <Text style={styles.stickLabel}>{messages.touch.turret}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    top: undefined,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 14,
  },
  stickColumn: {
    alignItems: 'center',
    gap: 5,
  },
  stickBase: {
    width: STICK_SIZE,
    height: STICK_SIZE,
    borderRadius: STICK_SIZE / 2,
    borderWidth: 1.5,
    backgroundColor: 'rgba(11, 12, 15, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickBaseIdle: {
    borderColor: MOBILE_COLORS.border,
  },
  stickBaseActive: {
    borderColor: MOBILE_COLORS.textPrimary,
  },
  stickBaseFiring: {
    borderColor: MOBILE_COLORS.accent,
  },
  crosshairH: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 1,
    backgroundColor: 'rgba(46, 50, 60, 0.8)',
  },
  crosshairV: {
    position: 'absolute',
    top: 16,
    bottom: 16,
    width: 1,
    backgroundColor: 'rgba(46, 50, 60, 0.8)',
  },
  knob: {
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    borderWidth: 1.5,
  },
  knobIdle: {
    backgroundColor: 'rgba(23, 25, 31, 0.88)',
    borderColor: MOBILE_COLORS.borderStrong,
  },
  knobMoveActive: {
    backgroundColor: 'rgba(244, 243, 239, 0.24)',
    borderColor: MOBILE_COLORS.textPrimary,
  },
  knobAimFiring: {
    backgroundColor: 'rgba(255, 99, 61, 0.3)',
    borderColor: MOBILE_COLORS.accent,
  },
  stickLabel: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '500',
  },
  actionStack: {
    gap: 10,
    paddingBottom: 20,
  },
  actionBtn: {
    width: 84,
    height: 44,
    borderWidth: 1.25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnIdle: {
    borderColor: MOBILE_COLORS.border,
    backgroundColor: 'rgba(11, 12, 15, 0.72)',
  },
  turboBtnActive: {
    borderColor: MOBILE_COLORS.accent,
    backgroundColor: MOBILE_COLORS.accent,
  },
  driftBtnActive: {
    borderColor: MOBILE_COLORS.warning,
    backgroundColor: MOBILE_COLORS.warning,
  },
  actionText: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  turboTextActive: {
    color: MOBILE_COLORS.accentInk,
  },
  driftTextActive: {
    color: MOBILE_COLORS.accentInk,
  },
});
