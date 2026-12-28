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
  type AsyncKeyValueStorage,
  type FractureEventPayload,
  type FractureInput,
  type SyncKeyValueStorage,
} from '../src/fracture/headless';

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

  // F-09, F-10, F-13, F-14: Replay v4 round-trip, strict invariants, legacy rejection, truthful save outcomes
  await runTest('F-09/F-10/F-13/F-14 replay v4 invariants, round-trip & truthful save', () => {
    const recSim = new FractureSimulation({
      seed: 'F10-V4',
      chassisId: 'interceptor',
      weaponId: 'scatter',
      reducedMotion: false,
      muted: false,
    });
    const session = new FractureReplaySession();
    recSim.setPhase('PLAYING');
    session.start(recSim, {
      seed: 'F10-V4',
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
    assert.equal(compiled.entry.version, 4);
    assert.equal(compiled.entry.totalTicks, compiled.entry.inputs.length);

    const code = encodeReplayCode(compiled.entry);
    assert.ok(code.startsWith('FR4-'));
    const imp = importReplayCode(code);
    assert.equal(imp.ok, true);
    if (imp.ok) {
      assert.equal(imp.verified, true);
      assert.equal(imp.divergenceTick, -1);
      assert.equal(imp.entry.totalTicks, imp.entry.inputs.length);
    }

    // Legacy rejection & accidental corruption check (F-14)
    assert.equal(importReplayCode('FR3-abc-00000000').ok, false);
    assert.equal(importReplayCode('FR1-abc-00000000').ok, false);
    const tamperedChecksum = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0');
    assert.equal(importReplayCode(tamperedChecksum).ok, false);

    // F-13: Mismatched totalTicks !== inputs.length MUST be rejected even with valid checksum
    const rawBody = code.split('-')[1];
    const validObj = JSON.parse(fromBase64Url(rawBody)) as { totalTicks: number; inputs: Array<{ t: number; b: number }> };
    const mismatchBody = toBase64Url(JSON.stringify({ ...validObj, totalTicks: validObj.inputs.length + 5 }));
    assert.equal(importReplayCode(`FR4-${mismatchBody}-${fnv1aHex(mismatchBody)}`).ok, false);

    // F-13: Non-increasing input frame ticks MUST be rejected even with valid checksum
    const nonMonoInputs = validObj.inputs.map((inp, idx) => (idx === 5 ? { ...inp, t: validObj.inputs[4].t } : inp));
    const nonMonoBody = toBase64Url(JSON.stringify({ ...validObj, inputs: nonMonoInputs }));
    assert.equal(importReplayCode(`FR4-${nonMonoBody}-${fnv1aHex(nonMonoBody)}`).ok, false);

    // F-09 / F-13: Local storage drops corrupt v4 (including totalTicks mismatch) and keeps valid v4 + legacy v3
    const mixStore = makeMemStorage({
      [REPLAY_STORAGE_KEY]: JSON.stringify([
        compiled.entry,
        { ...compiled.entry, id: 'mismatch-v4', totalTicks: compiled.entry.inputs.length + 1 },
        { id: 'leg-3', version: 3, seed: 'OLD-3', inputs: [], ghost: [] },
        { id: 'bad-4', version: 4, seed: 'BAD', inputs: 'not-an-array' },
      ]),
    });
    const loadedMix = loadSavedReplays(mixStore);
    assert.equal(loadedMix.length, 2);
    assert.equal(loadedMix[0].id, compiled.entry.id);
    assert.equal(loadedMix[1].id, 'leg-3');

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

  console.log('\nALL_FRACTURE_AUDIT_TESTS_PASSED (F-01..F-15)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
