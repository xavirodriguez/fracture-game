import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Canvas, Picture, type SkPicture } from '@shopify/react-native-skia';
import type { FractureHudSnapshot, RouteChoiceOption } from '../fractureCore';
import { TouchControlsNative } from '../components/TouchControlsNative';
import { MOBILE_COLORS } from '../theme';

export interface PlayScreenProps {
  hud: FractureHudSnapshot;
  picture: SkPicture | null;
  topInset: number;
  bottomInset: number;
  leftInset: number;
  rightInset: number;
  canSaveReplay: boolean;
  onViewportLayout: (w: number, h: number) => void;
  onStartCampaign: () => void;
  onStartEndless: () => void;
  onStartTutorial: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onOpenGarage: () => void;
  onSelectRoute: (choiceId: string) => void;
  onSaveReplay: () => void;
  onToggleReplaySpeed: () => void;
  onExitReplay: () => void;
  onMoveStick: (steer: number, throttle: number, active: boolean) => void;
  onAimStick: (aimDx: number, aimDy: number, firing: boolean, active: boolean) => void;
  onDriftChange: (active: boolean) => void;
  onTurboChange: (active: boolean) => void;
}

const SkiaGameViewport = React.memo(function SkiaGameViewport({
  picture,
  width,
  height,
}: {
  picture: SkPicture | null;
  width: number;
  height: number;
}) {
  if (!picture || width <= 0 || height <= 0) {
    return <View style={StyleSheet.absoluteFill} />;
  }
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Picture picture={picture} />
    </Canvas>
  );
});

