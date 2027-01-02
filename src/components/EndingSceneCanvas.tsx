import React, { useEffect, useRef } from 'react';
import { getMessages, type FractureLocale } from '../fracture/i18n';
import type { FinalGateChoice, ValveStatus } from '../fracture/types';

interface EndingSceneCanvasProps {
  mode: FinalGateChoice | 'epilogue';
  valveStatus: ValveStatus;
  reducedMotion: boolean;
  locale: FractureLocale;
}

export const EndingSceneCanvas: React.FC<EndingSceneCanvasProps> = ({
  mode,
  valveStatus,
  reducedMotion,
  locale,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const messages = getMessages(locale).narrative.endingsCanvas;
  const intact = valveStatus !== 'dismantled';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 640;
    const h = 210;
    let rafId = 0;
    let start = performance.now();

    const drawFrame = (now: number) => {
      const elapsed = reducedMotion ? 1.8 : (now - start) / 1000;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.8);

      ctx.clearRect(0, 0, w, h);

      if (mode === 'open') {
        // Fondo mineral del Salar y Cuenca Baja
        ctx.fillStyle = '#0E1620';
        ctx.fillRect(0, 0, w, h);

        // Eje horizontal de tubería industrial
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(0, 86, w, 38);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 86, w, 38);

        // Pulso de descarga recorriendo la tubería hacia la bomba derecha
        const waveX = reducedMotion ? w * 0.62 : ((elapsed * 190) % (w + 140)) - 70;
        const grad = ctx.createRadialGradient(waveX, 105, 8, waveX, 105, 110);
        grad.addColorStop(0, 'rgba(34, 211, 238, 0.72)');
        grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(waveX - 110, 20, 220, 170);

        // Compuerta abierta a la izquierda
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(28, 36, 46, 138);
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2;
        ctx.strokeRect(28, 36, 46, 138);
        ctx.fillStyle = '#06B6D4';
        ctx.fillRect(46, 48, 10, 114);

        // Bomba de agua de la Cuenca a la derecha
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(496, 62, 106, 86);
        ctx.strokeStyle = intact ? '#F59E0B' : '#FF4D6D';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(496, 62, 106, 86);

        // Válvula secundaria intacta vs desmontada
        if (intact) {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(466, 105, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0E0F14';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(454, 105);
          ctx.lineTo(478, 105);
          ctx.moveTo(466, 93);
          ctx.lineTo(466, 117);
          ctx.stroke();
        } else {
          ctx.strokeStyle = '#FF4D6D';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(450, 89, 32, 32);
          ctx.beginPath();
          ctx.moveTo(456, 95);
          ctx.lineTo(476, 115);
          ctx.moveTo(476, 95);
          ctx.lineTo(456, 115);
          ctx.stroke();
        }

        // Etiqueta diegética
        ctx.fillStyle = 'rgba(244, 243, 239, 0.72)';
        ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(messages.pipePressureLabel, 92, 68);
      } else if (mode === 'seal') {
        // Silencio oscuro tras el sellado con la llave K-9
        ctx.fillStyle = '#0B0C10';
        ctx.fillRect(0, 0, w, h);

        // Destello residual contenido al inicio
        const flashAlpha = reducedMotion ? 0.12 : Math.max(0, 0.55 - elapsed * 0.22);
        if (flashAlpha > 0.01) {
          const g = ctx.createRadialGradient(110, 105, 8, 110, 105, 160);
          g.addColorStop(0, `rgba(245, 158, 11, ${flashAlpha.toFixed(3)})`);
          g.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, 320, h);
        }

        // Compuerta sellada
        ctx.fillStyle = '#1C1917';
        ctx.fillRect(28, 36, 52, 138);
        ctx.strokeStyle = '#78716C';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(28, 36, 52, 138);
        ctx.strokeStyle = '#57534E';
        ctx.beginPath();
        ctx.moveTo(34, 42);
        ctx.lineTo(74, 168);
        ctx.moveTo(74, 42);
        ctx.lineTo(34, 168);
        ctx.stroke();

        // Línea de señal de Ilan apagándose hasta quedar plana
        const signalLife = reducedMotion ? 0 : Math.max(0, 1 - elapsed / 3.2);
        ctx.strokeStyle = signalLife > 0.05 ? `rgba(34, 211, 238, ${(0.3 + signalLife * 0.65).toFixed(2)})` : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 110; x <= 440; x += 6) {
          const t = (x - 110) / 330;
          const amp = signalLife * 26 * Math.sin(t * Math.PI) * Math.sin(x * 0.14 - elapsed * 6);
          const y = 112 + amp;
          if (x === 110) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Bomba afectada solo por rebote final
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(496, 62, 106, 86);
        ctx.strokeStyle = intact ? '#E8C15D' : '#FF4D6D';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(496, 62, 106, 86);

        ctx.fillStyle = 'rgba(244, 243, 239, 0.72)';
        ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(messages.signalLostLabel, 110, 68);
      } else {
        // Epílogo común: mesa del taller de madrugada, radio reparándose
        ctx.fillStyle = '#161412';
        ctx.fillRect(0, 0, w, h);

        // Luz cálida suave sobre la mesa de trabajo
        const lamp = ctx.createRadialGradient(320, 42, 10, 320, 96, 280);
        lamp.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
        lamp.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = lamp;
        ctx.fillRect(0, 0, w, h);

        // Mesa
        ctx.fillStyle = '#292524';
        ctx.fillRect(0, 142, w, 68);
        ctx.strokeStyle = 'rgba(168, 162, 158, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 142);
        ctx.lineTo(w, 142);
        ctx.stroke();

        // Radio local en reparación
        ctx.fillStyle = '#1C1917';
        ctx.fillRect(220, 74, 200, 68);
        ctx.strokeStyle = '#78716C';
        ctx.lineWidth = 2;
        ctx.strokeRect(220, 74, 200, 68);

        // Dial estabilizándose
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(236, 90, 116, 36);
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let x = 242; x <= 346; x += 4) {
          const y = 108 + Math.sin(x * 0.16 - elapsed * 2.4) * (reducedMotion ? 5 : 4 + pulse * 4);
          if (x === 242) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Rueda del sintonizador
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(386, 108, 15, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(244, 243, 239, 0.72)';
        ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(messages.radioRepairLabel, 220, 56);
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [mode, intact, reducedMotion, messages.pipePressureLabel, messages.signalLostLabel, messages.radioRepairLabel]);

  const caption =
    mode === 'epilogue'
      ? messages.epilogueCaption
      : mode === 'open'
        ? intact
          ? messages.openCaptionIntact
          : messages.openCaptionDismantled
        : intact
          ? messages.sealCaptionIntact
          : messages.sealCaptionDismantled;

  return (
    <div className="space-y-1.5">
      <canvas
        ref={canvasRef}
        width={640}
        height={210}
        className="w-full h-auto border border-[#2C2F3A] bg-[#0B0C10]"
        aria-label={caption}
      />
      <p className="text-[11px] text-[#C8CBD2] leading-relaxed">{caption}</p>
    </div>
  );
};
