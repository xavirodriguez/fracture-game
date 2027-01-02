import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Canvas, Picture, type SkPicture } from '@shopify/react-native-skia';
import {
  getLocalizedRiskTier,
  type FractureHudSnapshot,
  type NarrativeTransmission,
  type RouteChoiceOption,
} from '../fractureCore';
import { useMobileI18n } from '../i18n';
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
  onInteractHoldChange?: (active: boolean) => void;
  activeTransmission?: NarrativeTransmission | null;
  onDismissTransmission?: () => void;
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
  onInteractHoldChange,
  activeTransmission = null,
  onDismissTransmission,
}: PlayScreenProps) {
  const { locale, intlLocale, messages, fmt } = useMobileI18n();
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

      {/* Franja superior compacta de HUD */}
      {(hud.phase === 'PLAYING' || hud.phase === 'REPLAY' || hud.phase === 'PAUSED') ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.hudBar,
            {
              paddingTop: Math.max(7, topInset + 4),
              paddingLeft: Math.max(14, leftInset + 8),
              paddingRight: Math.max(14, rightInset + 8),
            },
          ]}
        >
          <View style={styles.hudGroup}>
            <View style={styles.gaugeWrap}>
              <Text style={[styles.gaugeLabel, hud.integrityAlert && styles.gaugeLabelAlert]}>
                {messages.hud.hpShort} {Math.ceil(hud.hp)}
              </Text>
              <View style={styles.gaugeTrack}>
                <View
                  style={[
                    styles.gaugeFill,
                    {
                      width: `${hpPct}%`,
                      backgroundColor: hud.integrityAlert
                        ? MOBILE_COLORS.error
                        : MOBILE_COLORS.textPrimary,
                    },
                  ]}
                />
              </View>
            </View>
            <View style={styles.gaugeWrap}>
              <Text style={styles.gaugeLabel}>{messages.hud.turbo}</Text>
              <View style={styles.gaugeTrack}>
                <View
                  style={[
                    styles.gaugeFill,
                    {
                      width: `${turboPct}%`,
                      backgroundColor: hud.isTurbo
                        ? MOBILE_COLORS.accent
                        : MOBILE_COLORS.textPrimary,
                    },
                  ]}
                />
              </View>
            </View>
          </View>

          <View style={styles.hudCenter}>
            <Text style={styles.hudScore}>{hud.score.toLocaleString(intlLocale)}</Text>
            <Text style={styles.hudMeta}>
              S{hud.sector} · {fmt(messages.hud.waveShort, { wave: hud.wave })} · {hud.biomeName}
              {hud.combo > 1 ? ` · x${hud.combo}` : ''}
            </Text>
          </View>

          <View style={styles.hudGroup}>
            <Pressable
              onPress={onToggleMute}
              style={[styles.hudBtn, hud.muted && styles.hudBtnMuted]}
            >
              <Text style={styles.hudBtnText}>
                {hud.muted ? messages.common.muted : messages.common.audio}
              </Text>
            </Pressable>
            {hud.phase === 'REPLAY' ? (
              <>
                <Pressable onPress={onToggleReplaySpeed} style={styles.hudBtn}>
                  <Text style={styles.hudBtnText}>{hud.replaySpeed}x</Text>
                </Pressable>
                <Pressable onPress={onExitReplay} style={styles.hudBtnAccent}>
                  <Text style={styles.hudBtnAccentText}>{messages.common.exit}</Text>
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

      {/* Alerta climática compacta no intrusiva */}
      {hud.weather && (hud.phase === 'PLAYING' || hud.phase === 'REPLAY') ? (
        <View style={[styles.bossBarWrap, { top: Math.max(52, topInset + 48) + (hud.boss ? 42 : 0) }]}>
          <View style={styles.bossHeader}>
            <Text style={[styles.bossName, { color: MOBILE_COLORS.warning }]}>
              {hud.weather.kind === 'crosswind'
                ? Math.cos(hud.weather.windAngle) >= 0
                  ? '→ '
                  : '← '
                : hud.weather.kind === 'rain'
                  ? '/// '
                  : '≈ '}
              {messages.weather[hud.weather.kind].name} ·{' '}
              {hud.weather.phase === 'warning'
                ? messages.weather.warningTag
                : hud.weather.phase === 'clearing'
                  ? messages.weather.clearingTag
                  : messages.weather.activeTag}
            </Text>
            <Text style={styles.bossHpText}>
              {hud.weather.phase === 'active'
                ? `${Math.max(0, Math.ceil(hud.weather.duration - hud.weather.timer))}s`
                : messages.weather[hud.weather.kind].hint}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Barra de jefe con marcas de 3 fases */}
      {hud.boss && (hud.phase === 'PLAYING' || hud.phase === 'REPLAY') ? (
        <View style={[styles.bossBarWrap, { top: Math.max(52, topInset + 48) }]}>
          <View style={styles.bossHeader}>
            <Text style={styles.bossName}>
              {hud.boss.name} · {hud.boss.phaseLabel}
            </Text>
            <Text
              style={[
                styles.bossHpText,
                hud.boss.phase === 3 && { color: MOBILE_COLORS.error },
              ]}
            >
              {hud.boss.hp}/{hud.boss.maxHp}
            </Text>
          </View>
          <View style={styles.bossTrack}>
            <View
              style={[
                styles.bossFill,
                {
                  width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                  backgroundColor:
                    hud.boss.phase === 3 ? MOBILE_COLORS.error : MOBILE_COLORS.warning,
                },
              ]}
            />
            <View style={[styles.bossTick, { left: '33.3%' }]} />
            <View style={[styles.bossTick, { left: '66.6%' }]} />
          </View>
        </View>
      ) : null}

      {/* Transmisión narrativa por radio (no bloqueante, ausente en replays) */}
      {(hud.phase === 'PLAYING' || hud.phase === 'VICTORY' || hud.phase === 'GAME_OVER') &&
      activeTransmission ? (
        <View
          style={[
            styles.bossBarWrap,
            {
              top: Math.max(52, topInset + (hud.boss ? 100 : 48)),
              backgroundColor: 'rgba(14,15,18,0.92)',
              borderWidth: 1,
              borderColor: MOBILE_COLORS.border,
              padding: 8,
            },
          ]}
        >
          <View style={styles.bossHeader}>
            <Text style={[styles.bossName, { color: MOBILE_COLORS.accent }]} numberOfLines={1}>
              {activeTransmission.speaker === 'dredger_mk3' ||
              activeTransmission.speaker === 'slag_sovereign' ||
              activeTransmission.speaker === 'voltaic_guardian'
                ? messages.narrative.bosses[activeTransmission.speaker].speaker
                : activeTransmission.speaker === 'vela'
                  ? messages.narrative.protagonistName
                  : activeTransmission.speaker === 'sora' ||
                      activeTransmission.speaker === 'brask' ||
                      activeTransmission.speaker === 'maren' ||
                      activeTransmission.speaker === 'kael' ||
                      activeTransmission.speaker === 'ilan' ||
                      activeTransmission.speaker === 'k9' ||
                      activeTransmission.speaker === 'custodian'
                    ? messages.narrative.cast[activeTransmission.speaker].name
                    : messages.narrative.factions[activeTransmission.speaker].name}{' '}
              ·{' '}
              {activeTransmission.speaker === 'sora' ||
              activeTransmission.speaker === 'brask' ||
              activeTransmission.speaker === 'maren' ||
              activeTransmission.speaker === 'kael' ||
              activeTransmission.speaker === 'ilan' ||
              activeTransmission.speaker === 'k9' ||
              activeTransmission.speaker === 'custodian'
                ? messages.narrative.cast[activeTransmission.speaker].role
                : messages.narrative.radioTag}
            </Text>
            <Pressable onPress={onDismissTransmission} hitSlop={8}>
              <Text style={styles.bossHpText}>×</Text>
            </Pressable>
          </View>
          <Text style={[styles.bossHpText, { color: MOBILE_COLORS.textPrimary, marginTop: 2 }]} numberOfLines={2}>
            {activeTransmission.channel === 'boss_pre' &&
            (activeTransmission.speaker === 'dredger_mk3' ||
              activeTransmission.speaker === 'slag_sovereign' ||
              activeTransmission.speaker === 'voltaic_guardian')
              ? messages.narrative.bosses[activeTransmission.speaker].preLine
              : activeTransmission.channel === 'boss_post' &&
                  (activeTransmission.speaker === 'dredger_mk3' ||
                    activeTransmission.speaker === 'slag_sovereign' ||
                    activeTransmission.speaker === 'voltaic_guardian')
                ? messages.narrative.bosses[activeTransmission.speaker].postLine
                : activeTransmission.channel === 'ending'
                  ? activeTransmission.bodyKey.startsWith('endings.')
                    ? messages.narrative.endings[
                        activeTransmission.bodyKey.split('.')[1] as keyof typeof messages.narrative.endings
                      ]?.summary ?? messages.narrative.ending.awaitingTurn
                    : activeTransmission.epilogueFaction
                      ? messages.narrative.ending[activeTransmission.epilogueFaction]
                      : messages.narrative.ending.awaitingTurn
                  : activeTransmission.channel === 'episode'
                    ? messages.narrative.episode.openQuestions[
                        activeTransmission.bodyKey.split('.')[2] as keyof typeof messages.narrative.episode.openQuestions
                      ]?.anticipationLine ?? messages.narrative.mysteryQuestion
                    : activeTransmission.channel === 'relic' && activeTransmission.relicId
                      ? messages.narrative.relics[activeTransmission.relicId].radioLine
                      : activeTransmission.channel === 'prop' && activeTransmission.propKind
                        ? activeTransmission.bodyKey.endsWith('destroyLine')
                          ? messages.narrative.props[activeTransmission.propKind].destroyLine
                          : messages.narrative.props[activeTransmission.propKind].scanLine
                        : activeTransmission.channel === 'operation' && activeTransmission.operationId
                          ? messages.narrative.operations[activeTransmission.operationId].summary
                          : activeTransmission.channel === 'biome'
                            ? messages.narrative.biomes[
                                activeTransmission.id.replace('biome_', '') as
                                  | 'fundicion_ceniza'
                                  | 'salar_industrial'
                              ]?.radioLine ?? ''
                            : activeTransmission.channel === 'canon_scene'
                              ? activeTransmission.bodyKey === 'scenes.ch2.valveDismantledRadio'
                                ? messages.narrative.scenes.ch2.valveDismantledRadio
                                : activeTransmission.bodyKey === 'discharge.interrupted'
                                  ? messages.narrative.discharge.interrupted
                                  : (() => {
                                      const ids = [
                                        'frag_static_echo',
                                        'frag_squad_callsign',
                                        'frag_foundry_stamp',
                                        'frag_full_warning',
                                      ] as const;
                                      const fIdx = Math.min(
                                        ids.length - 1,
                                        Math.max(0, (hud.transponder?.fragments ?? 1) - 1),
                                      );
                                      const entry = messages.narrative.transponder.fragments[ids[fIdx]];
                                      return hud.delayedRoute ? entry.delayedLine : entry.line;
                                    })()
                              : activeTransmission.bodyKey === 'event.convoyInterceptedAllied'
                                ? messages.narrative.event.convoyInterceptedAllied
                                : activeTransmission.bodyKey === 'event.convoyIntercepted'
                                  ? messages.narrative.event.convoyIntercepted
                                  : activeTransmission.bodyKey === 'event.ambushCleared'
                                    ? messages.narrative.event.ambushCleared
                                    : messages.narrative.event.signalLost}
          </Text>
        </View>
      ) : null}

      {/* Transpondedor compacto de Vela siempre visible + estado de descarga */}
      {(hud.phase === 'PLAYING' || hud.phase === 'REPLAY') && hud.transponder ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: Math.max(54, topInset + 50),
            left: Math.max(12, leftInset + 8),
            width: 196,
            backgroundColor: 'rgba(11,12,15,0.82)',
            borderWidth: 1,
            borderColor: MOBILE_COLORS.border,
            paddingHorizontal: 8,
            paddingVertical: 5,
            gap: 3,
          }}
        >
          <View style={styles.bossHeader}>
            <Text style={[styles.bossName, { color: MOBILE_COLORS.warning }]}>
              {messages.narrative.transponder.label}
            </Text>
            <Text style={styles.bossHpText}>
              {fmt(messages.narrative.transponder.fragmentsTag, {
                count: hud.transponder.fragments,
                total: hud.transponder.totalFragments,
              })}
            </Text>
          </View>
          <View style={styles.gaugeTrack}>
            <View
              style={[
                styles.gaugeFill,
                {
                  width: `${Math.round(hud.transponder.signalStrength * 100)}%`,
                  backgroundColor: hud.transponder.delayed
                    ? MOBILE_COLORS.warning
                    : MOBILE_COLORS.accent,
                },
              ]}
            />
          </View>
          {hud.discharge && hud.discharge.phase !== 'idle' ? (
            <Text style={[styles.bossHpText, { color: MOBILE_COLORS.warning }]} numberOfLines={1}>
              {messages.narrative.discharge.heading} ·{' '}
              {hud.discharge.phase === 'warning'
                ? messages.narrative.discharge.warning
                : hud.discharge.phase === 'surge'
                  ? messages.narrative.discharge.surge
                  : messages.narrative.discharge.interrupted}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Acción mantenida en partida: desmontar válvula */}
      {hud.phase === 'PLAYING' &&
      hud.valveInteract &&
      hud.valveInteract.status !== 'dismantled' &&
      hud.valveInteract.inRange ? (
        <View
          style={{
            position: 'absolute',
            bottom: Math.max(88, bottomInset + 82),
            alignSelf: 'center',
            zIndex: 12,
          }}
        >
          <Pressable
            onPressIn={() => onInteractHoldChange?.(true)}
            onPressOut={() => onInteractHoldChange?.(false)}
            style={{
              minHeight: 46,
              minWidth: 210,
              paddingHorizontal: 14,
              justifyContent: 'center',
              alignItems: 'center',
              borderWidth: 1,
              borderColor: MOBILE_COLORS.warning,
              backgroundColor: 'rgba(11,12,15,0.92)',
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: `${Math.round(hud.valveInteract.holdProgress * 100)}%`,
                backgroundColor: 'rgba(245,158,11,0.28)',
              }}
            />
            <Text style={[styles.bossName, { color: MOBILE_COLORS.warning }]}>
              {hud.valveInteract.holdProgress > 0.01
                ? fmt(messages.narrative.transponder.holdingValveBtn, {
                    pct: Math.round(hud.valveInteract.holdProgress * 100),
                  })
                : messages.narrative.transponder.holdValveBtn}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Controles táctiles twin-stick */}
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

      {/* Pantalla de título */}
      {hud.phase === 'TITLE_MENU' ? (
        <View style={styles.overlayMenu}>
          <View style={styles.panel}>
            <View style={styles.accentStrip} />
            <View style={styles.wordmarkRow}>
              <Text style={styles.wordmark}>FRACT</Text>
              <View style={styles.wordmarkCut} />
              <Text style={styles.wordmark}>URE</Text>
            </View>
            <Text style={styles.subtitle}>
              {fmt(messages.title.seedBestMeta, {
                seed: hud.seed,
                best: hud.bestScore.toLocaleString(intlLocale),
              })}
            </Text>
            <View style={styles.btnRow}>
              <Pressable onPress={onStartCampaign} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>{messages.title.startCampaign}</Text>
              </Pressable>
              <Pressable onPress={onStartEndless} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>{messages.common.endless}</Text>
              </Pressable>
              <Pressable onPress={onStartTutorial} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>{messages.common.tutorial}</Text>
              </Pressable>
              <Pressable onPress={onOpenGarage} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>{messages.common.garage}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* Pausa */}
      {hud.phase === 'PAUSED' ? (
        <View style={styles.overlay}>
          <View style={styles.panelNarrow}>
            <View style={styles.accentStrip} />
            <Text style={styles.title}>{messages.pause.heading}</Text>
            <Text style={styles.subtitle}>
              {fmt(messages.pause.metaMobile, { sector: hud.sector, wave: hud.wave })}
            </Text>
            <View style={styles.btnStack}>
              <Pressable onPress={onTogglePause} style={styles.primaryBtnFull}>
                <Text style={styles.primaryBtnText}>{messages.pause.resume}</Text>
              </Pressable>
              <Pressable onPress={onRestart} style={styles.secondaryBtnFull}>
                <Text style={styles.secondaryBtnText}>{messages.pause.restartSector}</Text>
              </Pressable>
              <Pressable onPress={onOpenGarage} style={styles.secondaryBtnFull}>
                <Text style={styles.secondaryBtnText}>{messages.common.garage}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* Elección de ruta */}
      {hud.phase === 'CHOICE' ? (
        <View style={styles.overlay}>
          <View style={styles.panelWide}>
            <View style={styles.choiceHeader}>
              <Text style={styles.titleSm}>
                {fmt(messages.choice.heading, { sector: hud.sector + 1 })}
              </Text>
              <Text style={styles.subtitle}>
                {fmt(messages.choice.cleared, { sector: hud.sector })}
              </Text>
            </View>
            <View style={styles.routeRow}>
              {hud.routeChoices.map((route: RouteChoiceOption) => {
                const isRisky = route.riskTier === 'Alto' || route.riskTier === 'Crítico';
                return (
                  <Pressable
                    key={route.id}
                    onPress={() => onSelectRoute(route.id)}
                    style={[
                      styles.routeCard,
                      isRisky ? styles.routeCardRisky : styles.routeCardStd,
                    ]}
                  >
                    <View style={styles.routeHeader}>
                      <Text style={styles.routeName}>{route.routeName}</Text>
                      <Text
                        style={[
                          styles.routeTier,
                          { color: isRisky ? MOBILE_COLORS.accent : MOBILE_COLORS.success },
                        ]}
                      >
                        {fmt(messages.choice.riskLabel, {
                          tier: getLocalizedRiskTier(route.riskTier, locale),
                        })}
                      </Text>
                    </View>
                    <Text style={styles.routeMod}>{route.moduleName}</Text>
                    <Text style={styles.routeDesc}>{route.moduleEffect}</Text>
                    {route.completesSynergyId ? (
                      <Text style={[styles.routeTier, { color: MOBILE_COLORS.warning, marginTop: 4 }]}>
                        {fmt(messages.synergies.completesPrefix, {
                          name: messages.synergies[route.completesSynergyId].name,
                        })}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      ) : null}

      {/* Victoria / Fin de partida */}
      {(hud.phase === 'VICTORY' || hud.phase === 'GAME_OVER') ? (
        <View style={styles.overlay}>
          <View
            style={[
              styles.panel,
              {
                borderTopColor:
                  hud.phase === 'VICTORY' ? MOBILE_COLORS.success : MOBILE_COLORS.error,
              },
            ]}
          >
            <Text style={styles.titleSm}>
              {hud.phase === 'VICTORY' ? messages.victory.heading : messages.gameOver.heading}
            </Text>
            <Text style={styles.heroScore}>{hud.score.toLocaleString(intlLocale)} pts</Text>
            <Text style={styles.subtitle}>
              {messages.common.sector} {hud.sector} · {fmt(messages.hud.waveShort, { wave: hud.wave })} · {messages.common.kills} {hud.kills} · {messages.common.scrap} +{hud.scrap}
            </Text>
            <View style={styles.btnRow}>
              <Pressable onPress={onRestart} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>{messages.common.retry}</Text>
              </Pressable>
              {canSaveReplay ? (
                <Pressable onPress={onSaveReplay} style={styles.outlineBtn}>
                  <Text style={styles.outlineBtnText}>{messages.replay.saveCompactBtn}</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={onOpenGarage} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>{messages.common.garage}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: MOBILE_COLORS.bg,
  },
  hudBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: MOBILE_COLORS.overlayHud,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_COLORS.border,
  },
  hudGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gaugeWrap: {
    width: 82,
    gap: 3,
  },
  gaugeLabel: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  gaugeLabelAlert: {
    color: MOBILE_COLORS.error,
  },
  gaugeTrack: {
    height: 4,
    backgroundColor: MOBILE_COLORS.surfaceElevated,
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
    fontSize: 15,
    fontWeight: '700',
  },
  hudMeta: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '500',
  },
  hudBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    backgroundColor: 'transparent',
  },
  hudBtnMuted: {
    borderColor: MOBILE_COLORS.accent,
  },
  hudBtnText: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '600',
  },
  hudBtnAccent: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: MOBILE_COLORS.accent,
  },
  hudBtnAccentText: {
    color: MOBILE_COLORS.accentInk,
    fontSize: 11,
    fontWeight: '700',
  },
  bossBarWrap: {
    position: 'absolute',
    alignSelf: 'center',
    width: 320,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: MOBILE_COLORS.overlayHud,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    gap: 4,
  },
  bossHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
  },
  bossName: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  bossHpText: {
    color: MOBILE_COLORS.warning,
    fontSize: 10,
    fontWeight: '700',
  },
  bossTrack: {
    position: 'relative',
    width: '100%',
    height: 5,
    backgroundColor: MOBILE_COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  bossFill: {
    height: '100%',
  },
  bossTick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: MOBILE_COLORS.bg,
  },
  overlayMenu: {
    ...StyleSheet.absoluteFill,
    backgroundColor: MOBILE_COLORS.overlayMenu,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: MOBILE_COLORS.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  panel: {
    position: 'relative',
    width: '100%',
    maxWidth: 460,
    backgroundColor: MOBILE_COLORS.cardBg,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    borderTopWidth: 2,
    borderTopColor: MOBILE_COLORS.borderStrong,
    padding: 24,
    gap: 12,
  },
  panelNarrow: {
    position: 'relative',
    width: '100%',
    maxWidth: 320,
    backgroundColor: MOBILE_COLORS.cardBg,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    padding: 24,
    gap: 10,
  },
  panelWide: {
    width: '100%',
    maxWidth: 560,
    backgroundColor: MOBILE_COLORS.cardBg,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    padding: 22,
    gap: 14,
  },
  accentStrip: {
    position: 'absolute',
    top: -1,
    left: 0,
    width: 56,
    height: 2,
    backgroundColor: MOBILE_COLORS.accent,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: -1,
  },
  wordmarkCut: {
    width: 3,
    height: 28,
    marginHorizontal: 3,
    backgroundColor: MOBILE_COLORS.accent,
    transform: [{ skewX: '-18deg' }],
  },
  title: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 28,
    fontWeight: '700',
  },
  titleSm: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  heroScore: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 36,
    fontWeight: '700',
  },
  subtitle: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 12,
  },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  btnStack: {
    gap: 8,
    marginTop: 6,
  },
  primaryBtn: {
    backgroundColor: MOBILE_COLORS.accent,
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  primaryBtnFull: {
    backgroundColor: MOBILE_COLORS.accent,
    paddingHorizontal: 20,
    paddingVertical: 11,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: MOBILE_COLORS.accentInk,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: MOBILE_COLORS.surface,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  secondaryBtnFull: {
    backgroundColor: MOBILE_COLORS.surface,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  outlineBtn: {
    borderWidth: 1,
    borderColor: MOBILE_COLORS.accent,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  outlineBtnText: {
    color: MOBILE_COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  choiceHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_COLORS.border,
    paddingBottom: 10,
  },
  routeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  routeCard: {
    flex: 1,
    minWidth: 220,
    borderWidth: 1,
    borderTopWidth: 2,
    padding: 14,
    gap: 5,
  },
  routeCardRisky: {
    backgroundColor: MOBILE_COLORS.surfaceElevated,
    borderColor: MOBILE_COLORS.border,
    borderTopColor: MOBILE_COLORS.accent,
  },
  routeCardStd: {
    backgroundColor: MOBILE_COLORS.bg,
    borderColor: MOBILE_COLORS.border,
    borderTopColor: MOBILE_COLORS.borderStrong,
  },
  routeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 6,
  },
  routeTier: {
    fontSize: 11,
    fontWeight: '700',
  },
  routeName: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  routeMod: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  routeDesc: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
});