export function PlayScreen({
  hud,
  picture,
  topInset,
  bottomInset,
  leftInset,
  rightInset,
  canSaveReplay,
  onViewportLayout,
  onStartCampaign,
  onStartEndless,
  onStartTutorial,
  onTogglePause,
  onToggleMute,
  onRestart,
  onOpenGarage,
  onSelectRoute,
  onSaveReplay,
  onToggleReplaySpeed,
  onExitReplay,
  onMoveStick,
  onAimStick,
  onDriftChange,
  onTurboChange,
}: PlayScreenProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setSize({ width, height });
      onViewportLayout(width, height);
    }
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const turboPct = Math.max(0, Math.min(100, (hud.turbo / Math.max(1, hud.turboMax)) * 100));

  return (
    <View style={styles.root} onLayout={handleLayout}>
      <SkiaGameViewport picture={picture} width={size.width} height={size.height} />

      {/* Compact HUD strip */}
      {(hud.phase === 'PLAYING' || hud.phase === 'REPLAY' || hud.phase === 'PAUSED') ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.hudBar,
            {
              paddingTop: Math.max(8, topInset + 4),
              paddingLeft: Math.max(14, leftInset + 8),
              paddingRight: Math.max(14, rightInset + 8),
            },
          ]}
        >
          {/* Left gauges */}
          <View style={styles.hudGroup}>
            <View style={styles.gaugeWrap}>
              <Text style={styles.gaugeLabel}>HP {Math.ceil(hud.hp)}</Text>
              <View style={styles.gaugeTrack}>
                <View
                  style={[
                    styles.gaugeFill,
                    {
                      width: `${hpPct}%`,
                      backgroundColor:
                        hpPct < 30
                          ? MOBILE_COLORS.danger
                          : hpPct < 60
                            ? MOBILE_COLORS.amber
                            : MOBILE_COLORS.repair,
                    },
                  ]}
                />
              </View>
            </View>
            <View style={styles.gaugeWrap}>
              <Text style={styles.gaugeLabel}>TURBO</Text>
              <View style={styles.gaugeTrack}>
                <View
                  style={[
                    styles.gaugeFill,
                    { width: `${turboPct}%`, backgroundColor: MOBILE_COLORS.cyan },
                  ]}
                />
              </View>
            </View>
          </View>

          {/* Center score/wave */}
          <View style={styles.hudCenter}>
            <Text style={styles.hudScore}>{hud.score.toLocaleString()}</Text>
            <Text style={styles.hudMeta}>
              S{hud.sector} · OLA {hud.wave} · {hud.biomeName.toUpperCase()}
              {hud.combo > 1 ? ` · ×${hud.combo}` : ''}
            </Text>
          </View>

          {/* Right actions */}
          <View style={styles.hudGroup}>
            <Pressable onPress={onToggleMute} style={styles.hudBtn}>
              <Text style={styles.hudBtnText}>{hud.muted ? 'MUTE' : 'SFX'}</Text>
            </Pressable>
            {hud.phase === 'REPLAY' ? (
              <>
                <Pressable onPress={onToggleReplaySpeed} style={styles.hudBtn}>
                  <Text style={styles.hudBtnText}>{hud.replaySpeed}×</Text>
                </Pressable>
                <Pressable onPress={onExitReplay} style={styles.hudBtn}>
                  <Text style={styles.hudBtnText}>SALIR</Text>
                </Pressable>
              </>
            ) : (
              <Pressable onPress={onTogglePause} style={styles.hudBtn}>
                <Text style={styles.hudBtnText}>
                  {hud.phase === 'PAUSED' ? '▶' : 'II'}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      ) : null}

      {/* Boss bar */}
      {hud.boss && (hud.phase === 'PLAYING' || hud.phase === 'REPLAY') ? (
        <View style={[styles.bossBarWrap, { top: Math.max(52, topInset + 48) }]}>
          <Text style={styles.bossName}>
            {hud.boss.name.toUpperCase()} · {hud.boss.phaseLabel}
          </Text>
          <View style={styles.bossTrack}>
            <View
              style={[
                styles.bossFill,
                {
                  width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                },
              ]}
            />
          </View>
        </View>
      ) : null}

      {/* Twin-stick touch controls */}
      {hud.phase === 'PLAYING' ? (
        <TouchControlsNative
          onMoveStick={onMoveStick}
          onAimStick={onAimStick}
          onDriftChange={onDriftChange}
          onTurboChange={onTurboChange}
          bottomInset={bottomInset}
          leftInset={leftInset}
          rightInset={rightInset}
        />
      ) : null}

      {/* Title overlay */}
      {hud.phase === 'TITLE_MENU' ? (
        <View style={styles.overlay}>
          <Text style={styles.eyebrow}>TINY ASTER // EXPO + SKIA</Text>
          <Text style={styles.title}>FRACTURE</Text>
          <Text style={styles.subtitle}>
            Semilla {hud.seed} · Récord {hud.bestScore.toLocaleString()}
          </Text>
          <View style={styles.btnRow}>
            <Pressable onPress={onStartCampaign} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>CAMPAÑA</Text>
            </Pressable>
            <Pressable onPress={onStartEndless} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>INFINITO</Text>
            </Pressable>
            <Pressable onPress={onStartTutorial} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>TUTORIAL</Text>
            </Pressable>
            <Pressable onPress={onOpenGarage} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>GARAJE</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Pause overlay */}
      {hud.phase === 'PAUSED' ? (
        <View style={styles.overlay}>
          <Text style={styles.eyebrow}>PAUSA</Text>
          <Text style={styles.title}>Sector {hud.sector} · Ola {hud.wave}</Text>
          <View style={styles.btnRow}>
            <Pressable onPress={onTogglePause} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>REANUDAR</Text>
            </Pressable>
            <Pressable onPress={onRestart} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>REINICIAR</Text>
            </Pressable>
            <Pressable onPress={onOpenGarage} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>GARAJE</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Route choice overlay */}
      {hud.phase === 'CHOICE' ? (
        <View style={styles.overlay}>
          <Text style={styles.eyebrow}>SECTOR DESPEJADO</Text>
          <Text style={styles.subtitle}>Elige ruta hacia el siguiente sector</Text>
          <View style={styles.routeRow}>
            {hud.routeChoices.map((route: RouteChoiceOption) => (
              <Pressable
                key={route.id}
                onPress={() => onSelectRoute(route.id)}
                style={styles.routeCard}
              >
                <Text style={styles.routeTier}>{route.riskTier.toUpperCase()}</Text>
                <Text style={styles.routeName}>{route.routeName}</Text>
                <Text style={styles.routeMod}>{route.moduleName}</Text>
                <Text style={styles.routeDesc}>{route.moduleEffect}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/* Victory / Game Over overlay */}
      {(hud.phase === 'VICTORY' || hud.phase === 'GAME_OVER') ? (
        <View style={styles.overlay}>
          <Text style={[styles.eyebrow, hud.phase === 'VICTORY' && { color: MOBILE_COLORS.repair }]}>
            {hud.phase === 'VICTORY' ? 'CAMPAÑA COMPLETADA' : 'CHASIS DESTRUIDO'}
          </Text>
          <Text style={styles.title}>{hud.score.toLocaleString()} pts</Text>
          <Text style={styles.subtitle}>
            Sector {hud.sector} · Ola {hud.wave} · Bajas {hud.kills} · Chatarra +{hud.scrap}
          </Text>
          <View style={styles.btnRow}>
            <Pressable onPress={onRestart} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>REINTENTAR</Text>
            </Pressable>
            {canSaveReplay ? (
              <Pressable onPress={onSaveReplay} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>GUARDAR FR4</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onOpenGarage} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>GARAJE</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: MOBILE_COLORS.chromeBg,
  },
  hudBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  hudGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gaugeWrap: {
    width: 84,
    gap: 2,
  },
  gaugeLabel: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  gaugeTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(20, 22, 25, 0.85)',
    borderWidth: 1,
    borderColor: MOBILE_COLORS.panelBorder,
    overflow: 'hidden',
  },
  gaugeFill: {
    height: '100%',
  },
  hudCenter: {
    alignItems: 'center',
  },
  hudScore: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  hudMeta: {
    color: MOBILE_COLORS.amber,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  hudBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.panelBorder,
    backgroundColor: 'rgba(20, 22, 25, 0.78)',
  },
  hudBtnText: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  bossBarWrap: {
    position: 'absolute',
    alignSelf: 'center',
    width: 280,
    alignItems: 'center',
    gap: 3,
  },
  bossName: {
    color: MOBILE_COLORS.amber,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  bossTrack: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.rust,
    backgroundColor: 'rgba(20, 22, 25, 0.85)',
    overflow: 'hidden',
  },
  bossFill: {
    height: '100%',
    backgroundColor: MOBILE_COLORS.rust,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: MOBILE_COLORS.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 10,
  },
  eyebrow: {
    color: MOBILE_COLORS.amber,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
  },
  title: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 3,
  },
  subtitle: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 13,
  },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
  },
  primaryBtn: {
    backgroundColor: MOBILE_COLORS.cyan,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 6,
  },
  primaryBtnText: {
    color: MOBILE_COLORS.inkDark,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  secondaryBtn: {
    backgroundColor: MOBILE_COLORS.cardBg,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.panelBorder,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 6,
  },
  secondaryBtnText: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  routeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  routeCard: {
    width: 210,
    backgroundColor: MOBILE_COLORS.cardBg,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.panelBorder,
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
  routeTier: {
    color: MOBILE_COLORS.amber,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  routeName: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  routeMod: {
    color: MOBILE_COLORS.cyan,
    fontSize: 11,
    fontWeight: '700',
  },
  routeDesc: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 15,
  },
});
