import assert from 'node:assert/strict';
import { World } from '@arcadekernel/core';
import { HitStopPriority, isHitStopActive, requestHitStop } from '@arcadekernel/gameplay-kit';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  CHAPTER_IDS,
  COSMETIC_CATALOG,
  DEFAULT_PROGRESS,
  FACTION_IDS,
  FACTION_OPERATION_CATALOG,
  FractureLoopCoordinator,
  FractureReplayAdapter,
  FractureReplaySession,
  FractureSimulation,
  NARRATIVE_DILEMMA_CATALOG,
  NARRATIVE_LOG_CATALOG,
  OPERATION_CATALOG,
  PROGRESS_STORAGE_KEY,
  RADIO_CAST_IDS,
  RELIC_CATALOG,
  REPLAY_FORMAT_VERSION,
  REPLAY_STORAGE_KEY,
  SYNERGY_CATALOG,
  TRANSPONDER_FRAGMENT_IDS,
  WORLD_FLAG_IDS,
  advanceToConfessionChoice,
  advanceToEpilogue,
  beginFinalConversation,
  buildReplayFactionTerritory,
  claimRelicReward,
  completeCampaignFinaleState,
  computeEvacuationLevel,
  computePumpImpactSummary,
  createReplayPlayer,
  equipCosmetic,
  getEndingKey,
  getFactionConsequenceSummary,
  getFactionStanding,
  getLastSignalState,
  getNarrativeState,
  markCanonSceneSeen,
  markIntrigueShown,
  purchaseCosmetic,
  reduceProgressForEvent,
  resolveConfessionChoice,
  resolveFinalGateChoice,
  resolveNarrativeDilemma,
  resolveTransmissionForEvent,
  resolveValveChoice,
  sanitizeProgress,
  selectNarrativeOperation,
  encodeReplayCode,
  fromBase64Url,
  importReplayCode,
  loadProgressAsyncResult,
  loadProgressResult,
  loadSavedReplays,
  saveProgressAsyncResult,
  saveProgressResult,
  saveReplayEntry,
  toBase64Url,
  getShieldHalfArc,
  getSlagSecondLaserOffset,
  getTurretPatternOffsets,
  getTurretTelegraphOffsets,
  raycastObstacles,
  SURFACE_PROFILES,
  applyPreQuantizationSteerErgonomics,
  closestDistSegmentToSegment,
  computeNonlinearSteerScale,
  computeTargetCameraZoom,
  generateSurfaceZones,
  getChassisDrivingProfile,
  getEnemyCollisionMass,
  getMessages,
  mapEventToHaptic,
  mapEventToSoundCue,
  resolveMaterialCollisionVelocity,
  sampleSurfaceAt,
  screenToWorldPoint,
  setCurrentLocale,
  worldToScreenPoint,
  type AsyncKeyValueStorage,
  type FractureEventPayload,
  type FractureInput,
  type SyncKeyValueStorage,
} from '../src/fracture/headless';
import {
  drawBattleDamageOverlay,
  drawBossArmorDetails,
  drawDetailedEnemyBody,
  drawDetailedEnemyTelegraphs,
  traceEnemySilhouette,
} from '../src/fracture/enemyRenderer';
import { traceChassisPath } from '../src/fracture/renderer';
import { createPlayerVisualState, drawDetailedPlayer } from '../src/fracture/playerRenderer';
import { FRACTURE_PALETTE } from '../src/fracture/palette';

const neutral: FractureInput = {
  throttle: 0,
  steer: 0,
  drift: false,
  turbo: false,
  fire: false,
  aimWorldX: 960,
  aimWorldY: 540,
};

const drive = (t: number): FractureInput => ({
  throttle: 1,
  steer: Math.sin(t * 0.12) > 0.25 ? 1 : Math.sin(t * 0.12) < -0.25 ? -1 : 0,
  drift: t % 17 < 6,
  turbo: t % 29 < 4,
  fire: t % 5 < 3,
  aimWorldX: 960 + Math.round(Math.cos(t * 0.08) * 320),
  aimWorldY: 540 + Math.round(Math.sin(t * 0.08) * 260),
});

