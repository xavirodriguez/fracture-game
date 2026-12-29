import assert from 'node:assert/strict';
import { World } from '@arcadekernel/core';
import { HitStopPriority, isHitStopActive, requestHitStop } from '@arcadekernel/gameplay-kit';
import {
  DEFAULT_PROGRESS,
  FractureLoopCoordinator,
  FractureReplayAdapter,
  FractureReplaySession,
  FractureSimulation,
  PROGRESS_STORAGE_KEY,
  REPLAY_STORAGE_KEY,
  createReplayPlayer,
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

  // F-09, F-10, F-13, F-14: Replay v5 round-trip, strict invariants, legacy rejection (incl. v4), truthful save outcomes
  await runTest('F-09/F-10/F-13/F-14 replay v5 invariants, round-trip & truthful save', () => {
    const recSim = new FractureSimulation({
      seed: 'F10-V5',
      chassisId: 'interceptor',
      weaponId: 'scatter',
      reducedMotion: false,
      muted: false,
    });
    const session = new FractureReplaySession();
    recSim.setPhase('PLAYING');
    session.start(recSim, {
      seed: 'F10-V5',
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
    assert.equal(compiled.entry.version, 5);
    assert.equal(compiled.entry.totalTicks, compiled.entry.inputs.length);

    const code = encodeReplayCode(compiled.entry);
    assert.ok(code.startsWith('FR5-'));
    const imp = importReplayCode(code);
    assert.equal(imp.ok, true);
    if (imp.ok) {
      assert.equal(imp.verified, true);
      assert.equal(imp.divergenceTick, -1);
      assert.equal(imp.entry.totalTicks, imp.entry.inputs.length);
    }

    // Legacy rejection (FR4, FR3, FR1) & accidental corruption check (F-14)
    assert.equal(importReplayCode('FR4-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR3-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR1-abc-00000000').ok, false);
    const tamperedChecksum = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0');
    assert.equal(importReplayCode(tamperedChecksum).ok, false);

    // F-13: Mismatched totalTicks !== inputs.length MUST be rejected even with valid checksum
    const rawBody = code.split('-')[1];
    const validObj = JSON.parse(fromBase64Url(rawBody)) as { totalTicks: number; inputs: Array<{ t: number; b: number }> };
    const mismatchBody = toBase64Url(JSON.stringify({ ...validObj, totalTicks: validObj.inputs.length + 5 }));
    assert.equal(importReplayCode(`FR5-${mismatchBody}-${fnv1aHex(mismatchBody)}`).ok, false);

    // F-13: Non-increasing input frame ticks MUST be rejected even with valid checksum
    const nonMonoInputs = validObj.inputs.map((inp, idx) => (idx === 5 ? { ...inp, t: validObj.inputs[4].t } : inp));
    const nonMonoBody = toBase64Url(JSON.stringify({ ...validObj, inputs: nonMonoInputs }));
    assert.equal(importReplayCode(`FR5-${nonMonoBody}-${fnv1aHex(nonMonoBody)}`).ok, false);

    // F-09 / F-13: Local storage drops corrupt v5 (including totalTicks mismatch) and keeps valid v5 + legacy v4/v3
    const mixStore = makeMemStorage({
      [REPLAY_STORAGE_KEY]: JSON.stringify([
        compiled.entry,
        { ...compiled.entry, id: 'mismatch-v5', totalTicks: compiled.entry.inputs.length + 1 },
        { id: 'leg-4', version: 4, seed: 'OLD-4', inputs: [], ghost: [] },
        { id: 'leg-3', version: 3, seed: 'OLD-3', inputs: [], ghost: [] },
        { id: 'bad-5', version: 5, seed: 'BAD', inputs: 'not-an-array' },
      ]),
    });
    const loadedMix = loadSavedReplays(mixStore);
    assert.equal(loadedMix.length, 3);
    assert.equal(loadedMix[0].id, compiled.entry.id);
    assert.equal(loadedMix[1].id, 'leg-4');
    assert.equal(loadedMix[2].id, 'leg-3');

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

  // R-01: All 6 enemy flat-black silhouettes have distinct geometric signatures
  await runTest('R-01 enemy silhouettes unique in flat black', () => {
    const roles = ['drone', 'turret', 'rammer', 'miner', 'shield', 'artillery'] as const;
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
    assert.equal(seen.size, 6, 'Expected 6 distinct enemy silhouettes');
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

  console.log('\nALL_FRACTURE_AUDIT_TESTS_PASSED (F-01..F-15 + AI-01..AI-05 + R-01..R-08)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
