import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import {
  FRACTURE_SOUND_IDS,
  mapEventToSoundCue,
  type FractureAudioSink,
  type FractureEventPayload,
  type FractureSoundId,
  type RecipeSummary,
} from '../fractureCore';

const SFX_SOURCES: Record<FractureSoundId, number> = {
  cannon: require('../../assets/sfx/cannon.wav'),
  rail: require('../../assets/sfx/rail.wav'),
  mortar: require('../../assets/sfx/mortar.wav'),
  explosion: require('../../assets/sfx/explosion.wav'),
  telegraph: require('../../assets/sfx/telegraph.wav'),
  hit: require('../../assets/sfx/hit.wav'),
  pickup: require('../../assets/sfx/pickup.wav'),
  turbo: require('../../assets/sfx/turbo.wav'),
  scatter: require('../../assets/sfx/scatter.wav'),
  tesla: require('../../assets/sfx/tesla.wav'),
  mine: require('../../assets/sfx/mine.wav'),
  deflect: require('../../assets/sfx/deflect.wav'),
  victory: require('../../assets/sfx/victory.wav'),
};

const MIN_INTERVAL_MS: Partial<Record<FractureSoundId, number>> = {
  cannon: 70,
  explosion: 55,
  deflect: 60,
  hit: 90,
  pickup: 45,
};

/**
 * Implementación nativa de FractureAudioSink sobre expo-audio (SDK 58).
 * Reproduce los 13 .wav pre-renderizados desde FRACTURE_RECIPES sin cargar
 * @arcadekernel/arcade-sound-kit ni `wavefile` en el motor Hermes.
 */
export class FractureNativeAudioEngine implements FractureAudioSink {
  public readonly recipeSummaries: RecipeSummary[];
  private readonly players = new Map<FractureSoundId, AudioPlayer[]>();
  private readonly cursor = new Map<FractureSoundId, number>();
  private readonly lastPlayedMs = new Map<FractureSoundId, number>();
  private muted: boolean;
  private unlocked = false;
  private disposed = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
    this.recipeSummaries = FRACTURE_SOUND_IDS.map((id) => ({
      id,
      name: `fracture_${id}`,
      category: id === 'victory' || id === 'pickup' ? 'progression' : 'combat',
      hash: 'wav',
      valid: true,
    }));
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      for (const pool of this.players.values()) {
        for (const p of pool) {
          try {
            p.pause();
          } catch {
            // Ignore audio disposal races
          }
        }
      }
    }
  }

  public async unlock(): Promise<void> {
    if (this.unlocked || this.disposed) return;
    this.unlocked = true;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
        shouldPlayInBackground: false,
      });
    } catch {
      // Non-fatal on simulators or restricted devices
    }

    // Preload small voice pools (2 voices for high-frequency SFX, 1 for others)
    for (const id of FRACTURE_SOUND_IDS) {
      const voices = id === 'cannon' || id === 'explosion' || id === 'deflect' ? 2 : 1;
      const pool: AudioPlayer[] = [];
      for (let i = 0; i < voices; i++) {
        try {
          const player = createAudioPlayer(SFX_SOURCES[id], { updateInterval: 1000 });
          player.shouldCorrectPitch = false;
          pool.push(player);
        } catch {
          // Skip failing voice creation safely
        }
      }
      if (pool.length > 0) {
        this.players.set(id, pool);
        this.cursor.set(id, 0);
      }
    }
  }

  public updateEngine(
    _speedRatio: number,
    _isDrifting: boolean,
    _isTurbo: boolean,
    _playing: boolean,
  ): void {
    // Continuous synthesized engine bed is reserved for a later native DSP pass.
  }

  public handleEvent(event: FractureEventPayload): void {
    if (this.muted || this.disposed || !this.unlocked) return;
    const cue = mapEventToSoundCue(event);
    if (!cue) return;

    const now = Date.now();
    const minGap = MIN_INTERVAL_MS[cue.recipeId] ?? 35;
    const prev = this.lastPlayedMs.get(cue.recipeId) ?? 0;
    if (now - prev < minGap) return;
    this.lastPlayedMs.set(cue.recipeId, now);

    const pool = this.players.get(cue.recipeId);
    if (!pool || pool.length === 0) return;

    const idx = (this.cursor.get(cue.recipeId) ?? 0) % pool.length;
    this.cursor.set(cue.recipeId, idx + 1);
    const player = pool[idx];

    try {
      player.volume = Math.max(0, Math.min(1, cue.gain));
      if (typeof player.setPlaybackRate === 'function') {
        player.setPlaybackRate(Math.max(0.5, Math.min(2, cue.rate)));
      }
      void player
        .seekTo(0)
        .then(() => {
          if (!this.muted && !this.disposed) {
            player.play();
          }
        })
        .catch(() => {
          if (!this.muted && !this.disposed) {
            player.play();
          }
        });
    } catch {
      // Never allow audio failures to interrupt gameplay simulation
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const pool of this.players.values()) {
      for (const player of pool) {
        try {
          player.pause();
          player.remove();
        } catch {
          // Ignore teardown errors
        }
      }
    }
    this.players.clear();
  }
}