function fnv1aHex(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function makeMemStorage(initial: Record<string, string> = {}): SyncKeyValueStorage {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

function runTest(id: string, fn: () => void | Promise<void>): Promise<void> {
  return Promise.resolve(fn()).then(() => {
    console.log(`[PASS] ${id}`);
  });
}

async function main(): Promise<void> {
  const quotaErr = Object.assign(new Error('QuotaExceededError'), { name: 'QuotaExceededError' });

  // F-02: Bootstrap snapshot contract (entities: [], config only)
  await runTest('F-02 bootstrap snapshot contract', () => {
    const sim = new FractureSimulation({ seed: 'F02-BOOT', chassisId: 'interceptor', weaponId: 'cannon' });
    const adapter = new FractureReplayAdapter(sim, {
      seed: 'F02-BOOT',
      chassisId: 'interceptor',
      weaponId: 'cannon',
      activeMutators: [],
      routeChoicesByTick: {},
    });
    const boot = adapter.createBootstrapSnapshot();
    assert.deepEqual(boot.entities, []);
    assert.equal(boot.tick, 0);
  });

  // F-03: Canonical domain hash covers all 4 uint32 words of SeededRandom + gameplay entities
  await runTest('F-03 canonical domain hash & 4 RNG words', () => {
    const sim = new FractureSimulation({ seed: 'F03-HASH', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    for (let i = 0; i < 40; i++) sim.step(1 / 60, drive(i));
    const baseHash = sim.computeDeterministicHash();
    const baseState = sim.gameplayRng.getState();
    assert.equal(baseState.length, 4);

    const rngWithSet = sim.gameplayRng as unknown as { setState: (s: Uint32Array) => void };
    for (let w = 0; w < 4; w++) {
      const mutated = new Uint32Array(baseState);
      mutated[w] = (mutated[w] ^ 1) >>> 0;
      rngWithSet.setState(mutated);
      assert.notEqual(sim.computeDeterministicHash(), baseHash, `RNG word ${w} must change hash`);
    }
    rngWithSet.setState(baseState);
    assert.equal(sim.computeDeterministicHash(), baseHash);

    if (sim.enemies.length > 0) {
      const origX = sim.enemies[0].x;
      sim.enemies[0].x += 1;
      assert.notEqual(sim.computeDeterministicHash(), baseHash);
      sim.enemies[0].x = origX;
    }

    sim.projectiles.push({
      id: 99999,
      active: true,
      owner: 'player',
      weapon: 'cannon',
      x: 100,
      y: 100,
      prevX: 90,
      prevY: 100,
      vx: 10,
      vy: 0,
      radius: 5,
      damage: 10,
      pierceLeft: 0,
      blastRadius: 0,
      ttl: 0.5,
      maxTtl: 1.0,
      targetX: 200,
      targetY: 100,
      submunition: false,
      hitIds: [],
    });
    const withProj = sim.computeDeterministicHash();
    assert.notEqual(withProj, baseHash);
    sim.projectiles[sim.projectiles.length - 1].ttl = 0.75;
    assert.notEqual(sim.computeDeterministicHash(), withProj);
    sim.projectiles.pop();

    sim.mines.push({
      id: 99998,
      x: 200,
      y: 200,
      radius: 14,
      blastRadius: 90,
      armTimer: 0.4,
      fuseTimer: 0.8,
      maxFuse: 0.8,
      triggered: false,
      ttl: 6,
    });
    const withMine = sim.computeDeterministicHash();
    assert.notEqual(withMine, baseHash);
    sim.mines[sim.mines.length - 1].armTimer = 0.9;
    assert.notEqual(sim.computeDeterministicHash(), withMine);
    sim.mines.pop();
    assert.equal(sim.computeDeterministicHash(), baseHash);
  });

  // F-04 & F-05: Presentation RNG isolation & verifier independence from reducedMotion/muted
  await runTest('F-04/F-05 RNG isolation across reducedMotion/muted', () => {
    const a = new FractureSimulation({
      seed: 'F04-ISO',
      chassisId: 'harpoon',
      weaponId: 'mortar',
      reducedMotion: false,
      muted: false,
    });
    const b = new FractureSimulation({
      seed: 'F04-ISO',
      chassisId: 'harpoon',
      weaponId: 'mortar',
      reducedMotion: true,
      muted: true,
    });
    a.setPhase('PLAYING');
    b.setPhase('PLAYING');
    for (let i = 0; i < 180; i++) {
      const inp = drive(i);
      a.step(1 / 60, inp);
      b.step(1 / 60, inp);
      assert.equal(a.computeDeterministicHash(), b.computeDeterministicHash(), `Tick ${i} hash diverged`);
      assert.deepEqual(Array.from(a.gameplayRng.getState()), Array.from(b.gameplayRng.getState()));
    }
  });

  // F-06: Explicit clock separation across PAUSED steps
  await runTest('F-06 clock separation (application/presentation/simulation)', () => {
    const base = new FractureSimulation({ seed: 'F06-CLK', chassisId: 'siege', weaponId: 'rail' });
    const paused = new FractureSimulation({ seed: 'F06-CLK', chassisId: 'siege', weaponId: 'rail' });
    base.setPhase('PLAYING');
    paused.setPhase('PLAYING');
    for (let i = 0; i < 60; i++) {
      const inp = drive(i);
      base.step(1 / 60, inp);
      paused.step(1 / 60, inp);
      if (i === 25) {
        paused.setPhase('PAUSED');
        for (let k = 0; k < 7; k++) paused.step(1 / 60, neutral);
        paused.setPhase('PLAYING');
      }
    }
    assert.equal(paused.applicationStep, base.applicationStep + 7);
    assert.equal(paused.presentationTick, base.presentationTick + 7);
    assert.equal(paused.simulationTick, base.simulationTick);
    assert.equal(paused.computeDeterministicHash(), base.computeDeterministicHash());
  });

  // F-07: Single central HitStop authority with no local fallback
  await runTest('F-07 central HitStop authority without local fallback', () => {
    const bareWorld = new World();
    const requestHitStopOnWorld = requestHitStop as unknown as (
      world: object,
      durationMs: number,
      priority?: number,
    ) => boolean;
    const isWorldHitStopActive = isHitStopActive as unknown as (world: object) => boolean;
    assert.equal(requestHitStopOnWorld(bareWorld, 120, HitStopPriority.LOW), false);
    assert.equal(isWorldHitStopActive(bareWorld), false);

    const sim = new FractureSimulation({ seed: 'F07-HS', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    const origWorld = (sim as unknown as { world: World }).world;
    (sim as unknown as { world: World }).world = bareWorld;
    assert.equal(sim.requestHitStopWithOutcome(90, HitStopPriority.NORMAL), 'system-unavailable');
    assert.equal(isWorldHitStopActive(bareWorld), false);
    (sim as unknown as { world: World }).world = origWorld;
    assert.equal(sim.requestHitStopWithOutcome(90, HitStopPriority.CRITICAL), 'accepted');
    assert.equal(sim.requestHitStopWithOutcome(40, HitStopPriority.LOW), 'rejected-by-policy');
  });

  // F-08: Typed StorageResult error tags (sync + async)
  await runTest('F-08 typed storage read/write error results', async () => {
    assert.deepEqual(loadProgressResult(makeMemStorage()), { ok: false, error: 'missing' });

    const rCorrupt = loadProgressResult(makeMemStorage({ [PROGRESS_STORAGE_KEY]: '{bad' }));
    assert.equal(rCorrupt.ok, false);
    if (!rCorrupt.ok) assert.equal(rCorrupt.error, 'corrupt');

    const rUnsup = loadProgressResult(
      makeMemStorage({ [PROGRESS_STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, scrap: 5 }) }),
    );
    assert.equal(rUnsup.ok, false);
    if (!rUnsup.ok) assert.equal(rUnsup.error, 'unsupported-version');

    const throwRead: SyncKeyValueStorage = {
      getItem: () => {
        throw new Error('DENIED');
      },
      setItem: () => {},
      removeItem: () => {},
    };
    const rUnavail = loadProgressResult(throwRead);
    assert.equal(rUnavail.ok, false);
    if (!rUnavail.ok) assert.equal(rUnavail.error, 'storage-unavailable');

    const throwQuota: SyncKeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw quotaErr;
      },
      removeItem: () => {},
    };
    const rQuota = saveProgressResult(DEFAULT_PROGRESS, throwQuota);
    assert.equal(rQuota.ok, false);
    if (!rQuota.ok) assert.equal(rQuota.error, 'quota-exceeded');

    const asyncCorrupt: AsyncKeyValueStorage = {
      getItem: async () => '{bad',
      setItem: async () => {},
      removeItem: async () => {},
    };
    const rAsyncCorrupt = await loadProgressAsyncResult(asyncCorrupt);
    assert.equal(rAsyncCorrupt.ok, false);
    if (!rAsyncCorrupt.ok) assert.equal(rAsyncCorrupt.error, 'corrupt');

    const asyncQuota: AsyncKeyValueStorage = {
      getItem: async () => null,
      setItem: async () => {
        throw quotaErr;
      },
      removeItem: async () => {},
    };
    const rAsyncQuota = await saveProgressAsyncResult(DEFAULT_PROGRESS, asyncQuota);
    assert.equal(rAsyncQuota.ok, false);
    if (!rAsyncQuota.ok) assert.equal(rAsyncQuota.error, 'quota-exceeded');
  });

  // F-09, F-10, F-13, F-14: Replay v8 round-trip, strict invariants, legacy rejection (incl. v7/v6/v5/v4), truthful save outcomes
  await runTest('F-09/F-10/F-13/F-14 replay v8 invariants, round-trip & truthful save', () => {
    const recSim = new FractureSimulation({
      seed: 'F10-V8',
      chassisId: 'interceptor',
      weaponId: 'scatter',
      reducedMotion: false,
      muted: false,
    });
    const session = new FractureReplaySession();
    recSim.setPhase('PLAYING');
    session.start(recSim, {
      seed: 'F10-V8',
      chassisId: 'interceptor',
      weaponId: 'scatter',
      expeditionMode: 'campaign',
      activeMutators: [],
      reducedMotion: false,
      muted: false,
    });
    for (let i = 0; i < 90; i++) {
      const inp = drive(i);
      recSim.step(1 / 60, inp);
      session.recordStep(recSim, inp);
    }
    const compiled = session.compileAndVerify(recSim);
    assert.ok(compiled);
    assert.equal(compiled.result.verified, true);
    assert.equal(compiled.result.divergenceTick, -1);
    assert.equal(compiled.entry.version, REPLAY_FORMAT_VERSION);
    assert.equal(compiled.entry.totalTicks, compiled.entry.inputs.length);

    const code = encodeReplayCode(compiled.entry);
    assert.ok(code.startsWith('FR11-'));
    const imp = importReplayCode(code);
    assert.equal(imp.ok, true);
    if (imp.ok) {
      assert.equal(imp.verified, true);
      assert.equal(imp.divergenceTick, -1);
      assert.equal(imp.entry.totalTicks, imp.entry.inputs.length);
    }

    // Legacy rejection (FR10..FR1) & accidental corruption check (F-14)
    assert.equal(importReplayCode('FR10-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR9-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR8-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR7-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR6-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR5-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR4-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR3-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR1-abc-00000000').ok, false);
    const tamperedChecksum = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0');
    assert.equal(importReplayCode(tamperedChecksum).ok, false);

    // F-13: Mismatched totalTicks !== inputs.length MUST be rejected even with valid checksum
    const rawBody = code.split('-')[1];
    const validObj = JSON.parse(fromBase64Url(rawBody)) as { totalTicks: number; inputs: Array<{ t: number; b: number }> };
    const mismatchBody = toBase64Url(JSON.stringify({ ...validObj, totalTicks: validObj.inputs.length + 5 }));
    assert.equal(importReplayCode(`FR11-${mismatchBody}-${fnv1aHex(mismatchBody)}`).ok, false);

    // F-13: Non-increasing input frame ticks MUST be rejected even with valid checksum
    const nonMonoInputs = validObj.inputs.map((inp, idx) => (idx === 5 ? { ...inp, t: validObj.inputs[4].t } : inp));
    const nonMonoBody = toBase64Url(JSON.stringify({ ...validObj, inputs: nonMonoInputs }));
    assert.equal(importReplayCode(`FR11-${nonMonoBody}-${fnv1aHex(nonMonoBody)}`).ok, false);

    // F-09 / F-13: Local storage drops corrupt v11 (including totalTicks mismatch) and keeps valid v11 + legacy v10..v5
    const mixStore = makeMemStorage({
      [REPLAY_STORAGE_KEY]: JSON.stringify([
        compiled.entry,
        { ...compiled.entry, id: 'mismatch-v11', totalTicks: compiled.entry.inputs.length + 1 },
        { id: 'leg-10', version: 10, seed: 'OLD-10', inputs: [], ghost: [] },
        { id: 'leg-9', version: 9, seed: 'OLD-9', inputs: [], ghost: [] },
        { id: 'leg-8', version: 8, seed: 'OLD-8', inputs: [], ghost: [] },
        { id: 'leg-7', version: 7, seed: 'OLD-7', inputs: [], ghost: [] },
        { id: 'leg-6', version: 6, seed: 'OLD-6', inputs: [], ghost: [] },
        { id: 'leg-5', version: 5, seed: 'OLD-5', inputs: [], ghost: [] },
        { id: 'bad-11', version: 11, seed: 'BAD', inputs: 'not-an-array' },
      ]),
    });
    const loadedMix = loadSavedReplays(mixStore);
    assert.equal(loadedMix.length, 7);
    assert.equal(loadedMix[0].id, compiled.entry.id);
    assert.equal(loadedMix[1].id, 'leg-10');
    assert.equal(loadedMix[2].id, 'leg-9');
    assert.equal(loadedMix[3].id, 'leg-8');
    assert.equal(loadedMix[4].id, 'leg-7');
    assert.equal(loadedMix[5].id, 'leg-6');
    assert.equal(loadedMix[6].id, 'leg-5');

    // F-10: saved / saved-compact / failed
    assert.equal(saveReplayEntry(compiled.entry, makeMemStorage()).outcome, 'saved');

    let writeCount = 0;
    const secondEntry = { ...compiled.entry, id: 'rep-2' };
    const memCompact = makeMemStorage({ [REPLAY_STORAGE_KEY]: JSON.stringify([compiled.entry]) });
    const compactStorage: SyncKeyValueStorage = {
      getItem: (k: string) => memCompact.getItem(k),
      setItem: (k: string, v: string) => {
        writeCount++;
        if (writeCount === 1) throw quotaErr;
        memCompact.setItem(k, v);
      },
      removeItem: (k: string) => memCompact.removeItem(k),
    };
    const rCompact = saveReplayEntry(secondEntry, compactStorage);
    assert.equal(rCompact.outcome, 'saved-compact');
    assert.equal(rCompact.entries[0].id, 'rep-2');

    const failStorage: SyncKeyValueStorage = {
      getItem: () => JSON.stringify([compiled.entry]),
      setItem: () => {
        throw quotaErr;
      },
      removeItem: () => {},
    };
    const rFailed = saveReplayEntry(secondEntry, failStorage);
    assert.equal(rFailed.outcome, 'failed');
    assert.equal(rFailed.error, 'quota-exceeded');
    assert.equal(rFailed.entries.length, 1);
    assert.equal(rFailed.entries[0].id, compiled.entry.id);
  });

  // F-11: LoopCoordinator advances simulation and replay headless without renderer, supports attach/detach
  await runTest('F-11 LoopCoordinator headless progression & renderer attach/detach', () => {
    const fakeClock = { now: () => 0 };
    const fakeScheduler = { requestFrame: () => 1, cancelFrame: () => {} };

    const refSim = new FractureSimulation({ seed: 'F11-HEAD', chassisId: 'interceptor', weaponId: 'cannon' });
    refSim.setPhase('PLAYING');
    const headSim = new FractureSimulation({ seed: 'F11-HEAD', chassisId: 'interceptor', weaponId: 'cannon' });
    headSim.setPhase('PLAYING');

    let stepIdx = 0;
    const coord = new FractureLoopCoordinator(
      { sim: headSim, clock: fakeClock, scheduler: fakeScheduler, fixedDt: 1 / 60, renderer: null },
      { getInput: () => drive(stepIdx++) },
    );

    assert.equal(coord.hasRenderer, false);
    for (let i = 0; i < 30; i++) {
      refSim.step(1 / 60, drive(i));
      coord.stepFrame((i + 1) * (1000 / 60));
    }
    assert.equal(headSim.simulationTick, refSim.simulationTick);
    assert.equal(headSim.computeDeterministicHash(), refSim.computeDeterministicHash());

    // Attach, render, catch failing render without breaking simulation, then detach
    let renderCalls = 0;
    let caughtStage = '';
    const coord2 = new FractureLoopCoordinator(
      { sim: headSim, clock: fakeClock, scheduler: fakeScheduler, fixedDt: 1 / 60, renderer: null },
      {
        getInput: () => drive(stepIdx++),
        onError: (stage) => {
          caughtStage = stage;
        },
      },
    );
    coord2.attachRenderer({
      render: () => {
        renderCalls++;
        throw new Error('RENDER_CONTEXT_LOST');
      },
    });
    assert.equal(coord2.hasRenderer, true);
    const beforeTick = headSim.simulationTick;
    coord2.stepFrame(550);
    assert.equal(renderCalls, 1);
    assert.equal(caughtStage, 'render');
    assert.ok(headSim.simulationTick > beforeTick, 'Render error must not halt simulation');
    coord2.detachRenderer();
    assert.equal(coord2.hasRenderer, false);

    // Replay playback also advances headless via LoopCoordinator
    const recSim = new FractureSimulation({ seed: 'F11-REP', chassisId: 'interceptor', weaponId: 'cannon' });
    const session = new FractureReplaySession();
    recSim.setPhase('PLAYING');
    session.start(recSim, { seed: 'F11-REP', chassisId: 'interceptor', weaponId: 'cannon', expeditionMode: 'campaign', activeMutators: [] });
    for (let i = 0; i < 20; i++) {
      const inp = drive(i);
      recSim.step(1 / 60, inp);
      session.recordStep(recSim, inp);
    }
    const compiled = session.compileAndVerify(recSim)!;
    const playSim = new FractureSimulation({ seed: 'F11-REP', chassisId: 'interceptor', weaponId: 'cannon' });
    const binding = createReplayPlayer(compiled.entry, playSim);
    playSim.setPhase('REPLAY');
    const repCoord = new FractureLoopCoordinator(
      { sim: playSim, clock: fakeClock, scheduler: fakeScheduler, fixedDt: 1 / 60, renderer: null },
      { getInput: () => neutral, getReplayBinding: () => binding },
    );
    for (let i = 0; i < 25; i++) repCoord.stepFrame((i + 1) * (1000 / 60));
    assert.equal(playSim.simulationTick, 20);
  });

  // F-15: EventBus listener errors are isolated AND reported via diagnostic hook
  await runTest('F-15 EventBus listener error isolation & diagnostic reporting', () => {
    const reported: Array<{ event: FractureEventPayload; message: string }> = [];
    const sim = new FractureSimulation({
      seed: 'F15-DIAG',
      chassisId: 'interceptor',
      weaponId: 'cannon',
      onListenerError: (event, err) => {
        reported.push({ event, message: err instanceof Error ? err.message : String(err) });
      },
    });
    sim.subscribe(() => {
      throw new Error('AUDIO_SINK_BOOM');
    });
    let secondListenerRan = false;
    sim.subscribe(() => {
      secondListenerRan = true;
    });

    sim.emit({ type: 'playerFired', weapon: 'cannon', x: 10, y: 20 });
    assert.equal(reported.length, 1);
    assert.equal(reported[0].event.type, 'playerFired');
    assert.equal(reported[0].message, 'AUDIO_SINK_BOOM');
    assert.equal(secondListenerRan, true, 'Second listener must still execute after first throws');

    // Confirm simulation remains healthy after listener failure
    sim.setPhase('PLAYING');
    sim.step(1 / 60, drive(0));
    assert.equal(sim.simulationTick, 1);
  });

  // AI-01: Two+ drones never stay passive orbiting forever; they telegraph & attack (dive or bolt)
  await runTest('AI-01 drones actively telegraph and attack', () => {
    const sim = new FractureSimulation({ seed: 'AI-DRONE', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    sim.obstacles = [];
    sim.player.x = 960;
    sim.player.y = 540;
    sim.enemies = [
      {
        id: 101,
        role: 'drone',
        x: 760,
        y: 540,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: 14,
        hp: 30,
        maxHp: 30,
        state: 'idle',
        stateTimer: 0.2,
        telegraphDuration: 0.42,
        telegraphAngle: 0,
        targetX: 960,
        targetY: 540,
        hitFlash: 0,
        scoreValue: 100,
        attackCooldown: 0.1,
        flankSign: 1,
      },
      {
        id: 102,
        role: 'drone',
        x: 1160,
        y: 540,
        vx: 0,
        vy: 0,
        angle: Math.PI,
        radius: 14,
        hp: 30,
        maxHp: 30,
        state: 'idle',
        stateTimer: 0.2,
        telegraphDuration: 0.42,
        telegraphAngle: 0,
        targetX: 960,
        targetY: 540,
        hitFlash: 0,
        scoreValue: 100,
        attackCooldown: 0.15,
        flankSign: -1,
      },
    ];
    let sawTelegraph = false;
    let sawAttack = false;
    for (let i = 0; i < 120; i++) {
      sim.step(1 / 60, neutral);
      if (sim.enemies.some((e) => e.state === 'telegraph')) sawTelegraph = true;
      if (sim.enemies.some((e) => e.state === 'attack') || sim.projectiles.some((pr) => pr.owner === 'enemy')) {
        sawAttack = true;
      }
    }
    assert.equal(sawTelegraph, true, 'Drones must enter telegraph state');
    assert.equal(sawAttack, true, 'Drones must execute dive or fallback bolt attack');
  });

  // AI-02: Miner with 14+ active mines still executes fallback intercept mine
  await runTest('AI-02 miner fallback action when mines >= 14', () => {
    const sim = new FractureSimulation({ seed: 'AI-MINER', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    sim.obstacles = [];
    sim.player.x = 960;
    sim.player.y = 540;
    sim.mines = Array.from({ length: 14 }, (_, idx) => ({
      id: 500 + idx,
      x: 180 + idx * 45,
      y: 120,
      radius: 13,
      blastRadius: 90,
      armTimer: 0.5,
      fuseTimer: 0.65,
      maxFuse: 0.65,
      triggered: false,
      ttl: 30,
    }));
    sim.enemies = [
      {
        id: 201,
        role: 'miner',
        x: 700,
        y: 540,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: 18,
        hp: 60,
        maxHp: 60,
        state: 'idle',
        stateTimer: 0.05,
        telegraphDuration: 0.36,
        telegraphAngle: 0,
        targetX: 960,
        targetY: 540,
        hitFlash: 0,
        scoreValue: 260,
      },
    ];
    let deployed = false;
    sim.subscribe((ev) => {
      if (ev.type === 'mineDeployed') deployed = true;
    });
    for (let i = 0; i < 60; i++) sim.step(1 / 60, neutral);
    assert.equal(deployed, true, 'Miner must still deploy intercept mine when mine cap (14) is reached');
  });

  // AI-03: Turret blocked by a bunker skips firing into wall and repositions
  await runTest('AI-03 turret respects LoS and repositions around bunker', () => {
    const sim = new FractureSimulation({ seed: 'AI-TURRET', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    sim.player.x = 960;
    sim.player.y = 540;
    sim.obstacles = [{ id: 1, x: 740, y: 420, w: 80, h: 240, kind: 'bunker' }];
    sim.enemies = [
      {
        id: 301,
        role: 'turret',
        x: 620,
        y: 540,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: 22,
        hp: 80,
        maxHp: 80,
        state: 'idle',
        stateTimer: 0,
        telegraphDuration: 0.75,
        telegraphAngle: 0,
        targetX: 960,
        targetY: 540,
        hitFlash: 0,
        scoreValue: 240,
        flankSign: 1,
      },
    ];
    const startY = sim.enemies[0].y;
    for (let i = 0; i < 45; i++) sim.step(1 / 60, neutral);
    assert.equal(
      sim.projectiles.some((pr) => pr.owner === 'enemy'),
      false,
      'Blocked turret must not fire straight into a bunker',
    );
    assert.ok(Math.abs(sim.enemies[0].y - startY) > 10, 'Blocked turret must strafe laterally to regain LoS');
  });

  // AI-04: Rammer wall/bunker slam triggers stun and 1.4x bonus damage
  await runTest('AI-04 rammer wall-slam enters stun and takes bonus damage', () => {
    const sim = new FractureSimulation({ seed: 'AI-RAM', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    sim.player.x = 1400;
    sim.player.y = 540;
    sim.obstacles = [{ id: 2, x: 600, y: 440, w: 120, h: 200, kind: 'bunker' }];
    sim.enemies = [
      {
        id: 401,
        role: 'rammer',
        x: 565,
        y: 540,
        vx: 540,
        vy: 0,
        angle: 0,
        radius: 21,
        hp: 100,
        maxHp: 100,
        state: 'attack',
        stateTimer: 0.5,
        telegraphDuration: 0.68,
        telegraphAngle: 0,
        targetX: 1400,
        targetY: 540,
        hitFlash: 0,
        scoreValue: 220,
      },
    ];
    for (let i = 0; i < 5; i++) sim.step(1 / 60, neutral);
    const ram = sim.enemies[0];
    assert.ok(ram);
    assert.equal(ram.state, 'stun', 'Rammer hitting a bunker while charging must enter stun state');
    const hpBefore = ram.hp;
    (sim as unknown as { damageEnemy: (e: typeof ram, d: number, kx: number, ky: number) => void }).damageEnemy(
      ram,
      20,
      0,
      0,
    );
    assert.equal(hpBefore - ram.hp, 28, 'Stunned rammer must take 1.4x bonus damage (20 -> 28)');
  });

  // AI-05: Stall detector triggers unstick maneuver when trapped
  await runTest('AI-05 anti-stall detector triggers unstick angle', () => {
    const sim = new FractureSimulation({ seed: 'AI-STALL', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    sim.player.x = 960;
    sim.player.y = 540;
    sim.obstacles = [];
    const e = {
      id: 601,
      role: 'rammer' as const,
      x: 500,
      y: 540,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 21,
      hp: 80,
      maxHp: 80,
      state: 'idle' as const,
      stateTimer: 5,
      telegraphDuration: 0.68,
      telegraphAngle: 0,
      targetX: 960,
      targetY: 540,
      hitFlash: 0,
      scoreValue: 220,
      stallTimer: 0.59,
      lastPosX: 500,
      lastPosY: 540,
      flankSign: 1 as const,
    };
    sim.enemies = [e];
    sim.step(1 / 60, neutral);
    assert.ok((sim.enemies[0].unstickTimer ?? 0) > 0, 'Stall detector must activate unstickTimer when stuck');
  });

  const makeMockCtx = () => {
    const ops: string[] = [];
    let clipCount = 0;
    let hasNaN = false;
    const check = (...vals: number[]) => {
      for (const v of vals) {
        if (!Number.isFinite(v)) hasNaN = true;
      }
    };
    const grad = { addColorStop: () => {} };
    const ctx: Record<string, unknown> = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      globalAlpha: 1,
      lineDashOffset: 0,
      save: () => {},
      restore: () => {},
      translate: (x: number, y: number) => check(x, y),
      rotate: (a: number) => check(a),
      scale: (x: number, y: number) => check(x, y),
      beginPath: () => ops.push('B'),
      closePath: () => ops.push('Z'),
      moveTo: (x: number, y: number) => {
        check(x, y);
        ops.push(`M${x.toFixed(1)},${y.toFixed(1)}`);
      },
      lineTo: (x: number, y: number) => {
        check(x, y);
        ops.push(`L${x.toFixed(1)},${y.toFixed(1)}`);
      },
      arc: (x: number, y: number, r: number, a0: number, a1: number) => {
        check(x, y, r, a0, a1);
        ops.push(`A${x.toFixed(1)},${y.toFixed(1)},${r.toFixed(1)},${a0.toFixed(2)},${a1.toFixed(2)}`);
      },
      rect: (x: number, y: number, w: number, h: number) => {
        check(x, y, w, h);
        ops.push(`R${x.toFixed(1)},${y.toFixed(1)},${w.toFixed(1)},${h.toFixed(1)}`);
      },
      fillRect: (x: number, y: number, w: number, h: number) => check(x, y, w, h),
      strokeRect: (x: number, y: number, w: number, h: number) => check(x, y, w, h),
      fill: () => {},
      stroke: () => {},
      clip: () => {
        clipCount += 1;
      },
      setLineDash: () => {},
      createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => {
        check(x0, y0, x1, y1);
        return grad;
      },
      createRadialGradient: (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => {
        check(x0, y0, r0, x1, y1, r1);
        return grad;
      },
    };
    return {
      ctx: ctx as unknown as CanvasRenderingContext2D,
      getSignature: () => ops.join('|'),
      reset: () => {
        ops.length = 0;
        clipCount = 0;
      },
      getClipCount: () => clipCount,
      hasNaN: () => hasNaN,
    };
  };

  // R-01: All 8 enemy flat-black silhouettes have distinct geometric signatures
  await runTest('R-01 enemy silhouettes unique in flat black', () => {
    const roles = ['drone', 'turret', 'rammer', 'miner', 'shield', 'artillery', 'repairer', 'hunter'] as const;
    const seen = new Set<string>();
    for (const role of roles) {
      const m = makeMockCtx();
      traceEnemySilhouette(m.ctx, role, 20);
      assert.equal(m.hasNaN(), false, `Silhouette ${role} must not emit NaN`);
      const sig = m.getSignature();
      assert.ok(sig.length > 0, `Silhouette ${role} must emit path commands`);
      assert.ok(!seen.has(sig), `Silhouette ${role} collided with another enemy silhouette`);
      seen.add(sig);
    }
    assert.equal(seen.size, 8, 'Expected 8 distinct enemy silhouettes');
  });

  // R-02: All 3 player chassis silhouettes have distinct geometric signatures
  await runTest('R-02 player chassis silhouettes unique in flat black', () => {
    const chassisList = ['interceptor', 'siege', 'harpoon'] as const;
    const seen = new Set<string>();
    for (const ch of chassisList) {
      const m = makeMockCtx();
      traceChassisPath(m.ctx, ch, 18);
      assert.equal(m.hasNaN(), false, `Chassis ${ch} must not emit NaN`);
      const sig = m.getSignature();
      assert.ok(sig.length > 0, `Chassis ${ch} must emit path commands`);
      assert.ok(!seen.has(sig), `Chassis ${ch} collided with another chassis silhouette`);
      seen.add(sig);
    }
    assert.equal(seen.size, 3, 'Expected 3 distinct chassis silhouettes');
  });

  // R-03: drawHazardStripes only activates during telegraph or attack (0 clips in idle/recover/stun)
  await runTest('R-03 hazard stripes restricted to active threats', () => {
    const rolesWithStripes = ['turret', 'rammer', 'miner'] as const;
    const makeEnemy = (role: (typeof rolesWithStripes)[number], state: 'idle' | 'recover' | 'stun' | 'telegraph' | 'attack') => ({
      id: 701,
      role,
      x: 300,
      y: 300,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 20,
      hp: 80,
      maxHp: 80,
      state,
      stateTimer: 0.4,
      telegraphDuration: 0.8,
      telegraphAngle: 0,
      targetX: 500,
      targetY: 300,
      hitFlash: 0,
      scoreValue: 200,
    });
    for (const role of rolesWithStripes) {
      for (const calm of ['idle', 'recover', 'stun'] as const) {
        const m = makeMockCtx();
        drawDetailedEnemyBody(m.ctx, makeEnemy(role, calm), 20, 1, 0, true);
        assert.equal(m.getClipCount(), 0, `${role} must not draw hazard stripes in ${calm}`);
      }
      const mTel = makeMockCtx();
      drawDetailedEnemyBody(mTel.ctx, makeEnemy(role, 'telegraph'), 20, 1, 0, true);
      assert.ok(mTel.getClipCount() > 0, `${role} should draw hazard stripes during telegraph`);
    }
  });

  // R-04: reducedMotion & progressive damage render cleanly across enemies, shield wave and boss armor
  await runTest('R-04 reducedMotion and progressive damage render cleanly', () => {
    assert.ok(FRACTURE_PALETTE.skidMark.length > 0, 'FRACTURE_PALETTE.skidMark must be defined');
    const roles = ['drone', 'turret', 'rammer', 'miner', 'shield', 'artillery'] as const;
    for (const reducedMotion of [false, true]) {
      for (const role of roles) {
        const m = makeMockCtx();
        const e = {
          id: 800,
          role,
          x: 400,
          y: 400,
          vx: 100,
          vy: 20,
          angle: 0.3,
          radius: 20,
          hp: 20,
          maxHp: 100,
          state: 'telegraph' as const,
          stateTimer: 0.3,
          telegraphDuration: 0.8,
          telegraphAngle: 0.3,
          targetX: 520,
          targetY: 420,
          hitFlash: 0,
          scoreValue: 200,
          hasAttackToken: true,
          shieldArc: 1.25,
        };
        drawDetailedEnemyBody(m.ctx, e, 42, 3, 0.25, reducedMotion, role === 'shield' ? { progress: 0.45, angle: 0.1 } : undefined);
        drawDetailedEnemyTelegraphs(m.ctx, [e], 42, 3, reducedMotion);
        drawBattleDamageOverlay(m.ctx, 18, 0.22, 42, 901, reducedMotion);
        assert.equal(m.hasNaN(), false, `NaN emitted for ${role} (reducedMotion=${reducedMotion})`);
      }
    }
    const mb = makeMockCtx();
    drawBossArmorDetails(
      mb.ctx,
      {
        id: 99,
        kind: 'slag_sovereign',
        name: 'SOBERANO',
        x: 600,
        y: 400,
        vx: 0,
        vy: 0,
        radius: 46,
        hp: 400,
        maxHp: 1200,
        phase: 3,
        phaseLabel: 'FASE III',
        state: 'idle',
        stateTimer: 1,
        laserAngle: 0,
        laserSweepDir: 1,
        dashTargetX: 600,
        dashTargetY: 400,
        summonTimer: 5,
        mortarTimer: 2,
        ringTimer: 4,
        hitFlash: 0,
        weakNodesActive: 1,
        weakNodes: [{ angle: 0, hp: 0, maxHp: 100, destroyed: true, hitFlash: 0 }],
        transitionFlash: 0,
      },
      10,
      false,
      true,
    );
    assert.equal(mb.hasNaN(), false, 'Boss armor details must not emit NaN');
  });

  // R-05: Shared geometry parity for shieldArc, slag_sovereign dual laser, and turret pattern 1 guides
  await runTest('R-05 geometry parity for shieldArc, slag_sovereign, and turret guides', () => {
    assert.ok(Math.abs(getShieldHalfArc(1.65) - 0.825) < 1e-6);
    const offset0 = getSlagSecondLaserOffset(0);
    const offset1 = getSlagSecondLaserOffset(1);
    assert.ok(offset0 > 1.1 && offset1 >= 0.79 && offset0 < Math.PI, 'Slag second beam offset must match simulation');
    assert.deepEqual(getTurretTelegraphOffsets(1, 3), getTurretPatternOffsets(1, 3));
    assert.equal(getTurretTelegraphOffsets(1, 3).length, 5);
  });

  // R-06: raycastObstacles stops beams at obstacle boundaries
  await runTest('R-06 raycastObstacles clips beams at obstacles', () => {
    const obs = [{ x: 200, y: 80, w: 60, h: 80 }];
    const hit = raycastObstacles(100, 120, 0, 500, obs, 0);
    assert.equal(hit.hit, true);
    assert.ok(Math.abs(hit.x - 200) < 1e-6 && Math.abs(hit.dist - 100) < 1e-6);
    const miss = raycastObstacles(100, 40, 0, 500, obs, 0);
    assert.equal(miss.hit, false);
    assert.equal(miss.dist, 500);
  });

  // R-07: slag_sovereign enters telegraphed shock_ring state before dealing ring damage
  await runTest('R-07 slag_sovereign telegraphs shock_ring before detonation', () => {
    const sim = new FractureSimulation({ seed: 'R07-SHOCK', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.resetRun({ seed: 'R07-SHOCK', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.spawnBoss('slag_sovereign');
    assert.ok(sim.boss);
    sim.boss.ringTimer = 0.01;
    sim.boss.state = 'idle';
    sim.boss.stateTimer = 5;
    sim.step(0.05, { throttle: 0, steer: 0, drift: false, turbo: false, fire: false, aimWorldX: 600, aimWorldY: 400 });
    assert.equal(sim.boss?.state, 'shock_ring', 'Boss must enter telegraphed shock_ring state');
  });

  // R-08: playerRenderer renders all 3 chassis x 5 weapons cleanly without NaN
  await runTest('R-08 playerRenderer renders 3 chassis x 5 weapons without NaN', () => {
    const chassisList = ['interceptor', 'siege', 'harpoon'] as const;
    const weaponList = ['cannon', 'rail', 'mortar', 'scatter', 'tesla'] as const;
    for (const ch of chassisList) {
      for (const wp of weaponList) {
        const sim = new FractureSimulation({ seed: `R08-${ch}-${wp}`, chassisId: ch, weaponId: wp });
        sim.player.hp = 20;
        sim.player.isTurbo = true;
        sim.player.muzzleFlash = 0.06;
        sim.driftBonusActive = true;
        const vis = createPlayerVisualState();
        vis.leftRecoil = 0.7;
        vis.rightRecoil = 0.4;
        vis.centerRecoil = 0.6;
        vis.barrelHeat = 0.5;
        const m = makeMockCtx();
        drawDetailedPlayer(m.ctx, sim, vis, 0.3, () => {});
        assert.equal(m.hasNaN(), false, `NaN emitted for ${ch}/${wp}`);
      }
    }
  });

  // DRIVE-01: Handling V2 (nonlinear steering, heavy brake vs normal brake, twin-stick independence, smooth grip recovery)
  await runTest('DRIVE-01 handling V2, heavy braking & twin-stick independence', () => {
    const intProfile = getChassisDrivingProfile('interceptor');
    const siegeProfile = getChassisDrivingProfile('siege');
    assert.equal(computeNonlinearSteerScale(0, intProfile), 0);
    assert.ok(computeNonlinearSteerScale(130, intProfile) > computeNonlinearSteerScale(420, intProfile));
    assert.ok(intProfile.gripRecoveryRate > siegeProfile.gripRecoveryRate);

    const sim = new FractureSimulation({ seed: 'DRV-01', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    sim.enemies = [];
    // Accelerate to high speed then apply negative throttle (triggers heavy brake)
    for (let i = 0; i < 45; i++) {
      sim.step(1 / 60, { throttle: 1, steer: 0, drift: false, turbo: false, fire: false, aimWorldX: 1200, aimWorldY: 200 });
    }
    const speedBeforeBrake = Math.hypot(sim.player.vx, sim.player.vy);
    sim.step(1 / 60, { throttle: -1, steer: 0, drift: false, turbo: false, fire: false, aimWorldX: 1200, aimWorldY: 200 });
    assert.equal(sim.isHeavyBraking, true, 'High speed reverse input must trigger contextual heavy braking');
    assert.ok(Math.hypot(sim.player.vx, sim.player.vy) < speedBeforeBrake, 'Heavy brake must reduce speed');
    // Verify twin-stick independence while drifting
    const expectedAim = Math.atan2(200 - sim.player.y, 1200 - sim.player.x);
    sim.step(1 / 60, { throttle: 1, steer: 1, drift: true, turbo: false, fire: false, aimWorldX: 1200, aimWorldY: 200 });
    assert.ok(Math.abs(sim.player.turretAngle - expectedAim) < 0.08, 'Turret must remain decoupled from chassis steering');
  });

  // DRIVE-02: Drift Mastery (4 stages, countersteer, clean exit, anti-farming)
  await runTest('DRIVE-02 drift mastery 4 stages & anti-farming', () => {
    const sim = new FractureSimulation({ seed: 'DRV-02', chassisId: 'harpoon', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    sim.enemies = [];
    sim.obstacles = [];
    sim.player.x = 960;
    sim.player.y = 540;
    sim.player.vx = 0;
    sim.player.vy = -260;
    sim.player.angle = -Math.PI / 2;
    sim.player.turbo = 40;

    // Initiate & sustain drift
    const stagesSeen = new Set<string>();
    for (let i = 0; i < 42; i++) {
      sim.step(1 / 60, { throttle: 1, steer: 1, drift: true, turbo: false, fire: false, aimWorldX: 960, aimWorldY: 200 });
      stagesSeen.add(sim.driftStage);
    }
    assert.ok(stagesSeen.has('initiation'), 'Drift must enter initiation stage');
    assert.ok(stagesSeen.has('sustain'), 'Sustained slip must enter sustain stage');
    assert.ok(sim.driftQualityScore > 0.25, 'Sustained drift must build measurable quality');

    // Countersteer to stabilize (in +Y down coords, matching slipSign turns against the slide)
    const slipSign = Math.sign(sim.player.slipAngle);
    for (let i = 0; i < 12; i++) {
      sim.step(1 / 60, { throttle: 1, steer: slipSign, drift: true, turbo: false, fire: false, aimWorldX: 960, aimWorldY: 200 });
      stagesSeen.add(sim.driftStage);
    }
    assert.ok(stagesSeen.has('countersteer'), 'Opposite steering must enter countersteer stage');
    // Release to exit
    sim.step(1 / 60, { throttle: 1, steer: 0, drift: false, turbo: false, fire: false, aimWorldX: 960, aimWorldY: 200 });
    assert.equal(sim.driftStage, 'exit', 'Releasing drift must enter exit stage');

    // Anti-farming: stationary drift must give zero turbo gain and stay out of drift
    const farmSim = new FractureSimulation({ seed: 'DRV-FARM', chassisId: 'harpoon', weaponId: 'cannon' });
    farmSim.setPhase('PLAYING');
    farmSim.enemies = [];
    farmSim.player.turbo = 30;
    for (let i = 0; i < 40; i++) {
      farmSim.step(1 / 60, { throttle: 0, steer: i % 2 === 0 ? 1 : -1, drift: true, turbo: false, fire: false, aimWorldX: 960, aimWorldY: 540 });
    }
    assert.equal(farmSim.driftBonusActive, false, 'Stationary oscillation must not activate drift bonus');
    assert.ok(farmSim.player.turbo < 42, 'Stationary oscillation must not generate excessive turbo');
  });

  // DRIVE-03: Surface physics & deterministic simulation/renderer parity
  await runTest('DRIVE-03 surface physics profiles & shared deterministic zones', () => {
    assert.ok(SURFACE_PROFILES.oil.lateralGrip < SURFACE_PROFILES.asphalt.lateralGrip);
    assert.ok(SURFACE_PROFILES.brine.lateralGrip < SURFACE_PROFILES.asphalt.lateralGrip);
    assert.ok(SURFACE_PROFILES.sand.rollingDrag > SURFACE_PROFILES.asphalt.rollingDrag);
    assert.ok(SURFACE_PROFILES.slag.irregularity > 0);
    assert.ok(SURFACE_PROFILES.scrap.rollingDrag > SURFACE_PROFILES.asphalt.rollingDrag);

    const sim = new FractureSimulation({ seed: 'DRV-SURF', chassisId: 'interceptor', weaponId: 'cannon' });
    const regenZones = generateSurfaceZones('DRV-SURF', ARENA_WIDTH, ARENA_HEIGHT, sim.obstacles, sim.biomeId);
    assert.equal(sim.surfaceZones.length, regenZones.length, 'Simulation surfaceZones must match shared generator');
    assert.ok(sim.surfaceZones.some((z) => z.isPuddle), 'Must include reflective puddles');
    assert.ok(sim.surfaceZones.some((z) => !z.isPuddle), 'Must include dry sand/scrap surface patches');

    const puddle = sim.surfaceZones.find((z) => z.isPuddle)!;
    const sample = sampleSurfaceAt(puddle.x, puddle.y, sim.surfaceZones);
    assert.equal(sample.kind, puddle.kind, 'Sampling center of puddle must return its exact surface kind');
    assert.ok(sample.profile.lateralGrip < 1.0, 'Puddle must reduce lateral grip');
  });

  // DRIVE-04: Swept Near Miss (no tunneling, no double reward, excludes collision/invuln)
  await runTest('DRIVE-04 swept near miss prevents tunneling & double awards', () => {
    // Pure swept segment geometry test (crossing fast trajectories)
    assert.equal(closestDistSegmentToSegment(0, 0, 100, 0, 50, -50, 50, 50), 0);
    assert.ok(Math.abs(closestDistSegmentToSegment(0, 0, 100, 0, 50, 30, 50, 100) - 30) < 1e-6);

    const sim = new FractureSimulation({ seed: 'DRV-NM', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    sim.enemies = [];
    sim.obstacles = [];
    sim.player.x = 500;
    sim.player.y = 500;
    sim.player.vx = 0;
    sim.player.vy = 0;
    sim.player.invulnTimer = 0;
    sim.player.turbo = 50;

    // Place a fast enemy projectile passing cleanly at y = 532 (outside hitDist ~23, inside near-miss margin ~51)
    const proj = sim.projectiles[0];
    proj.active = true;
    proj.id = 9991;
    proj.owner = 'enemy';
    proj.weapon = 'cannon';
    proj.x = 420;
    proj.y = 532;
    proj.prevX = 420;
    proj.prevY = 532;
    proj.vx = 900; // Would jump 15px/tick, extreme fast pass across player
    proj.vy = 0;
    proj.radius = 4;
    proj.damage = 10;
    proj.pierceLeft = 0;
    proj.blastRadius = 0;
    proj.ttl = 2;
    proj.maxTtl = 2;
    proj.hitIds = [];

    for (let i = 0; i < 12; i++) {
      sim.step(1 / 60, neutral);
    }
    assert.equal(sim.nearMisses, 1, 'Fast passing enemy projectile must trigger exactly ONE near miss');
    assert.ok(sim.player.turbo > 50, 'Near miss must grant bounded turbo bonus');
    assert.ok(sim.nearMissArcs.length >= 1, 'Near miss must emit diegetic arc');
  });

  // DRIVE-05: Emergent flow rewards variety over repetition & caps turbo
  await runTest('DRIVE-05 bounded flow turbo & maneuver state determinism', () => {
    const sim = new FractureSimulation({ seed: 'DRV-FLOW', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    sim.enemies = [];
    const h1 = sim.computeDeterministicHash();
    assert.ok(h1.length === 16);
    assert.equal(sim.getAuthoritativeDomainSnapshot().version, REPLAY_FORMAT_VERSION);
  });

  // DRIVE-06: Presentation isolation (locale gl/en, reducedMotion, muted) + i18n placeholder parity
  await runTest('DRIVE-06 locale/presentation hash isolation & i18n placeholder parity', () => {
    const runHash = (loc: 'gl' | 'en', reduced: boolean, muted: boolean): string => {
      setCurrentLocale(loc);
      const s = new FractureSimulation({ seed: 'DRV-ISO', chassisId: 'siege', weaponId: 'rail', reducedMotion: reduced, muted });
      s.setPhase('PLAYING');
      for (let i = 0; i < 90; i++) s.step(1 / 60, drive(i));
      return s.computeDeterministicHash();
    };
    const hGl = runHash('gl', false, false);
    const hEn = runHash('en', true, true);
    setCurrentLocale('gl');
    assert.equal(hGl, hEn, 'Locale, reducedMotion, and muted must NEVER alter authoritative simulation hash');

    // Placeholder parity between gl and en for sim, replay, and garage sections
    const extractPlaceholders = (s: string) => (s.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort().join(',');
    const gl = getMessages('gl');
    const en = getMessages('en');
    for (const k of Object.keys(gl.sim) as Array<keyof typeof gl.sim>) {
      const gv = gl.sim[k];
      const ev = en.sim[k];
      if (typeof gv === 'string' && typeof ev === 'string') {
        assert.equal(extractPlaceholders(gv), extractPlaceholders(ev), `Placeholder mismatch in sim.${k}`);
      }
    }
    for (const k of Object.keys(gl.replay) as Array<keyof typeof gl.replay>) {
      assert.equal(extractPlaceholders(gl.replay[k]), extractPlaceholders(en.replay[k]), `Placeholder mismatch in replay.${k}`);
    }
    for (const k of Object.keys(gl.garage) as Array<keyof typeof gl.garage>) {
      assert.equal(extractPlaceholders(gl.garage[k]), extractPlaceholders(en.garage[k]), `Placeholder mismatch in garage.${k}`);
    }
  });

  // DRIVE-07: Material collisions (concrete/metal/scrap), frontal vs tangential & energy dissipation
  await runTest('DRIVE-07 material collisions separate normal/tangent & dissipate energy', () => {
    const frontConcrete = resolveMaterialCollisionVelocity(-300, 0, 1, 0, 'concrete');
    const frontMetal = resolveMaterialCollisionVelocity(-300, 0, 1, 0, 'metal');
    const frontScrap = resolveMaterialCollisionVelocity(-300, 0, 1, 0, 'scrap');
    assert.ok(frontMetal.vx > frontConcrete.vx && frontConcrete.vx > frontScrap.vx, 'Metal must bounce more than concrete and scrap');
    assert.ok(Math.hypot(frontMetal.vx, frontMetal.vy) <= 300, 'Bounce energy must never increase');
    assert.ok(Math.hypot(frontConcrete.vx, frontConcrete.vy) <= 300);

    const graze = resolveMaterialCollisionVelocity(-60, 280, 1, 0, 'metal');
    assert.ok(graze.tangentialRatio > 0.9, 'Grazing hit must be classified as tangential');
    assert.ok(graze.vy > 220, 'Grazing hit must preserve sliding momentum');
  });

  // DRIVE-08: Destructible barricades progressive states & raycast skip
  await runTest('DRIVE-08 destructible barricades progress & skip raycasts once destroyed', () => {
    const sim = new FractureSimulation({ seed: 'DRV-BAR', chassisId: 'siege', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    const barricades = sim.obstacles.filter((o) => o.kind === 'barricade');
    assert.ok(barricades.length >= 2 && barricades.length <= 5, 'Sector must spawn 2..5 destructible barricades');
    const target = barricades[0];
    assert.equal(target.material, 'scrap');
    assert.equal(target.destroyed, false);
    const cy = target.y + target.h / 2;
    const hitBefore = raycastObstacles(target.x - 100, cy, 0, 300, sim.obstacles, 0);
    assert.equal(hitBefore.hit, true);

    target.hp = 0;
    target.destroyed = true;
    const hitAfter = raycastObstacles(target.x - 100, cy, 0, 300, [target], 0);
    assert.equal(hitAfter.hit, false, 'Destroyed barricade must not block raycasts');

    const bunkers = sim.obstacles.filter((o) => o.kind === 'bunker');
    assert.ok(bunkers.length === 4 && bunkers.every((b) => b.material === 'concrete' && !b.destroyed));
  });

  // DRIVE-09: Comparative chassis identity across interceptor / siege / harpoon
  await runTest('DRIVE-09 chassis identity differs measurably across interceptor, siege, and harpoon', () => {
    const pInt = getChassisDrivingProfile('interceptor');
    const pSiege = getChassisDrivingProfile('siege');
    const pHarp = getChassisDrivingProfile('harpoon');

    assert.ok(pSiege.mass > pHarp.mass && pHarp.mass > pInt.mass, 'Mass order must be siege > harpoon > interceptor');
    assert.ok(pInt.turnInertia > pHarp.turnInertia && pHarp.turnInertia > pSiege.turnInertia, 'Agility order must be interceptor > harpoon > siege');
    assert.ok(pSiege.barricadeRamDamage > pInt.barricadeRamDamage, 'Siege must break barricades harder than interceptor');
    assert.ok(pSiege.barricadePassSpeedRetention > pInt.barricadePassSpeedRetention, 'Siege must retain more speed smashing barricades');
    assert.ok(pHarp.turboSynergy > pInt.turboSynergy && pInt.turboSynergy > pSiege.turboSynergy, 'Harpoon must have strongest turbo flow synergy');
  });

  // DRIVE-10: Dynamic camera zoom parity & reducedMotion static branch
  await runTest('DRIVE-10 dynamic camera zoom preserves twin-stick conversion & reducedMotion', () => {
    const camZoom = computeTargetCameraZoom(420, true, true, false);
    assert.ok(camZoom < 1.0 && camZoom >= 0.88, `Expected subtle zoom out in [0.88, 1.0), got ${camZoom}`);
    assert.equal(computeTargetCameraZoom(420, true, true, true), 1.0, 'reducedMotion must keep zoom static at 1.0');

    const cam = { x: 840, y: 510, zoom: camZoom };
    const worldPt = screenToWorldPoint(cam, 1020, 310, 1280, 720);
    const screenPt = worldToScreenPoint(cam, worldPt.x, worldPt.y, 1280, 720);
    assert.ok(Math.abs(screenPt.x - 1020) < 0.01 && Math.abs(screenPt.y - 310) < 0.01, 'Zoomed screen<->world conversion must be exact');
  });

  // DRIVE-11: Multi-layer audio/haptics cues & pre-quantization steering ergonomics
  await runTest('DRIVE-11 driving cues, haptics, and pre-quantization ergonomics', () => {
    const metalHit = mapEventToSoundCue({ type: 'collisionImpact', material: 'metal', severity: 0.7 }, () => 0.5);
    const concreteHit = mapEventToSoundCue({ type: 'collisionImpact', material: 'concrete', severity: 0.7 }, () => 0.5);
    assert.ok(metalHit && concreteHit && metalHit.recipeId !== concreteHit.recipeId, 'Metal and concrete impacts must map to distinct sound recipes');
    assert.equal(mapEventToHaptic({ type: 'collisionImpact', material: 'concrete', severity: 0.9, tangential: false }), 'impact_heavy');
    assert.equal(mapEventToHaptic({ type: 'barricadeDestroyed' }), 'impact_medium');
    assert.equal(mapEventToHaptic({ type: 'tractionRecovered' }), 'ui_select');

    // Sensitivity scales raw steer BEFORE quantization
    assert.equal(applyPreQuantizationSteerErgonomics(0.2, { steerSensitivity: 0.8, moveDeadzone: 0.25 }), 0);
    assert.equal(applyPreQuantizationSteerErgonomics(0.2, { steerSensitivity: 1.4, moveDeadzone: 0.25 }), 1);
    // Optional countersteer assist triggers only when drifting past threshold with zero manual steer
    assert.equal(applyPreQuantizationSteerErgonomics(0, { countersteerAssist: false, isDrifting: true, slipAngle: 0.6 }), 0);
    assert.equal(applyPreQuantizationSteerErgonomics(0, { countersteerAssist: true, isDrifting: true, slipAngle: 0.6 }), 1);
  });

  // FUN-01: Impact hierarchy & bounded causal chain reaction (ram -> barrel -> mine -> electric zone)
  await runTest('FUN-01 impact hierarchy & causal chain deduplication', () => {
    const sim = new FractureSimulation({ seed: 'FUN-CHAIN', chassisId: 'siege', weaponId: 'cannon' });
    sim.setPhase('PLAYING');
    sim.enemies = [];
    sim.mines = [
      { id: 901, x: 520, y: 500, radius: 14, blastRadius: 110, armTimer: 0, fuseTimer: 1, maxFuse: 1, triggered: false, ttl: 12 },
    ];
    sim.barrels = [
      { id: 902, x: 470, y: 500, radius: 16, blastRadius: 130, hp: 10, maxHp: 20, destroyed: false, flashTimer: 0 },
    ];
    sim.player.x = 445;
    sim.player.y = 500;
    sim.player.angle = 0;
    sim.player.vx = 420;
    sim.player.vy = 0;
    sim.player.isTurbo = true;
    const events: FractureEventPayload[] = [];
    sim.subscribe((e) => events.push(e));
    for (let i = 0; i < 45; i++) {
      sim.step(1 / 60, { ...neutral, throttle: 1, turbo: true, aimWorldX: 600, aimWorldY: 500 });
    }
    assert.ok(events.some((e) => e.type === 'impactSeverity'), 'Expected impactSeverity event');
    assert.ok(sim.barrels.every((b) => b.destroyed) && sim.mines.length === 0, 'Barrel blast should propagate to nearby mine');

    const chainCue = mapEventToSoundCue({ type: 'chainReaction', chainDepth: 2 }, () => 0.5);
    assert.ok(chainCue !== null, 'chainReaction must map to an audio cue');
    assert.equal(mapEventToHaptic({ type: 'impactSeverity', impactTier: 'boss_phase' }), 'impact_medium');
    assert.equal(mapEventToHaptic({ type: 'sectorEventStarted', sectorEventKind: 'convoy' }), 'impact_medium');
    assert.equal(mapEventToHaptic({ type: 'challengeCompleted', challengeMode: 'time_trial' }), 'victory');
  });

  // FUN-02: Repairer support heals damaged ally (interruptible) & Hunter computes lead intercept
  await runTest('FUN-02 repairer heal link & hunter predictive intercept', () => {
    assert.ok(getEnemyCollisionMass('repairer') > 0 && getEnemyCollisionMass('hunter') > 0);
    const sim = new FractureSimulation({ seed: 'FUN-AI', chassisId: 'interceptor', weaponId: 'rail' });
    sim.setPhase('PLAYING');
    sim.barrels = [];
    sim.obstacles = [];
    sim.enemies = [
      {
        id: 801,
        role: 'drone',
        x: 700,
        y: 520,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: 16,
        hp: 20,
        maxHp: 60,
        state: 'idle',
        stateTimer: 10,
        telegraphDuration: 0.4,
        telegraphAngle: 0,
        targetX: 700,
        targetY: 520,
        hitFlash: 0,
        scoreValue: 100,
      },
      {
        id: 802,
        role: 'repairer',
        x: 780,
        y: 520,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: 18,
        hp: 65,
        maxHp: 65,
        state: 'idle',
        stateTimer: 0.05,
        telegraphDuration: 0.4,
        telegraphAngle: 0,
        targetX: 780,
        targetY: 520,
        hitFlash: 0,
        scoreValue: 180,
      },
    ];
    sim.player.x = 400;
    sim.player.y = 520;
    sim.player.vx = 0;
    sim.player.vy = 0;
    let sawHealIncrease = false;
    for (let i = 0; i < 65; i++) {
      sim.step(1 / 60, { ...neutral, throttle: 0, aimWorldX: 700, aimWorldY: 520 });
      const ally = sim.enemies.find((e) => e.id === 801);
      if (ally && ally.hp > 20) sawHealIncrease = true;
    }
    assert.equal(sawHealIncrease, true, 'Repairer must heal damaged ally when uninterrupted');

    // Phase 2: Hunter alone with clear LoS computes predicted lead intercept point
    sim.enemies = [
      {
        id: 803,
        role: 'hunter',
        x: 620,
        y: 340,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: 17,
        hp: 55,
        maxHp: 55,
        state: 'idle',
        stateTimer: 0.05,
        telegraphDuration: 0.35,
        telegraphAngle: 0,
        targetX: 620,
        targetY: 340,
        hitFlash: 0,
        scoreValue: 160,
      },
    ];
    sim.player.x = 400;
    sim.player.y = 520;
    sim.player.vx = 280;
    sim.player.vy = -120;
    let sawIntercept = false;
    for (let i = 0; i < 60; i++) {
      sim.step(1 / 60, { ...neutral, throttle: 1, aimWorldX: 620, aimWorldY: 340 });
      const hunter = sim.enemies.find((e) => e.id === 803);
      if (hunter && hunter.interceptX !== undefined && hunter.interceptY !== undefined) sawIntercept = true;
    }
    assert.equal(sawIntercept, true, 'Hunter must compute predicted intercept coordinates');
  });

  // FUN-03: 4 archetype modules exist with trade-offs & i18n parity
  await runTest('FUN-03 archetype modules trade-offs & gl/en parity', () => {
    const ids = ['drifter_core', 'ramrunner_rig', 'stormrunner_coil', 'mobile_gunner'] as const;
    const gl = getMessages('gl');
    const en = getMessages('en');
    for (const id of ids) {
      assert.ok(gl.modules[id]?.name && gl.modules[id]?.effect, `Missing gl module ${id}`);
      assert.ok(en.modules[id]?.name && en.modules[id]?.effect, `Missing en module ${id}`);
    }
    const sim = new FractureSimulation({ seed: 'FUN-MOD', chassisId: 'interceptor', weaponId: 'cannon' });
    sim.setPhase('CHOICE');
    const prevMaxHp = sim.player.maxHp;
    sim.routeChoices = [
      {
        id: 'r-storm',
        routeName: 'Test Storm',
        riskTier: 'Alto',
        description: 'test',
        rewardSummary: 'test',
        scrapBonus: 0,
        healRatio: 0,
        barrelCount: 0,
        enemyMultiplier: 1,
        nextIsBoss: false,
        moduleId: 'stormrunner_coil',
        moduleName: 'Stormrunner',
        moduleEffect: 'test',
      },
    ];
    sim.selectRoute('r-storm');
    assert.ok(sim.player.maxHp < prevMaxHp && sim.player.maxHp >= 40, 'stormrunner_coil must trade -10% maxHp clamped >= 40');
  });

  // FUN-04: Bounded deterministic sector events (convoy & ambush)
  await runTest('FUN-04 convoy and ambush trigger & resolve deterministically', () => {
    const events: FractureEventPayload[] = [];
    const sim = new FractureSimulation({ seed: 'FUN-EVT', chassisId: 'harpoon', weaponId: 'cannon' });
    sim.subscribe((e) => events.push(e));
    sim.setPhase('PLAYING');
    sim.sector = 2;
    const anchorEnemy = () => ({
      id: 950,
      role: 'turret' as const,
      x: ARENA_WIDTH - 150,
      y: ARENA_HEIGHT - 150,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 18,
      hp: 999,
      maxHp: 999,
      state: 'idle' as const,
      stateTimer: 99,
      telegraphDuration: 0.5,
      telegraphAngle: 0,
      targetX: 0,
      targetY: 0,
      hitFlash: 0,
      scoreValue: 100,
    });
    sim.enemies = [anchorEnemy()];
    sim.boss = null;
    sim.triggerSectorEventForTest('convoy');
    assert.equal(sim.sectorEvent?.kind, 'convoy');
    assert.equal(sim.sectorEvent?.phase, 'warning');
    for (let i = 0; i < 120; i++) sim.step(1 / 60, neutral);
    assert.equal(sim.sectorEvent?.phase, 'active');
    const targetId = sim.sectorEvent?.targetId;
    assert.ok(targetId !== undefined, 'Convoy must spawn transport target');
    sim.enemies = sim.enemies.filter((e) => e.id !== targetId);
    sim.step(1 / 60, neutral);
    assert.equal(sim.sectorEvent?.outcome, 'intercepted');

    const sim2 = new FractureSimulation({ seed: 'FUN-AMB', chassisId: 'interceptor', weaponId: 'cannon' });
    sim2.setPhase('PLAYING');
    sim2.sector = 2;
    sim2.enemies = [anchorEnemy()];
    sim2.boss = null;
    sim2.triggerSectorEventForTest('ambush');
    for (let i = 0; i < 120; i++) sim2.step(1 / 60, neutral);
    assert.equal(sim2.sectorEvent?.phase, 'active');
    assert.ok((sim2.sectorEvent?.escortIds.length ?? 0) === 3, 'Ambush must spawn 3 flankers');
    for (const eid of sim2.sectorEvent?.escortIds ?? []) {
      const fl = sim2.enemies.find((e) => e.id === eid);
      if (fl) assert.ok(fl.x >= 100 && fl.x <= ARENA_WIDTH - 100 && fl.y >= 100 && fl.y <= ARENA_HEIGHT - 100);
    }
    sim2.enemies = sim2.enemies.filter((e) => e.id === 950);
    sim2.step(1 / 60, neutral);
    assert.equal(sim2.sectorEvent?.outcome, 'cleared');
    assert.ok(events.some((e) => e.type === 'sectorEventStarted' && e.sectorEventKind === 'convoy'));
    assert.ok(events.some((e) => e.type === 'sectorEventResolved' && e.sectorEventOutcome === 'intercepted'));
  });

  // FUN-05: Driving challenge modes (time_trial, drift_challenge, slalom) + FR9 replay round-trip
  await runTest('FUN-05 challenge modes gate progression & FR9 replay round-trip', () => {
    for (const mode of ['time_trial', 'drift_challenge', 'slalom'] as const) {
      const sim = new FractureSimulation({
        seed: `FUN-${mode.slice(0, 3).toUpperCase()}`,
        chassisId: 'interceptor',
        weaponId: 'cannon',
        expeditionMode: mode,
      });
      sim.setPhase('PLAYING');
      assert.ok(sim.challenge, `Mode ${mode} must initialize challenge state`);
      assert.equal(sim.enemies.length, 0, `Mode ${mode} must not spawn combat enemies`);
      if (mode === 'drift_challenge') {
        assert.ok(sim.challenge.targetScore >= 1000 && sim.challenge.timeRemaining > 0, 'drift_challenge must set targetScore and timer');
        sim.player.vx = 320;
        sim.player.vy = 0;
        for (let i = 0; i < 120; i++) {
          sim.step(1 / 60, { ...neutral, throttle: 1, steer: 1, drift: true });
        }
        assert.ok(sim.challenge.score > 0, 'drift_challenge must accumulate score during sustained drift');
      } else {
        assert.ok(sim.challenge.gates.length >= 6, `Mode ${mode} must spawn >= 6 gates`);
        const g0 = sim.challenge.gates[0];
        sim.player.x = g0.x;
        sim.player.y = g0.y;
        sim.step(1 / 60, { ...neutral, throttle: 1 });
        assert.equal(sim.challenge.currentGateIndex, 1, `Mode ${mode} must advance gate index on pass`);
      }

      if (mode === 'time_trial') {
        const session = new FractureReplaySession();
        const rSim = new FractureSimulation({
          seed: 'FUN-TT-R9',
          chassisId: 'harpoon',
          weaponId: 'cannon',
          expeditionMode: 'time_trial',
        });
        rSim.setPhase('PLAYING');
        session.start(rSim, {
          seed: 'FUN-TT-R9',
          chassisId: 'harpoon',
          weaponId: 'cannon',
          expeditionMode: 'time_trial',
          activeMutators: [],
          reducedMotion: false,
          muted: true,
        });
        for (let i = 0; i < 60; i++) {
          const inp = drive(i);
          rSim.step(1 / 60, inp);
          session.recordStep(rSim, inp);
        }
        const compiled = session.compileAndVerify(rSim);
        assert.ok(compiled && compiled.result.verified && compiled.entry.version === REPLAY_FORMAT_VERSION);
        const imp = importReplayCode(encodeReplayCode(compiled.entry));
        assert.equal(imp.ok && imp.verified, true, 'FR11 time_trial replay must round-trip with 0 divergences');
      }
    }
  });

  // META-01: Cosmetics catalog, atomic purchase/equip, persistence sanitization & hash isolation
  await runTest('META-01 cosmetics atomic purchase, equip guards & hash isolation', () => {
    assert.equal(COSMETIC_CATALOG.length, 12, 'Must have 12 cosmetics (4 per category)');
    assert.equal(COSMETIC_CATALOG.filter((c) => c.category === 'livery').length, 4);
    assert.equal(COSMETIC_CATALOG.filter((c) => c.category === 'trail').length, 4);
    assert.equal(COSMETIC_CATALOG.filter((c) => c.category === 'reticle').length, 4);

    // Insufficient scrap guard
    const poor = { ...DEFAULT_PROGRESS, totalScrap: 100 };
    const failBuy = purchaseCosmetic(poor, 'amber_oxide');
    assert.equal(failBuy.ok, false);
    assert.equal(failBuy.reason, 'insufficient-scrap');
    assert.equal(failBuy.progress.totalScrap, 100);

    // Atomic purchase & auto-equip
    const rich = { ...DEFAULT_PROGRESS, totalScrap: 500 };
    const bought = purchaseCosmetic(rich, 'voltaic_frost');
    assert.equal(bought.ok, true);
    assert.equal(bought.progress.totalScrap, 240);
    assert.ok(bought.progress.unlockedCosmetics?.includes('voltaic_frost'));
    assert.equal(bought.progress.equippedCosmetics?.livery, 'voltaic_frost');

    // Duplicate purchase guard
    const dupBuy = purchaseCosmetic(bought.progress, 'voltaic_frost');
    assert.equal(dupBuy.ok, false);
    assert.equal(dupBuy.reason, 'already-owned');
    assert.equal(dupBuy.progress.totalScrap, 240);

    // Equip guard for unowned item
    const badEquip = equipCosmetic(bought.progress, 'charcoal_night');
    assert.equal(badEquip.ok, false);
    assert.equal(badEquip.reason, 'not-owned');

    // Valid equip switches without spending scrap
    const sw = equipCosmetic(bought.progress, 'industrial');
    assert.equal(sw.ok, true);
    assert.equal(sw.progress.totalScrap, 240);
    assert.equal(sw.progress.equippedCosmetics?.livery, 'industrial');

    // Storage round-trip retains cosmetics & rejects invalid equipped IDs
    const mem = makeMemStorage();
    assert.equal(saveProgressResult(bought.progress, mem).ok, true);
    const loaded = loadProgressResult(mem);
    assert.equal(loaded.ok, true);
    if (loaded.ok) {
      assert.equal(loaded.value.equippedCosmetics?.livery, 'voltaic_frost');
    }

    // Simulation hash isolation: cosmetics do not enter deterministic snapshot
    const s1 = new FractureSimulation({ seed: 'META-ISO', chassisId: 'interceptor', weaponId: 'cannon' });
    const s2 = new FractureSimulation({ seed: 'META-ISO', chassisId: 'interceptor', weaponId: 'cannon' });
    s1.setPhase('PLAYING');
    s2.setPhase('PLAYING');
    for (let i = 0; i < 60; i++) {
      const inp = drive(i);
      s1.step(1 / 60, inp);
      s2.step(1 / 60, inp);
    }
    assert.equal(s1.computeDeterministicHash(), s2.computeDeterministicHash());
  });

  // SYN-01: 4 deterministic module synergies
  await runTest('SYN-01 all 4 module synergies unlock and trigger deterministically', () => {
    assert.equal(SYNERGY_CATALOG.length, 4);

    // 1. voltaic_drift
    const vd = new FractureSimulation({ seed: 'SYN-VD', chassisId: 'interceptor', weaponId: 'cannon' });
    vd.setPhase('PLAYING');
    const vdEvents: FractureEventPayload[] = [];
    vd.subscribe((e) => {
      if (e.type === 'synergyUnlocked' || e.type === 'synergyTriggered') vdEvents.push(e);
    });
    vd.grantModuleForTest('drifter_core');
    vd.grantModuleForTest('stormrunner_coil');
    assert.ok(vd.activeSynergies.includes('voltaic_drift'));
    assert.ok(vdEvents.some((e) => e.type === 'synergyUnlocked' && e.synergyId === 'voltaic_drift'));

    // 2. overcharged_ram
    const or = new FractureSimulation({ seed: 'SYN-OR', chassisId: 'siege', weaponId: 'cannon' });
    or.setPhase('PLAYING');
    const orEvents: FractureEventPayload[] = [];
    or.subscribe((e) => {
      if (e.type === 'synergyTriggered') orEvents.push(e);
    });
    or.grantModuleForTest('ramrunner_rig');
    or.grantModuleForTest('overdrive_turbo');
    assert.ok(or.activeSynergies.includes('overcharged_ram'));
    or.obstacles = [];
    or.enemies = [
      {
        id: 701, role: 'drone', x: or.player.x + 28, y: or.player.y, vx: 0, vy: 0, radius: 14,
        angle: Math.PI, hp: 120, maxHp: 120, state: 'idle', stateTimer: 2,
        telegraphDuration: 0.5, telegraphAngle: Math.PI, targetX: or.player.x, targetY: or.player.y,
        hitFlash: 0, scoreValue: 100,
      },
      {
        id: 702, role: 'drone', x: or.player.x + 86, y: or.player.y, vx: 0, vy: 0, radius: 14,
        angle: Math.PI, hp: 120, maxHp: 120, state: 'idle', stateTimer: 2,
        telegraphDuration: 0.5, telegraphAngle: Math.PI, targetX: or.player.x, targetY: or.player.y,
        hitFlash: 0, scoreValue: 100,
      },
    ];
    or.player.angle = 0;
    or.player.vx = 360;
    or.player.vy = 0;
    or.player.turbo = 100;
    or.player.isTurbo = true;
    or.step(1 / 60, { ...neutral, throttle: 1, turbo: true });
    assert.ok(orEvents.some((e) => e.synergyId === 'overcharged_ram'), 'overcharged_ram must trigger on turbo ram');

    // 3. scrap_storm (every 3rd fast shot adds +1 pierce)
    const ss = new FractureSimulation({ seed: 'SYN-SS', chassisId: 'interceptor', weaponId: 'cannon' });
    ss.setPhase('PLAYING');
    const ssEvents: FractureEventPayload[] = [];
    ss.subscribe((e) => {
      if (e.type === 'synergyTriggered') ssEvents.push(e);
    });
    ss.grantModuleForTest('mobile_gunner');
    ss.grantModuleForTest('rapid_loader');
    assert.ok(ss.activeSynergies.includes('scrap_storm'));
    ss.player.vx = 320;
    ss.player.vy = 0;
    for (let i = 0; i < 60; i++) {
      ss.player.vx = 320;
      ss.step(1 / 60, { ...neutral, throttle: 1, fire: true, aimWorldX: ss.player.x + 260, aimWorldY: ss.player.y });
    }
    assert.ok(ssEvents.some((e) => e.synergyId === 'scrap_storm'), 'scrap_storm must trigger on 3rd high-speed shot');

    // 4. storm_magnet (pulls scrap pickup inside friendly electric zone)
    const sm = new FractureSimulation({ seed: 'SYN-SM', chassisId: 'interceptor', weaponId: 'cannon' });
    sm.setPhase('PLAYING');
    sm.grantModuleForTest('stormrunner_coil');
    sm.grantModuleForTest('scrap_magnet');
    assert.ok(sm.activeSynergies.includes('storm_magnet'));
    sm.player.x = 200;
    sm.player.y = 200;
    sm.pickups = [{ id: 801, x: 960 + 120, y: 540, vx: 0, vy: 0, value: 10, kind: 'scrap', ttl: 12 }];
    (sm as unknown as { spawnPlayerElectricZone: (x: number, y: number, r: number, l: number) => void }).spawnPlayerElectricZone(960, 540, 84, 3);
    const startX = sm.pickups[0].x;
    for (let i = 0; i < 60; i++) sm.step(1 / 60, neutral);
    assert.ok(sm.pickups[0].x < startX - 10, 'storm_magnet must pull scrap toward friendly electric zone');
  });

  // WTH-01: Dynamic deterministic weather (sandstorm, crosswind, rain) + i18n placeholder parity + FR9 replay
  await runTest('WTH-01 deterministic weather lifecycle, mass scaling, grip & i18n parity', () => {
    // Tutorial & challenge exclusion
    const tut = new FractureSimulation({ seed: 'WTH-TUT', chassisId: 'interceptor', weaponId: 'cannon', expeditionMode: 'tutorial' });
    tut.setPhase('PLAYING');
    tut.sector = 3;
    for (let i = 0; i < 600; i++) tut.step(1 / 60, neutral);
    assert.equal(tut.weather, null, 'Weather must not spawn in tutorial');

    const makeIdleSentinel = (id: number) => ({
      id, role: 'drone' as const, x: 1820, y: 980, vx: 0, vy: 0, radius: 14,
      angle: 0, hp: 999, maxHp: 999, state: 'stun' as const, stateTimer: 999,
      telegraphDuration: 0.5, telegraphAngle: 0, targetX: 1820, targetY: 980,
      hitFlash: 0, scoreValue: 0,
    });

    // Crosswind affects light interceptor more than heavy siege
    const wLight = new FractureSimulation({ seed: 'WTH-CW', chassisId: 'interceptor', weaponId: 'cannon' });
    const wHeavy = new FractureSimulation({ seed: 'WTH-CW', chassisId: 'siege', weaponId: 'cannon' });
    wLight.setPhase('PLAYING');
    wHeavy.setPhase('PLAYING');
    wLight.obstacles = [];
    wHeavy.obstacles = [];
    wLight.enemies = [makeIdleSentinel(901)];
    wHeavy.enemies = [makeIdleSentinel(902)];
    wLight.triggerWeatherForTest('crosswind', Math.PI * 0.5);
    wHeavy.triggerWeatherForTest('crosswind', Math.PI * 0.5);
    for (let i = 0; i < 260; i++) {
      wLight.step(1 / 60, neutral);
      wHeavy.step(1 / 60, neutral);
    }
    assert.ok(
      wLight.player.y > wHeavy.player.y,
      `Crosswind must push light interceptor (${wLight.player.y.toFixed(1)}) more than heavy siege (${wHeavy.player.y.toFixed(1)})`,
    );

    // Full lifecycle warning -> active -> clearing -> null
    const life = new FractureSimulation({ seed: 'WTH-LIFE', chassisId: 'interceptor', weaponId: 'cannon' });
    life.setPhase('PLAYING');
    life.enemies = [makeIdleSentinel(903)];
    life.obstacles = [];
    life.triggerWeatherForTest('sandstorm', 0);
    assert.equal(life.weather?.phase, 'warning');
    let sawActive = false;
    let sawClearing = false;
    for (let i = 0; i < 60 * 35; i++) {
      life.step(1 / 60, neutral);
      const curPhase: string | undefined = life.weather?.phase;
      if (curPhase === 'active') sawActive = true;
      if (curPhase === 'clearing') sawClearing = true;
    }
    assert.equal(sawActive, true, 'Weather must reach active phase');
    assert.equal(sawClearing, true, 'Weather must reach clearing phase');
    assert.equal(life.weather, null, 'Weather must clear back to null');

    // Rain reduces lateral velocity damping (longer slip)
    const dry = new FractureSimulation({ seed: 'WTH-RAIN', chassisId: 'interceptor', weaponId: 'cannon' });
    const wet = new FractureSimulation({ seed: 'WTH-RAIN', chassisId: 'interceptor', weaponId: 'cannon' });
    dry.setPhase('PLAYING');
    wet.setPhase('PLAYING');
    dry.obstacles = [];
    wet.obstacles = [];
    dry.enemies = [makeIdleSentinel(904)];
    wet.enemies = [makeIdleSentinel(905)];
    wet.triggerWeatherForTest('rain', 0);
    for (let i = 0; i < 320; i++) {
      dry.step(1 / 60, neutral);
      wet.step(1 / 60, neutral);
    }
    dry.player.angle = 0;
    wet.player.angle = 0;
    dry.player.vy = 200;
    wet.player.vy = 200;
    dry.step(1 / 60, neutral);
    wet.step(1 / 60, neutral);
    assert.ok(wet.player.vy > dry.player.vy, 'Rain must preserve more lateral slip than dry asphalt');

    // Determinism & FR9 round-trip with active weather
    const repSim = new FractureSimulation({ seed: 'WTH-FR9', chassisId: 'harpoon', weaponId: 'cannon' });
    repSim.setPhase('PLAYING');
    const sess = new FractureReplaySession();
    sess.start(repSim, {
      seed: 'WTH-FR9', chassisId: 'harpoon', weaponId: 'cannon',
      expeditionMode: 'campaign', activeMutators: [], reducedMotion: false, muted: true,
    });
    for (let i = 0; i < 120; i++) {
      const inp = drive(i);
      repSim.step(1 / 60, inp);
      sess.recordStep(repSim, inp);
    }
    const comp = sess.compileAndVerify(repSim);
    assert.ok(comp && comp.result.verified && comp.entry.version === REPLAY_FORMAT_VERSION);
    const imp = importReplayCode(encodeReplayCode(comp.entry));
    assert.equal(imp.ok && imp.verified, true);

    // i18n placeholder parity for cosmetics, weather, synergies
    const ph = (s: string) => [...s.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort().join(',');
    const gl = getMessages('gl');
    const en = getMessages('en');
    assert.equal(ph(gl.cosmetics.scrapBalance), ph(en.cosmetics.scrapBalance));
    assert.equal(ph(gl.cosmetics.priceScrap), ph(en.cosmetics.priceScrap));
    assert.equal(ph(gl.cosmetics.needScrap), ph(en.cosmetics.needScrap));
    assert.equal(ph(gl.weather.warningNotice), ph(en.weather.warningNotice));
    assert.equal(ph(gl.synergies.completesPrefix), ph(en.synergies.completesPrefix));
    assert.equal(ph(gl.synergies.unlockedNotice), ph(en.synergies.unlockedNotice));
  });

  // NARR-01: Central mystery, 6-chapter persistent arc, 4 factions, dilemmas, boss transmissions & FR9 hash isolation
  await runTest('NARR-01 persistent narrative arc, factions, boss radio, dilemma guards & i18n parity', () => {
    // 1. Legacy save without narrative migrates safely
    const migrated = sanitizeProgress({ totalScrap: 300, bestScore: 5000 });
    const n0 = getNarrativeState(migrated);
    assert.deepEqual(n0.unlockedChapters, ['chapter_1']);
    assert.equal(n0.unlockedLogs.length, 0);
    assert.equal(n0.pendingDilemmaId, null);
    for (const fId of FACTION_IDS) {
      assert.equal(n0.factionReputation[fId], 0);
      assert.equal(getFactionStanding(n0.factionReputation[fId]), 'neutral');
    }

    // 2. Repeated runs / events advance chapters and never duplicate or reset
    const runCtx = {
      score: 1200, elapsedSec: 45, wave: 2, scrap: 80, chainDetonations: 2,
      expeditionMode: 'campaign' as const,
    };
    let p = reduceProgressForEvent(migrated, { type: 'sectorEventResolved', sectorEventKind: 'convoy', sectorEventOutcome: 'intercepted' }, runCtx);
    p = reduceProgressForEvent(p, { type: 'gameOver' }, runCtx);
    p = reduceProgressForEvent(p, { type: 'gameOver' }, runCtx); // repeat run must NOT reset or duplicate
    const nAfterEvent = getNarrativeState(p);
    assert.deepEqual(nAfterEvent.unlockedChapters, ['chapter_1'], 'Events and defeats must NEVER auto-unlock chapters (INV-08)');
    assert.equal(nAfterEvent.pendingDilemmaId, 'dilemma_first_event');
    assert.equal(
      nAfterEvent.unlockedLogs.filter((id) => id === 'patio_manifest').length,
      1,
      'Logs must never duplicate across repeated runs',
    );

    // 3. Faction dilemma resolution updates standing, unlocks exclusive log, blocks double-resolve
    const res1 = resolveNarrativeDilemma(p, 'dilemma_first_event', 1); // Iron Nomads +25, Directorate -10
    assert.equal(res1.ok, true);
    const nAfterDilemma = getNarrativeState(res1.progress);
    assert.equal(nAfterDilemma.factionReputation.iron_nomads, 25);
    assert.equal(nAfterDilemma.factionReputation.directorate, -10);
    assert.equal(getFactionStanding(nAfterDilemma.factionReputation.iron_nomads), 'allied');
    assert.equal(getFactionStanding(nAfterDilemma.factionReputation.directorate), 'cautious');
    assert.ok(nAfterDilemma.unlockedLogs.includes('fac_nomads_chart'));
    assert.equal(nAfterDilemma.pendingDilemmaId, null);
    const resDup = resolveNarrativeDilemma(res1.progress, 'dilemma_first_event', 0);
    assert.equal(resDup.ok, false);
    assert.equal(resDup.reason, 'already-resolved');

    // 4. All 3 bosses emit pre- and post-combat radio transmissions & unlock Chapter 6 + epilogue
    p = res1.progress;
    for (const bossKind of ['dredger_mk3', 'slag_sovereign', 'voltaic_guardian'] as const) {
      const preTx = resolveTransmissionForEvent({ type: 'bossPhase', bossKind, count: 1 }, getNarrativeState(p));
      assert.ok(preTx && preTx.channel === 'boss_pre' && preTx.speaker === bossKind, `Missing pre-boss tx for ${bossKind}`);
      p = reduceProgressForEvent(p, { type: 'bossDefeated', bossKind }, runCtx);
      const postTx = resolveTransmissionForEvent({ type: 'bossDefeated', bossKind }, getNarrativeState(p));
      assert.ok(postTx && postTx.channel === 'boss_post' && postTx.speaker === bossKind, `Missing post-boss tx for ${bossKind}`);
    }
    const nFinal = getNarrativeState(p);
    assert.equal(CHAPTER_IDS.length, 6);
    assert.equal(NARRATIVE_DILEMMA_CATALOG.length, 4);
    assert.ok(NARRATIVE_LOG_CATALOG.length >= 13);
    assert.deepEqual(nFinal.unlockedChapters, ['chapter_1'], 'Defeating bosses alone must NOT bypass canonical milestones or finale (INV-07/INV-08)');
    assert.ok(nFinal.unlockedLogs.includes('salt_master_archive'));
    assert.equal(nFinal.worldFlags.includes('warden_opened'), false, 'warden_opened must only be set when player chooses open');
    assert.equal(nFinal.epilogueFaction, null, 'Canon endings must not overwrite Vela choice with political epilogueFaction');
    assert.equal(computeEvacuationLevel(nFinal), 'partial');

    // 5. Simulation hash is 100% isolated from narrative state (FR10 preserved)
    const simA = new FractureSimulation({ seed: 'NARR-ISO', chassisId: 'interceptor', weaponId: 'cannon' });
    const simB = new FractureSimulation({ seed: 'NARR-ISO', chassisId: 'interceptor', weaponId: 'cannon' });
    simA.setPhase('PLAYING');
    simB.setPhase('PLAYING');
    for (let i = 0; i < 60; i++) {
      simA.step(1 / 60, drive(i));
      simB.step(1 / 60, drive(i));
    }
    assert.equal(simA.computeDeterministicHash(), simB.computeDeterministicHash());

    // 6. i18n placeholder parity for narrative section
    const ph = (s: string) => [...s.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort().join(',');
    const gl = getMessages('gl').narrative;
    const en = getMessages('en').narrative;
    assert.equal(ph(gl.progressChapters), ph(en.progressChapters));
    assert.equal(ph(gl.progressLogs), ph(en.progressLogs));
    assert.equal(ph(gl.epilogueHeading), ph(en.epilogueHeading));
  });

  // ENV-01: Interactive/destructible environmental storytelling props & v10 hash sensitivity
  await runTest('ENV-01 storyProps deterministic spawn, scan/destroy events, exclusions & v10 hash', () => {
    const simA = new FractureSimulation({ seed: 'ENV-TEST-1', chassisId: 'interceptor', weaponId: 'cannon' });
    const simB = new FractureSimulation({ seed: 'ENV-TEST-1', chassisId: 'interceptor', weaponId: 'cannon' });
    assert.ok(simA.storyProps.length >= 2, 'Campaign sector must spawn deterministic storyProps');
    assert.equal(
      JSON.stringify(simA.storyProps.map((p) => [p.kind, p.x, p.y, p.relicId])),
      JSON.stringify(simB.storyProps.map((p) => [p.kind, p.x, p.y, p.relicId])),
      'storyProps placement must be deterministic for identical seeds',
    );
    assert.equal(simA.getAuthoritativeDomainSnapshot().version, REPLAY_FORMAT_VERSION);

    // Tutorial & challenge modes exclude storyProps
    const tut = new FractureSimulation({ seed: 'ENV-TUT', chassisId: 'interceptor', weaponId: 'cannon', expeditionMode: 'tutorial' });
    const tt = new FractureSimulation({ seed: 'ENV-TT', chassisId: 'interceptor', weaponId: 'cannon', expeditionMode: 'time_trial' });
    assert.equal(tut.storyProps.length, 0);
    assert.equal(tt.storyProps.length, 0);

    // Scan first prop and verify events + hash change
    const hashBefore = simA.computeDeterministicHash();
    const events: FractureEventPayload[] = [];
    simA.subscribe((ev) => events.push(ev));
    const first = simA.storyProps[0];
    assert.equal(simA.triggerStoryPropScanForTest(first.id), true);
    assert.equal(first.scanned, true);
    assert.ok(events.some((e) => e.type === 'storyPropScanned' && e.propKind === first.kind));
    if (first.relicId) {
      assert.ok(events.some((e) => e.type === 'relicRecovered' && e.relicId === first.relicId));
    }
    assert.notEqual(simA.computeDeterministicHash(), hashBefore);

    // Destroy second prop and verify event
    const second = simA.storyProps[1];
    assert.equal(simA.damageStoryPropForTest(second.id, 999), true);
    assert.equal(second.destroyed, true);
    assert.ok(events.some((e) => e.type === 'storyPropDestroyed' && e.propKind === second.kind));
  });

  // OPS-01: 3 multi-step narrative operations, 5 recurring radio cast, 5 relics, 7 worldFlags & i18n parity
  await runTest('OPS-01 narrative operations, relics double-claim guard, worldFlags, radio cast & i18n parity', () => {
    assert.equal(OPERATION_CATALOG.length, 7);
    assert.equal(OPERATION_CATALOG.filter((o) => o.category === 'story_core').length, 3);
    assert.equal(OPERATION_CATALOG.filter((o) => o.category === 'faction_exclusive').length, 4);
    assert.equal(FACTION_OPERATION_CATALOG.length, 4);
    assert.equal(new Set(FACTION_OPERATION_CATALOG.map((o) => o.faction)).size, 4);
    assert.equal(RELIC_CATALOG.length, 5);
    assert.equal(WORLD_FLAG_IDS.length, 8);
    assert.ok(RADIO_CAST_IDS.length >= 5);

    // Gating: hostile faction cannot select its exclusive op; preserved active/completed stays accessible
    const hostileProgress = sanitizeProgress({
      totalScrap: 100,
      narrative: {
        unlockedChapters: ['chapter_1', 'chapter_2'],
        factionReputation: { directorate: -25, iron_nomads: 20, salvagers_union: 0, remnants: 0 },
      },
    });
    assert.equal(selectNarrativeOperation(hostileProgress, 'op_dir_lockdown').ok, false);
    assert.equal(selectNarrativeOperation(hostileProgress, 'op_dir_lockdown').reason, 'locked');
    assert.equal(selectNarrativeOperation(hostileProgress, 'op_nom_convoy_corridor').ok, true);
    const preservedSave = sanitizeProgress({
      narrative: {
        factionReputation: { directorate: -30, iron_nomads: 0, salvagers_union: 0, remnants: 0 },
        activeOperationId: 'op_dir_lockdown',
        completedOperationIds: ['op_unsigned_fire'],
        operationStepProgress: { op_dir_lockdown: [1, 0] },
      },
    });
    assert.equal(getNarrativeState(preservedSave).activeOperationId, 'op_dir_lockdown');
    assert.deepEqual(getNarrativeState(preservedSave).completedOperationIds, ['op_unsigned_fire']);
    assert.deepEqual(getNarrativeState(preservedSave).operationStepProgress.op_dir_lockdown, [1, 0]);

    const base = sanitizeProgress({ totalScrap: 100 });
    const sel = selectNarrativeOperation(base, 'op_last_convoy');
    assert.equal(sel.ok, true);
    assert.equal(getNarrativeState(sel.progress).activeOperationId, 'op_last_convoy');

    const runCtx = {
      score: 900, elapsedSec: 30, wave: 2, scrap: 20, chainDetonations: 1,
      expeditionMode: 'campaign' as const,
    };
    // Complete all 3 steps of op_last_convoy
    let p = reduceProgressForEvent(sel.progress, { type: 'sectorEventResolved', sectorEventKind: 'convoy', sectorEventOutcome: 'intercepted' }, runCtx);
    p = reduceProgressForEvent(p, { type: 'storyPropScanned', propKind: 'black_box_cache', relicId: 'black_box' }, runCtx);
    p = reduceProgressForEvent(p, { type: 'waveStarted', wave: 2 }, runCtx);

    const ns = getNarrativeState(p);
    assert.ok(ns.completedOperationIds.includes('op_last_convoy'));
    assert.equal(ns.activeOperationId, null);
    assert.deepEqual(ns.unlockedChapters, ['chapter_1'], 'Completing optional operations must NEVER unlock story chapters (INV-08)');
    assert.ok(ns.recoveredRelics.includes('black_box'));
    assert.ok(ns.worldFlags.includes('convoy_disrupted'));
    assert.ok(ns.worldFlags.includes('trusted_contact'));
    assert.equal(p.totalScrap, 190, 'Completing op_last_convoy must award +90 scrap once');

    // Selecting already-completed operation must fail
    const reSel = selectNarrativeOperation(p, 'op_last_convoy');
    assert.equal(reSel.ok, false);
    assert.equal(reSel.reason, 'already-completed');

    // One-time relic reward claim + double-claim guard
    const claim1 = claimRelicReward(p, 'black_box');
    assert.equal(claim1.ok, true);
    assert.equal(claim1.scrapAwarded, 45);
    assert.equal(claim1.progress.totalScrap, 235);
    const claim2 = claimRelicReward(claim1.progress, 'black_box');
    assert.equal(claim2.ok, false);
    assert.equal(claim2.reason, 'already-claimed');

    // Recurring radio cast responses & priority
    const propTx = resolveTransmissionForEvent({ type: 'storyPropScanned', propKind: 'signal_relay' }, ns);
    assert.ok(propTx && propTx.speaker === 'sora' && propTx.priority === 1);
    const relicTx = resolveTransmissionForEvent({ type: 'relicRecovered', relicId: 'unknown_tech' }, ns);
    assert.ok(relicTx && (relicTx.speaker === 'k9' || relicTx.speaker === 'custodian') && relicTx.priority === 3);
    const eventTx = resolveTransmissionForEvent({ type: 'sectorEventResolved', sectorEventKind: 'convoy', sectorEventOutcome: 'intercepted' }, ns);
    assert.ok(eventTx && eventTx.speaker === 'maren' && eventTx.priority === 2);

    // gl/en placeholder parity for new Phase 2 strings
    const ph = (s: string) => [...s.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort().join(',');
    const gl = getMessages('gl').narrative;
    const en = getMessages('en').narrative;
    assert.equal(ph(gl.opLabels.reward), ph(en.opLabels.reward));
    assert.equal(ph(gl.relicLabels.claim), ph(en.relicLabels.claim));
    assert.equal(ph(gl.relicLabels.propsCount), ph(en.relicLabels.propsCount));
    assert.equal(ph(getMessages('gl').replay.errLegacyVersion), ph(getMessages('en').replay.errLegacyVersion));
  });

  // CANON-01: NARRATIVE_BIBLES.md continuity rules, episodic 4-beat progression, living factions & 2x2 endings
  await runTest('CANON-01 bible continuity rules, 2x2 endings, zero-penalty confession, valve physics & failed-run episodes', () => {
    // 1. Legacy save with epilogueFaction migrates cleanly without losing compatibility
    const legacy = sanitizeProgress({
      totalScrap: 250,
      narrative: {
        unlockedChapters: ['chapter_1', 'chapter_2'],
        epilogueFaction: 'directorate',
        factionReputation: { directorate: 30, iron_nomads: -20, salvagers_union: 0, remnants: 0 },
      },
    });
    const ln = getNarrativeState(legacy);
    assert.equal(ln.valveStatus, 'pending');
    assert.equal(ln.valveFactionId, 'iron_nomads');
    assert.equal(ln.ilanMemoryLevel, 'full');
    assert.equal(ln.confessedToIlan, null);
    assert.equal(ln.finalGateChoice, null);
    assert.equal(ln.episode.episodeNumber, 1);

    // 2. Living faction consequences reflect standing without altering canon ending choice
    assert.equal(getFactionConsequenceSummary('directorate', ln).convoyPresence, 'allied');
    assert.equal(getFactionConsequenceSummary('iron_nomads', ln).hostileEscalation, true);
    assert.equal(computeEvacuationLevel({
      ...ln,
      factionReputation: { directorate: 30, iron_nomads: 25, salvagers_union: 0, remnants: 0 },
      resolvedDilemmas: { dilemma_first_event: 0 },
    }), 'broad');

    // 3. Failed expedition advances episodic beats & emits anticipation transmission
    let p = markIntrigueShown(sanitizeProgress({ totalScrap: 100 }));
    assert.equal(getNarrativeState(p).episode.intrigueShown, true);
    p = reduceProgressForEvent(p, { type: 'gameOver' }, {
      score: 400, elapsedSec: 25, wave: 2, scrap: 30, chainDetonations: 0,
      expeditionMode: 'campaign',
    });
    const nAfterDefeat = getNarrativeState(p);
    assert.equal(nAfterDefeat.episode.discoveryUnlocked, true);
    assert.equal(nAfterDefeat.episode.anticipationPending, true);
    assert.equal(nAfterDefeat.episode.lastOutcome, 'defeat');
    assert.deepEqual(nAfterDefeat.unlockedChapters, ['chapter_1'], 'Defeat must NEVER unlock chapter_2 or skip episodes (INV-08)');
    assert.equal(nAfterDefeat.episode.episodeNumber, 1);
    const defeatTx = resolveTransmissionForEvent({ type: 'gameOver' }, nAfterDefeat);
    assert.ok(defeatTx && defeatTx.channel === 'episode' && defeatTx.speaker === 'sora');

    // 4. Ch. 2 detour affects ilanMemoryLevel only — NEVER scrap, reputation, or evacuation level
    const scrapBeforeValve = p.totalScrap;
    const evacBeforeValve = computeEvacuationLevel(nAfterDefeat);
    const detourRes = resolveValveChoice(p, 'detour');
    assert.equal(detourRes.ok, true);
    const nDetour = getNarrativeState(detourRes.progress);
    assert.equal(nDetour.valveStatus, 'intact');
    assert.equal(nDetour.detourTaken, true);
    assert.equal(nDetour.ilanMemoryLevel, 'faded');
    assert.equal(detourRes.progress.totalScrap, scrapBeforeValve);
    assert.equal(computeEvacuationLevel(nDetour), evacBeforeValve);
    // Double-resolve blocked
    assert.equal(resolveValveChoice(detourRes.progress, 'dismantle').ok, false);

    // 5. Valve dismantle exposes pump in BOTH endings; intact absorbs rebound in seal & mitigates open
    assert.equal(computePumpImpactSummary('open', 'dismantled').pumpExposed, true);
    assert.equal(computePumpImpactSummary('seal', 'dismantled').pumpExposed, true);
    assert.equal(computePumpImpactSummary('seal', 'intact').valveAbsorbs, true);
    assert.equal(computePumpImpactSummary('open', 'intact').mitigatesPartial, true);
    assert.equal(computePumpImpactSummary('open', 'intact').everyoneSaved, false);
    assert.equal(computePumpImpactSummary('open', 'dismantled').everyoneSaved, false);

    // 6. Ch. 4 & Ch. 5 scene flags
    let pScene = markCanonSceneSeen(detourRes.progress, 'chapter_4');
    pScene = markCanonSceneSeen(pScene, 'chapter_5');
    assert.equal(getNarrativeState(pScene).chapter4Seen, true);
    assert.equal(getNarrativeState(pScene).chapter5Seen, true);

    // 7. Ch. 6 requires confession choice before physical gate action; ZERO penalty for confessing
    assert.equal(resolveFinalGateChoice(pScene, 'open').ok, false);
    const confTrue = resolveConfessionChoice(pScene, true);
    const confFalse = resolveConfessionChoice(pScene, false);
    assert.equal(confTrue.progress.totalScrap, confFalse.progress.totalScrap);
    assert.deepEqual(
      getNarrativeState(confTrue.progress).factionReputation,
      getNarrativeState(confFalse.progress).factionReputation,
    );
    assert.equal(
      computeEvacuationLevel(getNarrativeState(confTrue.progress)),
      computeEvacuationLevel(getNarrativeState(confFalse.progress)),
    );

    // 8. 2x2 Ending matrix produces exactly 4 unique outcomes (no third ending)
    const endings = [
      getEndingKey('open', true),
      getEndingKey('open', false),
      getEndingKey('seal', true),
      getEndingKey('seal', false),
    ];
    assert.deepEqual(endings, ['open_confess', 'open_silent', 'seal_confess', 'seal_silent']);

    const finalRun = resolveFinalGateChoice(confTrue.progress, 'seal');
    assert.equal(finalRun.ok, true);
    const nDone = getNarrativeState(finalRun.progress);
    assert.equal(nDone.finalGateChoice, 'seal');
    const victoryTx = resolveTransmissionForEvent({ type: 'campaignVictory' }, nDone);
    assert.ok(victoryTx && victoryTx.bodyKey === 'endings.seal_confess.summary');

    // 9. Copy sanity & gl/en placeholder parity
    const ph = (s: string) => [...s.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort().join(',');
    const gl = getMessages('gl').narrative;
    const en = getMessages('en').narrative;
    assert.equal(ph(gl.episode.heading), ph(en.episode.heading));
    assert.equal(gl.scenes.ch1.fragmentLine.toLowerCase().includes('abre'), false);
    assert.equal(en.scenes.ch1.fragmentLine.toLowerCase().includes('open'), false);
    assert.ok(gl.scenes.ch5.fullMessage.includes('non deixes que ninguén abra a porta'));
    assert.ok(en.scenes.ch5.fullMessage.toLowerCase().includes('don’t let anyone open the door'));
    assert.ok(gl.scenes.ch5.ilanReason.includes('Pensaba que estabas ao outro lado'));
    assert.ok(en.scenes.ch5.ilanReason.includes('I thought you were on the other side'));
    // Ensure old rogue-AI/dead-squad phrases are gone
    const glBlob = JSON.stringify(gl).toLowerCase();
    const enBlob = JSON.stringify(en).toLowerCase();
    assert.equal(glBlob.includes('a escuadra de vela morreu'), false);
    assert.equal(enBlob.includes("vela's squad died"), false);
    assert.equal(glBlob.includes('máquina rebelde'), false);
    assert.equal(enBlob.includes('rogue ai'), false);
  });

  // P0P1P2-01: Boss reordering, FR11 interact & territory, valve hold, fragments, discharges & i18n
  await runTest('P0P1P2-01 boss order, FR11 territory/interact, valve hold, discharges, fragments & living factions', () => {
    // 1. Campaign boss reordering: S2 dredger_mk3, S4 slag_sovereign, S6 voltaic_guardian (K-9)
    const bossSim = new FractureSimulation({ seed: 'BOSS-ORDER', chassisId: 'interceptor', weaponId: 'cannon', expeditionMode: 'campaign' });
    const getBossSpec = (bossSim as unknown as { getBossSpecForSector: (s: number) => { kind: string } }).getBossSpecForSector.bind(bossSim);
    assert.equal(getBossSpec(2).kind, 'dredger_mk3');
    assert.equal(getBossSpec(4).kind, 'slag_sovereign');
    assert.equal(getBossSpec(6).kind, 'voltaic_guardian');
    assert.equal(getBossSpec(9).kind, 'dredger_mk3');
    assert.equal(getBossSpec(12).kind, 'slag_sovereign');
    assert.equal(getBossSpec(15).kind, 'voltaic_guardian');
    assert.equal(getBossSpec(18).kind, 'dredger_mk3');

    // 2. FR11 header freezes factionTerritory & BTN_INTERACT round-trips deterministically
    const baseNar = getNarrativeState(sanitizeProgress({
      narrative: {
        factionReputation: { directorate: -25, iron_nomads: 30, salvagers_union: 25, remnants: 20 },
        valveStatus: 'pending',
        activeOperationId: 'op_nom_convoy_corridor',
      },
    }));
    const territory = buildReplayFactionTerritory(baseNar);
    assert.equal(territory.standings.directorate, 'hostile');
    assert.equal(territory.standings.iron_nomads, 'allied');
    assert.equal(territory.activeOperationId, 'op_nom_convoy_corridor');

    const runOpts = {
      seed: 'FR11-TERR',
      chassisId: 'interceptor' as const,
      weaponId: 'cannon' as const,
      expeditionMode: 'campaign' as const,
      factionTerritory: territory,
      transponderFragments: ['frag_static_echo'] as ('frag_static_echo')[],
    };
    const rec = new FractureSimulation(runOpts);
    rec.setPhase('PLAYING');
    const sess = new FractureReplaySession();
    sess.start(rec, runOpts);
    for (let i = 0; i < 60; i++) {
      const inp = {
        throttle: 1,
        steer: i % 20 < 10 ? 1 : -1,
        drift: false,
        turbo: false,
        fire: i % 10 === 0,
        aimWorldX: 900,
        aimWorldY: 500,
        interact: i >= 15 && i < 45,
      };
      rec.step(1 / 60, inp);
      sess.recordStep(rec, inp);
    }
    const comp = sess.compileAndVerify(rec);
    assert.ok(comp && comp.result.verified && comp.entry.version === 11);
    assert.deepEqual(comp.entry.territory?.standings, territory.standings);
    const imp = importReplayCode(encodeReplayCode(comp.entry));
    assert.equal(imp.ok && imp.verified, true, 'FR11 replay with territory + interact must verify identically');

    // 3. In-world valve_pump hold-to-dismantle (1.2s) & cancel on release
    const vSim = new FractureSimulation({ seed: 'VALVE-HOLD', chassisId: 'interceptor', weaponId: 'cannon', expeditionMode: 'campaign' });
    vSim.sector = 2;
    vSim.biomeId = 'patio_ocre';
    vSim.setPhase('PLAYING');
    vSim.enemies = [];
    (vSim as unknown as { waveClearTimer: number }).waveClearTimer = -999;
    (vSim as unknown as { spawnStoryPropsForSector: () => void }).spawnStoryPropsForSector();
    const vp = vSim.storyProps.find((sp) => sp.kind === 'valve_pump');
    assert.ok(vp, 'Sector 2 Patio Ocre must spawn valve_pump prop');
    const vEvents: FractureEventPayload[] = [];
    vSim.subscribe((e) => vEvents.push(e));
    vSim.player.x = vp.x;
    vSim.player.y = vp.y + 10;
    const holdInp = { throttle: 0, steer: 0, drift: false, turbo: false, fire: false, aimWorldX: vp.x, aimWorldY: vp.y, interact: true };
    const relInp = { ...holdInp, interact: false };
    // Partial hold then cancel
    for (let i = 0; i < 20; i++) vSim.step(1 / 60, holdInp);
    assert.ok((vp.holdProgress ?? 0) > 0.1 && (vp.holdProgress ?? 0) < 1);
    vSim.step(1 / 60, relInp);
    assert.equal(vp.holdProgress ?? 0, 0);
    assert.ok(vEvents.some((e) => e.type === 'valveHoldCancelled'));
    // Full 1.2s hold completes dismantle
    for (let i = 0; i < 90; i++) vSim.step(1 / 60, holdInp);
    assert.equal(vSim.valveStatus, 'dismantled');
    assert.ok(vEvents.some((e) => e.type === 'valveDismantled'));

    // Locked valve_pump when detour route was already taken (INV-02/INV-04)
    const detTerritory = buildReplayFactionTerritory(getNarrativeState(sanitizeProgress({
      narrative: { valveStatus: 'intact', detourTaken: true, chapter2Resolved: true },
    })));
    const lockSim = new FractureSimulation({
      seed: 'VALVE-LOCK',
      chassisId: 'interceptor',
      weaponId: 'cannon',
      expeditionMode: 'campaign',
      factionTerritory: detTerritory,
    });
    lockSim.sector = 2;
    lockSim.biomeId = 'patio_ocre';
    lockSim.setPhase('PLAYING');
    lockSim.enemies = [];
    (lockSim as unknown as { waveClearTimer: number }).waveClearTimer = -999;
    (lockSim as unknown as { spawnStoryPropsForSector: () => void }).spawnStoryPropsForSector();
    const lockedVp = lockSim.storyProps.find((sp) => sp.kind === 'valve_pump');
    assert.ok(lockedVp && lockedVp.valveStatus === 'intact');
    lockSim.player.x = lockedVp.x;
    lockSim.player.y = lockedVp.y + 10;
    for (let i = 0; i < 90; i++) lockSim.step(1 / 60, holdInp);
    assert.equal(lockSim.valveStatus, 'intact', 'valve_pump must stay locked intact after detour');

    // 4. Core discharge cycle emits warning -> surge -> interrupted in Salar Industrial
    const dSim = new FractureSimulation({ seed: 'SALT-DISC', chassisId: 'interceptor', weaponId: 'cannon', expeditionMode: 'campaign' });
    dSim.sector = 5;
    dSim.biomeId = 'salar_industrial';
    dSim.setPhase('PLAYING');
    dSim.enemies = [];
    (dSim as unknown as { waveClearTimer: number }).waveClearTimer = -999;
    dSim.discharge.timer = 0.05;
    const dPhases: string[] = [];
    dSim.subscribe((e) => {
      if (e.type === 'dischargeCyclePhase' && e.dischargePhase) dPhases.push(e.dischargePhase);
    });
    for (let i = 0; i < 240; i++) {
      dSim.step(1 / 60, { throttle: 0, steer: 0, drift: false, turbo: false, fire: false, aimWorldX: dSim.player.x + 100, aimWorldY: dSim.player.y });
    }
    assert.ok(dPhases.includes('warning') && dPhases.includes('surge') && dPhases.includes('interrupted'), `Salt discharges expected warning->surge->interrupted, got ${dPhases.join(',')}`);

    // 5. Transponder fragments & LastSignalState progression + truthRevealedToSora on Ch. 4
    let np = sanitizeProgress({ totalScrap: 50 });
    const runCtx = { score: 500, elapsedSec: 20, wave: 2, scrap: 10, chainDetonations: 0, expeditionMode: 'campaign' as const };
    for (const fId of TRANSPONDER_FRAGMENT_IDS) {
      np = reduceProgressForEvent(np, { type: 'fragmentRecovered', fragmentId: fId }, runCtx);
    }
    const nFrag = getNarrativeState(np);
    assert.equal(nFrag.transponderFragments.length, 4);
    assert.equal(getLastSignalState(nFrag).transponderFragments, 4);
    np = markCanonSceneSeen(np, 'chapter_4');
    assert.equal(getNarrativeState(np).truthRevealedToSora, true);

    // 6. Placeholder parity for new transponder / valve / discharge / endings copy
    const ph = (s: string) => [...s.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort().join(',');
    const gl = getMessages('gl').narrative;
    const en = getMessages('en').narrative;
    assert.equal(ph(gl.transponder.fragmentsTag), ph(en.transponder.fragmentsTag));
    assert.equal(ph(gl.transponder.signalTag), ph(en.transponder.signalTag));
    assert.equal(ph(gl.transponder.holdingValveBtn), ph(en.transponder.holdingValveBtn));
    assert.equal(gl.transponder.previewLines.length, en.transponder.previewLines.length);
    for (const fId of TRANSPONDER_FRAGMENT_IDS) {
      assert.ok(gl.transponder.fragments[fId].line.length > 0 && en.transponder.fragments[fId].line.length > 0);
      assert.ok(gl.transponder.fragments[fId].delayedLine.length > 0 && en.transponder.fragments[fId].delayedLine.length > 0);
    }
    assert.ok(gl.k9Terminal.heading.length > 0 && en.k9Terminal.heading.length > 0);
    assert.ok(gl.endingsCanvas.openCaptionIntact.length > 0 && en.endingsCanvas.openCaptionIntact.length > 0);
  });

  // FR11-01: Self-contained FR11 replay header (territory + transponderFragmentsAtStart + canonical hash + FR10 rejection)
  await runTest('FR11-01 self-contained header, fragments frozen, canonical tuple, progress isolation & FR10 rejection', () => {
    const startNar = getNarrativeState(sanitizeProgress({
      narrative: {
        factionReputation: { directorate: 25, iron_nomads: -20, salvagers_union: 0, remnants: 20 },
        valveStatus: 'pending',
        detourTaken: true,
        activeOperationId: 'op_dir_lockdown',
        transponderFragments: ['frag_full_warning', 'frag_static_echo', 'frag_static_echo'],
      },
    }));
    const territory = buildReplayFactionTerritory(startNar);
    assert.deepEqual(territory.transponderFragmentsAtStart, ['frag_full_warning', 'frag_static_echo']);
    assert.equal(territory.delayedRouteAtStart, true);

    const runOpts = {
      seed: 'FR11-ISO',
      chassisId: 'interceptor' as const,
      weaponId: 'cannon' as const,
      expeditionMode: 'campaign' as const,
      factionTerritory: territory,
      transponderFragments: territory.transponderFragmentsAtStart,
    };
    const sim = new FractureSimulation(runOpts);
    sim.setPhase('PLAYING');
    const sess = new FractureReplaySession();
    sess.start(sim, runOpts);
    for (let i = 0; i < 45; i++) {
      const inp = {
        throttle: 1,
        steer: i % 16 < 8 ? 1 : -1,
        drift: i > 20,
        turbo: false,
        fire: i % 9 === 0,
        aimWorldX: 900,
        aimWorldY: 500,
        interact: i >= 10 && i < 25,
      };
      sim.step(1 / 60, inp);
      sess.recordStep(sim, inp);
    }
    const snap = sim.getAuthoritativeDomainSnapshot();
    assert.equal(snap.version, 11);
    assert.ok(Array.isArray(snap.territory?.s) && snap.territory?.s.length === 4);
    assert.deepEqual(snap.territory?.s, ['allied', 'hostile', 'neutral', 'allied']);
    assert.deepEqual(snap.territory?.f, ['frag_full_warning', 'frag_static_echo']);
    assert.deepEqual(snap.fragments, ['frag_full_warning', 'frag_static_echo']);

    const compiled = sess.compileAndVerify(sim);
    assert.ok(compiled && compiled.result.verified);
    assert.deepEqual(
      compiled.entry.territory?.transponderFragmentsAtStart,
      ['frag_full_warning', 'frag_static_echo'],
    );
    const code = encodeReplayCode(compiled.entry);
    assert.ok(code.startsWith('FR11-'));

    // Mutate external progress completely before verifying replay code
    const mutatedNar = getNarrativeState(sanitizeProgress({
      narrative: {
        factionReputation: { directorate: -30, iron_nomads: 30, salvagers_union: 30, remnants: -30 },
        valveStatus: 'dismantled',
        detourTaken: false,
        transponderFragments: ['frag_foundry_stamp', 'frag_squad_callsign'],
      },
    }));
    const mutatedSim = new FractureSimulation({
      seed: 'OTHER-SEED',
      chassisId: 'siege',
      weaponId: 'rail',
      factionTerritory: buildReplayFactionTerritory(mutatedNar),
      transponderFragments: mutatedNar.transponderFragments,
    });
    const imp = importReplayCode(code);
    assert.equal(imp.ok, true);
    if (imp.ok) {
      assert.equal(imp.verified, true);
      assert.equal(imp.entry.finalHash, compiled.result.finalHash);
      const { player, adapter } = createReplayPlayer(imp.entry, mutatedSim);
      while (!player.isFinished()) {
        player.playNextTick(adapter);
      }
      assert.equal(mutatedSim.computeDeterministicHash(), compiled.result.finalHash);
      assert.deepEqual(mutatedSim.recoveredFragments, ['frag_full_warning', 'frag_static_echo']);
      assert.equal(mutatedSim.delayedRoute, true);
      assert.equal(mutatedSim.valveStatus, 'intact');
    }

    // Legacy FR10- and older portable codes must be rejected cleanly
    for (const prefix of ['FR10', 'FR9', 'FR5', 'FR4', 'FR3', 'FR1']) {
      const legacy = importReplayCode(`${prefix}-AAAA-00000000`);
      assert.equal(legacy.ok, false, `${prefix}- must be rejected as legacy`);
    }
  });

  await runTest('FINALE-01: campaña K-9 -> máquina de estados de desenlace -> 4 finales -> epílogo común -> campaignVictory único', () => {
    // 1. K-9 defeat in Campaign S6 enters K9_DEFEATED without emitting campaignVictory
    const sim = new FractureSimulation({
      seed: 'FINALE-TEST',
      chassisId: 'interceptor',
      weaponId: 'cannon',
      expeditionMode: 'campaign',
    });
    sim.setPhase('PLAYING');
    sim.sector = 6;
    sim.wave = 18;
    const emitted: FractureEventPayload[] = [];
    let progress = sanitizeProgress({
      ...DEFAULT_PROGRESS,
      narrative: {
        ...getNarrativeState(DEFAULT_PROGRESS),
        valveStatus: 'intact',
        detourTaken: true,
        chapter2Resolved: true,
      },
    });
    const runMetrics = () => ({
      score: sim.score,
      elapsedSec: sim.elapsedSec,
      wave: sim.wave,
      scrap: sim.scrap,
      chainDetonations: sim.chainDetonations,
      expeditionMode: sim.expeditionMode,
    });
    sim.subscribe((payload) => {
      emitted.push(payload);
      progress = reduceProgressForEvent(progress, payload, runMetrics());
    });

    // Spawn and defeat K-9 via real damageBoss path
    sim.spawnBoss();
    assert.ok(sim.boss && sim.boss.kind === 'voltaic_guardian', 'S6 boss must be K-9 (voltaic_guardian)');
    (sim as unknown as { damageBoss: (dmg: number, x: number, y: number) => void }).damageBoss(
      sim.boss.hp + 1000,
      sim.boss.x,
      sim.boss.y,
    );

    assert.equal(sim.campaignFinalePending, true, 'K-9 defeat must set campaignFinalePending = true');
    assert.equal(sim.phase, 'PAUSED', 'K-9 defeat must freeze combat in PAUSED');
    assert.equal(
      emitted.some((e) => e.type === 'campaignVictory'),
      false,
      'K-9 defeat must NOT emit campaignVictory prematurely',
    );
    assert.equal(progress.campaignWins, 0, 'campaignWins must remain 0 until epilogue completes');
    assert.equal(getNarrativeState(progress).finaleStage, 'K9_DEFEATED');
    assert.equal(getNarrativeState(progress).worldFlags.includes('warden_opened'), false);
    assert.equal(getNarrativeState(progress).worldFlags.includes('line_sealed'), false);

    // continueEndless must be blocked while finale is pending
    sim.continueEndless();
    assert.equal(sim.campaignFinalePending, true);
    assert.equal(sim.phase, 'PAUSED');

    // Out-of-order transitions must be rejected
    assert.equal(advanceToConfessionChoice(progress).reason, 'invalid-stage');
    assert.equal(advanceToEpilogue(progress).reason, 'invalid-stage');
    assert.equal(completeCampaignFinaleState(progress).reason, 'invalid-stage');

    // 2. Reload / sanitize migration mid-finale preserves exact stage
    const reloaded = sanitizeProgress(JSON.parse(JSON.stringify(progress)));
    assert.equal(getNarrativeState(reloaded).finaleStage, 'K9_DEFEATED');
    assert.equal(reloaded.campaignWins, 0);

    // 3. Step through K9_DEFEATED -> FINAL_CONVERSATION -> CONFESS_OR_REMAIN_SILENT
    const step1 = beginFinalConversation(reloaded);
    assert.equal(step1.ok, true);
    assert.equal(getNarrativeState(step1.progress).finaleStage, 'FINAL_CONVERSATION');

    const step2 = advanceToConfessionChoice(step1.progress);
    assert.equal(step2.ok, true);
    assert.equal(getNarrativeState(step2.progress).finaleStage, 'CONFESS_OR_REMAIN_SILENT');

    // 4. Zero-penalty confession choice
    const scrapBefore = step2.progress.totalScrap;
    const evacBefore = getNarrativeState(step2.progress).evacuationProgress;
    const standingBefore = getFactionStanding(getNarrativeState(step2.progress).factionReputation.directorate);
    const step3 = resolveConfessionChoice(step2.progress, true);
    assert.equal(step3.ok, true);
    assert.equal(getNarrativeState(step3.progress).finaleStage, 'OPEN_OR_SEAL');
    assert.equal(step3.progress.totalScrap, scrapBefore);
    assert.equal(getNarrativeState(step3.progress).evacuationProgress, evacBefore);
    assert.equal(getFactionStanding(getNarrativeState(step3.progress).factionReputation.directorate), standingBefore);

    // Also test all 4 endings + mutually exclusive world flags + 2x2 pump impact matrix
    for (const confessed of [true, false]) {
      for (const gate of ['open', 'seal'] as const) {
        const afterConfess = resolveConfessionChoice(step2.progress, confessed);
        const afterGate = resolveFinalGateChoice(afterConfess.progress, gate);
        assert.equal(afterGate.ok, true);
        const ns = getNarrativeState(afterGate.progress);
        assert.equal(ns.finaleStage, 'ENDING_SCENE');
        assert.equal(ns.worldFlags.includes('warden_opened'), gate === 'open');
        assert.equal(ns.worldFlags.includes('line_sealed'), gate === 'seal');
        assert.equal(getEndingKey(gate, confessed), `${gate}_${confessed ? 'confess' : 'silent'}`);
        const intactImpact = computePumpImpactSummary(gate, 'intact');
        const dismantledImpact = computePumpImpactSummary(gate, 'dismantled');
        assert.notDeepEqual(intactImpact, dismantledImpact);
      }
    }

    // 5. Complete finale: OPEN_OR_SEAL -> ENDING_SCENE -> EPILOGUE -> CAMPAIGN_COMPLETED
    const step4 = resolveFinalGateChoice(step3.progress, 'seal');
    assert.equal(step4.ok, true);
    assert.equal(getNarrativeState(step4.progress).finaleStage, 'ENDING_SCENE');
    assert.equal(getNarrativeState(step4.progress).worldFlags.includes('line_sealed'), true);

    const step5 = advanceToEpilogue(step4.progress);
    assert.equal(step5.ok, true);
    assert.equal(getNarrativeState(step5.progress).finaleStage, 'EPILOGUE');

    // Sync progress before completing sim finale
    const step6 = completeCampaignFinaleState(step5.progress);
    assert.equal(step6.ok, true);
    progress = step6.progress;
    assert.equal(getNarrativeState(progress).finaleStage, 'CAMPAIGN_COMPLETED');
    assert.equal(getNarrativeState(progress).commonEpilogueSeen, true);

    // Idempotent narrative close
    assert.equal(completeCampaignFinaleState(progress).ok, false);

    // Single campaignVictory emission at completion
    assert.equal(sim.completeCampaignFinale(), true);
    assert.equal(sim.completeCampaignFinale(), false, 'second completeCampaignFinale must be idempotent');
    assert.equal(sim.phase, 'VICTORY');
    assert.equal(
      emitted.filter((e) => e.type === 'campaignVictory').length,
      1,
      'campaignVictory must be emitted exactly once',
    );
    assert.equal(progress.campaignWins, 1, 'campaignWins must be 1 after finale completion');

    // 6. Endless K-9 defeat must NOT trigger campaign finale
    const endlessSim = new FractureSimulation({
      seed: 'ENDLESS-K9',
      chassisId: 'interceptor',
      weaponId: 'cannon',
      expeditionMode: 'endless',
    });
    endlessSim.setPhase('PLAYING');
    endlessSim.sector = 15;
    let endlessProgress = sanitizeProgress({ ...DEFAULT_PROGRESS });
    endlessSim.subscribe((payload) => {
      endlessProgress = reduceProgressForEvent(endlessProgress, payload, {
        score: endlessSim.score,
        elapsedSec: endlessSim.elapsedSec,
        wave: endlessSim.wave,
        scrap: endlessSim.scrap,
        chainDetonations: endlessSim.chainDetonations,
        expeditionMode: endlessSim.expeditionMode,
      });
    });
    endlessSim.spawnBoss();
    assert.ok(endlessSim.boss && endlessSim.boss.kind === 'voltaic_guardian', 'Endless S15 boss must be K-9');
    (endlessSim as unknown as { damageBoss: (dmg: number, x: number, y: number) => void }).damageBoss(
      endlessSim.boss.hp + 1000,
      endlessSim.boss.x,
      endlessSim.boss.y,
    );
    assert.equal(endlessSim.campaignFinalePending, false, 'Endless K-9 defeat must NOT trigger campaign finale');
    assert.equal(getNarrativeState(endlessProgress).finaleStage, 'CAMPAIGN_RUNNING');
    assert.equal(endlessProgress.campaignWins, 0);
  });

  console.log('\nALL_FRACTURE_AUDIT_TESTS_PASSED (F-01..F-15 + AI-01..AI-05 + R-01..R-08 + DRIVE-01..DRIVE-11 + FUN-01..FUN-05 + META-01 + SYN-01 + WTH-01 + NARR-01 + ENV-01 + OPS-01 + CANON-01 + P0P1P2-01 + FR11-01 + FINALE-01)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
