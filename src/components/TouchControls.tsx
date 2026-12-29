import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  DEFAULT_AIM_FIRE_THRESHOLD,
  clampStickVector,
} from '../fracture/inputFusion';
import { useI18n } from '../i18n/I18nContext';

interface TouchControlsProps {
  onMoveStick: (steer: number, throttle: number, active: boolean) => void;
  onAimStick: (aimDx: number, aimDy: number, firing: boolean, active: boolean) => void;
  onDriftChange: (active: boolean) => void;
  onTurboChange: (active: boolean) => void;
}

const STICK_RADIUS = 46;

export function TouchControls({
  onMoveStick,
  onAimStick,
  onDriftChange,
  onTurboChange,
}: TouchControlsProps) {
  const { messages } = useI18n();
  const movePointerRef = useRef<number | null>(null);
  const aimPointerRef = useRef<number | null>(null);
  const driftPointerRef = useRef<number | null>(null);
  const turboPointerRef = useRef<number | null>(null);
  const moveCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const aimCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [moveKnob, setMoveKnob] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const [aimKnob, setAimKnob] = useState<{ x: number; y: number; active: boolean; firing: boolean }>({
    x: 0,
    y: 0,
    active: false,
    firing: false,
  });
  const [driftHeld, setDriftHeld] = useState(false);
  const [turboHeld, setTurboHeld] = useState(false);

  const handleMoveDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (movePointerRef.current !== null) return;
      e.preventDefault();
      e.stopPropagation();
      movePointerRef.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      const rect = e.currentTarget.getBoundingClientRect();
      moveCenterRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      const v = clampStickVector(e.clientX - moveCenterRef.current.x, e.clientY - moveCenterRef.current.y, STICK_RADIUS);
      setMoveKnob({ x: v.dx, y: v.dy, active: true });
      onMoveStick(v.nx, -v.ny, true);
    },
    [onMoveStick],
  );

  const handleMoveMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (movePointerRef.current !== e.pointerId) return;
      e.preventDefault();
      const v = clampStickVector(e.clientX - moveCenterRef.current.x, e.clientY - moveCenterRef.current.y, STICK_RADIUS);
      setMoveKnob({ x: v.dx, y: v.dy, active: true });
      onMoveStick(v.nx, -v.ny, true);
    },
    [onMoveStick],
  );

  const handleMoveUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (movePointerRef.current !== e.pointerId) return;
      e.preventDefault();
      movePointerRef.current = null;
      setMoveKnob({ x: 0, y: 0, active: false });
      onMoveStick(0, 0, false);
    },
    [onMoveStick],
  );

  const handleAimDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (aimPointerRef.current !== null) return;
      e.preventDefault();
      e.stopPropagation();
      aimPointerRef.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      const rect = e.currentTarget.getBoundingClientRect();
      aimCenterRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      const v = clampStickVector(e.clientX - aimCenterRef.current.x, e.clientY - aimCenterRef.current.y, STICK_RADIUS);
      const firing = v.magnitude > DEFAULT_AIM_FIRE_THRESHOLD;
      setAimKnob({ x: v.dx, y: v.dy, active: true, firing });
      onAimStick(v.nx, v.ny, firing, true);
    },
    [onAimStick],
  );

  const handleAimMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (aimPointerRef.current !== e.pointerId) return;
      e.preventDefault();
      const v = clampStickVector(e.clientX - aimCenterRef.current.x, e.clientY - aimCenterRef.current.y, STICK_RADIUS);
      const firing = v.magnitude > DEFAULT_AIM_FIRE_THRESHOLD;
      setAimKnob({ x: v.dx, y: v.dy, active: true, firing });
      onAimStick(v.nx, v.ny, firing, true);
    },
    [onAimStick],
  );

  const handleAimUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (aimPointerRef.current !== e.pointerId) return;
      e.preventDefault();
      aimPointerRef.current = null;
      setAimKnob({ x: 0, y: 0, active: false, firing: false });
      onAimStick(0, 0, false, false);
    },
    [onAimStick],
  );

  const handleDriftDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (driftPointerRef.current !== null) return;
      e.preventDefault();
      e.stopPropagation();
      driftPointerRef.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      setDriftHeld(true);
      onDriftChange(true);
    },
    [onDriftChange],
  );

  const handleDriftUp = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (driftPointerRef.current !== e.pointerId) return;
      e.preventDefault();
      driftPointerRef.current = null;
      setDriftHeld(false);
      onDriftChange(false);
    },
    [onDriftChange],
  );

  const handleTurboDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (turboPointerRef.current !== null) return;
      e.preventDefault();
      e.stopPropagation();
      turboPointerRef.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      setTurboHeld(true);
      onTurboChange(true);
    },
    [onTurboChange],
  );

  const handleTurboUp = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (turboPointerRef.current !== e.pointerId) return;
      e.preventDefault();
      turboPointerRef.current = null;
      setTurboHeld(false);
      onTurboChange(false);
    },
    [onTurboChange],
  );

  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(3.5rem,env(safe-area-inset-bottom))] select-none touch-none"
      aria-label={messages.touch.ariaGroup}
    >
      {/* Stick izquierdo: conducción */}
      <div className="pointer-events-auto flex flex-col items-center gap-2 touch-none">
        <div
          onPointerDown={handleMoveDown}
          onPointerMove={handleMoveMove}
          onPointerUp={handleMoveUp}
          onPointerCancel={handleMoveUp}
          onLostPointerCapture={handleMoveUp}
          role="application"
          aria-label={messages.touch.moveAria}
          className={`relative w-[118px] h-[118px] rounded-full border bg-[#0B0C0F]/60 touch-none flex items-center justify-center transition-colors ${
            moveKnob.active ? 'border-[#F4F3EF]' : 'border-[#2E323C]'
          }`}
        >
          <span aria-hidden="true" className="absolute inset-x-4 top-1/2 h-px bg-[#2E323C]/80" />
          <span aria-hidden="true" className="absolute inset-y-4 left-1/2 w-px bg-[#2E323C]/80" />
          <div
            className={`w-11 h-11 rounded-full border ${
              moveKnob.active
                ? 'bg-[#F4F3EF]/24 border-[#F4F3EF]'
                : 'bg-[#17191F]/88 border-[#454A58]'
            }`}
            style={{ transform: `translate(${moveKnob.x}px, ${moveKnob.y}px)` }}
          />
        </div>
        <span className="font-mono-tabular text-[10px] tracking-wide text-[#9296A1]">
          {messages.touch.drive}
        </span>
      </div>

      {/* Botones táctiles centrales y stick derecho de torreta */}
      <div className="pointer-events-auto flex items-end gap-3 sm:gap-4 touch-none">
        <div className="flex flex-col gap-2.5 pb-5">
          <button
            type="button"
            onPointerDown={handleTurboDown}
            onPointerUp={handleTurboUp}
            onPointerCancel={handleTurboUp}
            onLostPointerCapture={handleTurboUp}
            className={`w-20 h-11 border text-[11px] font-mono-tabular font-bold touch-none transition-colors fracture-focus ${
              turboHeld
                ? 'border-[#FF633D] bg-[#FF633D] text-[#0B0C0F]'
                : 'border-[#2E323C] bg-[#0B0C0F]/72 text-[#F4F3EF]'
            }`}
          >
            {messages.touch.turbo}
          </button>
          <button
            type="button"
            onPointerDown={handleDriftDown}
            onPointerUp={handleDriftUp}
            onPointerCancel={handleDriftUp}
            onLostPointerCapture={handleDriftUp}
            className={`w-20 h-11 border text-[11px] font-mono-tabular font-bold touch-none transition-colors fracture-focus ${
              driftHeld
                ? 'border-[#E8C15D] bg-[#E8C15D] text-[#0B0C0F]'
                : 'border-[#2E323C] bg-[#0B0C0F]/72 text-[#F4F3EF]'
            }`}
          >
            {messages.touch.drift}
          </button>
        </div>

        {/* Stick derecho: torreta con auto-fuego */}
        <div className="flex flex-col items-center gap-2 touch-none">
          <div
            onPointerDown={handleAimDown}
            onPointerMove={handleAimMove}
            onPointerUp={handleAimUp}
            onPointerCancel={handleAimUp}
            onLostPointerCapture={handleAimUp}
            role="application"
            aria-label={messages.touch.aimAria}
            className={`relative w-[118px] h-[118px] rounded-full border bg-[#0B0C0F]/60 touch-none flex items-center justify-center transition-colors ${
              aimKnob.firing
                ? 'border-[#FF633D]'
                : aimKnob.active
                  ? 'border-[#F4F3EF]'
                  : 'border-[#2E323C]'
            }`}
          >
            <span aria-hidden="true" className="absolute inset-x-4 top-1/2 h-px bg-[#2E323C]/80" />
            <span aria-hidden="true" className="absolute inset-y-4 left-1/2 w-px bg-[#2E323C]/80" />
            <div
              className={`w-11 h-11 rounded-full border ${
                aimKnob.firing
                  ? 'bg-[#FF633D]/30 border-[#FF633D]'
                  : aimKnob.active
                    ? 'bg-[#F4F3EF]/24 border-[#F4F3EF]'
                    : 'bg-[#17191F]/88 border-[#454A58]'
              }`}
              style={{ transform: `translate(${aimKnob.x}px, ${aimKnob.y}px)` }}
            />
          </div>
          <span className="font-mono-tabular text-[10px] tracking-wide text-[#9296A1]">
            {messages.touch.turret}
          </span>
        </div>
      </div>
    </div>
  );
}
