/**
 * Lightweight Hermes stub for the optional peer dependency `msgpackr`
 * imported by @arcadekernel/core/dist/index.js (MultiplayerSystems.ts).
 *
 * FRACTURE mobile runs single-player offline simulation and FR5 replays
 * (pure Base64URL via encoding.ts), so msgpackr networking is never invoked.
 */
export class Packr {
  constructor(_options?: Record<string, unknown>) {}

  pack(_value: unknown): Uint8Array {
    throw new Error('msgpackr is disabled in the offline mobile build.');
  }

  unpack(_data: Uint8Array): unknown {
    throw new Error('msgpackr is disabled in the offline mobile build.');
  }
}

export class Unpackr {
  constructor(_options?: Record<string, unknown>) {}

  unpack(_data: Uint8Array): unknown {
    throw new Error('msgpackr is disabled in the offline mobile build.');
  }
}

export function pack(value: unknown): Uint8Array {
  return new Packr().pack(value);
}

export function unpack(data: Uint8Array): unknown {
  return new Unpackr().unpack(data);
}
