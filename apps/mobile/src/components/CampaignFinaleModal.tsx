import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  computeEvacuationLevel,
  computePumpImpactSummary,
  getEndingKey,
  type FinalGateChoice,
  type NarrativeState,
} from '../fractureCore';
import { useMobileI18n } from '../i18n';
import { MOBILE_COLORS } from '../theme';

export interface CampaignFinaleModalProps {
  narrative: NarrativeState;
  onBeginFinalConversation: () => void;
  onAdvanceToConfession: () => void;
  onResolveConfession: (confessed: boolean) => void;
  onResolveFinalGate: (choice: FinalGateChoice) => void;
  onAdvanceToEpilogue: () => void;
  onCompleteFinale: () => void;
}

export function CampaignFinaleModal({
  narrative,
  onBeginFinalConversation,
  onAdvanceToConfession,
  onResolveConfession,
  onResolveFinalGate,
  onAdvanceToEpilogue,
  onCompleteFinale,
}: CampaignFinaleModalProps) {
  const { messages } = useMobileI18n();
  const nm = messages.narrative;
  const f = nm.finale;
  const stage = narrative.finaleStage;

  const isActive =
    stage === 'K9_DEFEATED' ||
    stage === 'FINAL_CONVERSATION' ||
    stage === 'CONFESS_OR_REMAIN_SILENT' ||
    stage === 'OPEN_OR_SEAL' ||
    stage === 'ENDING_SCENE' ||
    stage === 'EPILOGUE';

  if (!isActive) return null;

  const evacLevel = computeEvacuationLevel(narrative);
  const intactValve = narrative.valveStatus !== 'dismantled';
  const pumpSummary =
    narrative.finalGateChoice !== null
      ? computePumpImpactSummary(narrative.finalGateChoice, narrative.valveStatus)
      : null;
  const endingKey =
    narrative.finalGateChoice !== null && narrative.confessedToIlan !== null
      ? getEndingKey(narrative.finalGateChoice, narrative.confessedToIlan)
      : null;

  const k9 = nm.k9Terminal;
  const stageLabel = f.stageLabels[stage];

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.stageLabel}>{stageLabel}</Text>
          <Text style={styles.metaText}>
            {f.evacuationSummaryLabel}: {nm.evacuation.levels[evacLevel]}
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {stage === 'K9_DEFEATED' ? (
            <View style={styles.section}>
              <Text style={styles.title}>{f.k9DefeatedTitle}</Text>
              <Text style={styles.copy}>{f.k9DefeatedBody}</Text>
              <View style={styles.terminal}>
                <Text style={styles.terminalHeading}>{k9.heading}</Text>
                <Text style={styles.terminalRow}>
                  {k9.priorCloseLabel}: {k9.priorCloseVal}
                </Text>
                <Text style={styles.terminalRow}>
                  {k9.currentSealLabel}: {k9.currentSealVal}
                </Text>
                <Text style={styles.terminalRow}>
                  {k9.statusLabel}: {narrative.finalGateChoice === 'seal' ? k9.statusSealed : k9.statusOpen}
                </Text>
              </View>
              <Pressable onPress={onBeginFinalConversation} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>{f.k9DefeatedCta}</Text>
              </Pressable>
            </View>
          ) : null}

          {stage === 'FINAL_CONVERSATION' ? (
            <View style={styles.section}>
              <Text style={styles.title}>{f.finalConvTitle}</Text>
              <Text style={styles.copy}>{f.finalConvBody}</Text>
              <View style={styles.terminal}>
                <Text style={styles.terminalHeading}>{nm.scenes.ch5.title}</Text>
                <Text style={styles.copy}>
                  {narrative.detourTaken
                    ? nm.transponder.fragments.frag_full_warning.delayedLine
                    : nm.transponder.fragments.frag_full_warning.line}
                </Text>
                <Text style={styles.note}>{f.valveSourcePendingNote}</Text>
              </View>
              <Pressable onPress={onAdvanceToConfession} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>{f.finalConvCta}</Text>
              </Pressable>
            </View>
          ) : null}

          {stage === 'CONFESS_OR_REMAIN_SILENT' ? (
            <View style={styles.section}>
              <Text style={styles.title}>{f.confessTitle}</Text>
              <Text style={styles.copy}>{f.confessBody}</Text>
              <Text style={styles.accentNote}>{f.confessZeroPenaltyNote}</Text>
              <View style={styles.btnCol}>
                <Pressable onPress={() => onResolveConfession(true)} style={styles.choiceCyan}>
                  <Text style={styles.choiceText}>{f.confessCta}</Text>
                </Pressable>
                <Pressable onPress={() => onResolveConfession(false)} style={styles.choiceNeutral}>
                  <Text style={styles.choiceText}>{f.silentCta}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {stage === 'OPEN_OR_SEAL' ? (
            <View style={styles.section}>
              <Text style={styles.title}>{f.gateTitle}</Text>
              <Text style={styles.copy}>{f.gateBody}</Text>
              <Text style={styles.warnNote}>{f.gateNoThirdWayNote}</Text>
              <View style={styles.btnCol}>
                <Pressable onPress={() => onResolveFinalGate('open')} style={styles.choiceCyan}>
                  <Text style={[styles.choiceTitle, { color: MOBILE_COLORS.accent }]}>
                    {f.openCta}
                  </Text>
                  <Text style={styles.note}>
                    {intactValve
                      ? nm.endingsCanvas.openCaptionIntact
                      : nm.endingsCanvas.openCaptionDismantled}
                  </Text>
                </Pressable>
                <Pressable onPress={() => onResolveFinalGate('seal')} style={styles.choiceDanger}>
                  <Text style={[styles.choiceTitle, { color: MOBILE_COLORS.error }]}>
                    {f.sealCta}
                  </Text>
                  <Text style={styles.note}>
                    {intactValve
                      ? nm.endingsCanvas.sealCaptionIntact
                      : nm.endingsCanvas.sealCaptionDismantled}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {stage === 'ENDING_SCENE' && narrative.finalGateChoice ? (
            <View style={styles.section}>
              <Text style={styles.title}>{f.endingTitle}</Text>
              {endingKey ? (
                <Text style={styles.warnNote}>{f.endingOutcomeLabels[endingKey]}</Text>
              ) : null}
              <View style={styles.terminal}>
                <Text style={styles.terminalHeading}>
                  {narrative.finalGateChoice === 'open'
                    ? nm.endingsCanvas.pipePressureLabel
                    : nm.endingsCanvas.signalLostLabel}
                </Text>
                <Text style={styles.copy}>
                  {narrative.finalGateChoice === 'open'
                    ? intactValve
                      ? nm.endingsCanvas.openCaptionIntact
                      : nm.endingsCanvas.openCaptionDismantled
                    : intactValve
                      ? nm.endingsCanvas.sealCaptionIntact
                      : nm.endingsCanvas.sealCaptionDismantled}
                </Text>
                {pumpSummary ? (
                  <Text style={styles.metaText}>
                    {f.pumpSummaryLabel}: {intactValve ? f.pumpIntactLabel : f.pumpDismantledLabel}
                  </Text>
                ) : null}
              </View>
              <Pressable onPress={onAdvanceToEpilogue} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>{f.endingContinueCta}</Text>
              </Pressable>
            </View>
          ) : null}

          {stage === 'EPILOGUE' ? (
            <View style={styles.section}>
              <Text style={styles.title}>{f.epilogueTitle}</Text>
              <View style={styles.terminal}>
                <Text style={styles.terminalHeading}>{nm.endingsCanvas.radioRepairLabel}</Text>
                <Text style={styles.copy}>
                  {narrative.confessedToIlan ? f.epilogueConfessText : f.epilogueSilentText}
                </Text>
              </View>
              <Text style={styles.note}>{f.commonEpilogueNote}</Text>
              <Pressable onPress={onCompleteFinale} style={styles.amberBtn}>
                <Text style={styles.primaryBtnText}>{f.epilogueCompleteCta}</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    zIndex: 40,
  },
  card: {
    width: '100%',
    maxWidth: 620,
    maxHeight: '92%',
    backgroundColor: MOBILE_COLORS.surface,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    borderTopWidth: 2,
    borderTopColor: MOBILE_COLORS.accent,
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_COLORS.border,
    paddingBottom: 8,
    marginBottom: 10,
    gap: 8,
  },
  stageLabel: {
    color: MOBILE_COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  metaText: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 11,
  },
  body: {
    paddingBottom: 4,
  },
  section: {
    gap: 10,
  },
  title: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  copy: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 12,
    lineHeight: 18,
  },
  note: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  accentNote: {
    color: MOBILE_COLORS.accent,
    fontSize: 11,
  },
  warnNote: {
    color: MOBILE_COLORS.warning,
    fontSize: 11,
    fontWeight: '600',
  },
  terminal: {
    backgroundColor: MOBILE_COLORS.bg,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    padding: 10,
    gap: 4,
  },
  terminalHeading: {
    color: MOBILE_COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  terminalRow: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 11,
  },
  btnCol: {
    gap: 8,
  },
  choiceCyan: {
    borderWidth: 1,
    borderColor: MOBILE_COLORS.accent,
    backgroundColor: '#0E1620',
    padding: 10,
    gap: 3,
  },
  choiceNeutral: {
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    backgroundColor: MOBILE_COLORS.bg,
    padding: 10,
  },
  choiceDanger: {
    borderWidth: 1,
    borderColor: MOBILE_COLORS.error,
    backgroundColor: '#1B1218',
    padding: 10,
    gap: 3,
  },
  choiceTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  choiceText: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  primaryBtn: {
    alignSelf: 'flex-end',
    backgroundColor: MOBILE_COLORS.accent,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  amberBtn: {
    alignSelf: 'flex-end',
    backgroundColor: MOBILE_COLORS.warning,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  primaryBtnText: {
    color: MOBILE_COLORS.bg,
    fontSize: 12,
    fontWeight: '700',
  },
});
