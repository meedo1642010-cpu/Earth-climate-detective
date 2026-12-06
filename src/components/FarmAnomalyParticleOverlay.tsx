import React, { useEffect, useRef } from 'react';
import type { ViewMode } from './VisualFarmSimulatorModal';

export type ParticleOverlayMode = 'auto' | 'evaporation' | 'frost' | 'off';

export interface FarmAnomalyParticleOverlayProps {
  evaporationIntensity: number; // 0..1 driven by real-time +ΔT anomaly, VPD, ET & soil moisture
  evapRateMmDay: number;
  frostStressIndex: number; // 0..1 driven by freeze margin, cold anomaly & wind chill
  tempAnomalyC: number;
  soilMoisturePct: number;
  soilState: 'fertile_moist' | 'cracked_arid' | 'charred_ash' | 'frozen_permafrost' | 'waterlogged_mud';
  windSpeedMs: number;
  irrigationActive: boolean;
  viewMode: ViewMode;
  overlayMode: ParticleOverlayMode;
}

interface EvapParticle {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  speedY: number;
  radius: number;
  phase: number;
  wobbleAmp: number;
}

interface FrostParticle {
  kind: 'crystal' | 'nucleation';
  x: number;
  y: number;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  spin: number;
}

const LOGICAL_W = 640;
const LOGICAL_H = 400;

export const FarmAnomalyParticleOverlay: React.FC<FarmAnomalyParticleOverlayProps> = ({
  evaporationIntensity,
  evapRateMmDay,
  frostStressIndex,
  tempAnomalyC,
  soilMoisturePct,
  soilState,
  windSpeedMs,
  irrigationActive,
  viewMode,
  overlayMode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    evaporationIntensity,
    evapRateMmDay,
    frostStressIndex,
    tempAnomalyC,
    soilMoisturePct,
    soilState,
    windSpeedMs,
    irrigationActive,
    viewMode,
    overlayMode,
  });

  propsRef.current = {
    evaporationIntensity,
    evapRateMmDay,
    frostStressIndex,
    tempAnomalyC,
    soilMoisturePct,
    soilState,
    windSpeedMs,
    irrigationActive,
    viewMode,
    overlayMode,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;

    const evapPool: EvapParticle[] = [];
    const frostPool: FrostParticle[] = [];

    const spawnEvapParticle = (initialAgeFraction = 0): EvapParticle => {
      const p = propsRef.current;
      const intensity = Math.max(0.1, p.evaporationIntensity);
      const maxAge = 1.6 + Math.random() * 1.4;
      return {
        x: 22 + Math.random() * (LOGICAL_W - 44),
        y: 262 + Math.random() * 120,
        age: initialAgeFraction * maxAge,
        maxAge,
        speedY: 16 + intensity * 30 + Math.random() * 14,
        radius: 2.2 + intensity * 2.6 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        wobbleAmp: 4 + intensity * 8 + Math.max(0, p.tempAnomalyC) * 1.5,
      };
    };

    const spawnFrostParticle = (forceNucleation?: boolean): FrostParticle => {
      const p = propsRef.current;
      const stress = Math.max(0.12, p.frostStressIndex);
      const isNucleation = forceNucleation ?? Math.random() < 0.36;
      if (isNucleation) {
        return {
          kind: 'nucleation',
          x: 28 + Math.random() * (LOGICAL_W - 56),
          y: 238 + Math.random() * 142,
          age: Math.random() * 0.4,
          maxAge: 1.2 + Math.random() * 1.1,
          vx: p.windSpeedMs * 0.4,
          vy: 0,
          size: 3.5 + stress * 4.5 + Math.random() * 2.2,
          rotation: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 1.2,
        };
      }
      return {
        kind: 'crystal',
        x: -20 + Math.random() * (LOGICAL_W + 40),
        y: 55 + Math.random() * 220,
        age: 0,
        maxAge: 2.2 + Math.random() * 1.8,
        vx: 8 + p.windSpeedMs * 3.8 + (Math.random() - 0.3) * 10,
        vy: 16 + stress * 28 + Math.random() * 14,
        size: 2.4 + stress * 3.2 + Math.random() * 1.8,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 2.4,
      };
    };

    let lastTime = performance.now();
    let rafId = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const p = propsRef.current;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      if (p.overlayMode === 'off') {
        ctx.restore();
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      // 1. Soil Moisture Evaporation Particle Overlay
      const showEvap = p.overlayMode === 'auto' || p.overlayMode === 'evaporation';
      const activeEvapStrength =
        p.overlayMode === 'evaporation'
          ? Math.max(0.35, p.evaporationIntensity)
          : p.evaporationIntensity;
      const targetEvapCount =
        showEvap && activeEvapStrength > 0.04
          ? Math.min(115, Math.round(activeEvapStrength * 78) + (p.irrigationActive ? 22 : 0))
          : 0;

      while (evapPool.length < targetEvapCount) {
        evapPool.push(spawnEvapParticle(Math.random()));
      }
      if (evapPool.length > targetEvapCount) {
        evapPool.length = targetEvapCount;
      }

      for (let i = 0; i < evapPool.length; i++) {
        const pt = evapPool[i];
        pt.age += dt;
        if (pt.age >= pt.maxAge || pt.y < 75) {
          evapPool[i] = spawnEvapParticle(0);
          continue;
        }

        const lifeRatio = pt.age / pt.maxAge;
        const alpha = Math.sin(lifeRatio * Math.PI) * Math.min(0.75, 0.25 + activeEvapStrength * 0.52);

        const sway = Math.sin(pt.age * 3.6 + pt.phase) * pt.wobbleAmp * dt * 2.2;
        pt.x += p.windSpeedMs * 2.9 * dt + sway;
        pt.y -= pt.speedY * dt;

        if (pt.x > LOGICAL_W + 16) pt.x -= LOGICAL_W + 32;
        if (pt.x < -16) pt.x += LOGICAL_W + 32;

        // Color palette adapts to camera mode & real-time anomaly dryness
        let headColor = `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
        let wispColor = `rgba(186, 230, 253, ${(alpha * 0.65).toFixed(3)})`;

        if (p.viewMode === 'thermal') {
          headColor = `rgba(251, 146, 60, ${alpha.toFixed(3)})`;
          wispColor = `rgba(244, 63, 94, ${(alpha * 0.65).toFixed(3)})`;
        } else if (p.viewMode === 'moisture') {
          headColor = `rgba(34, 211, 238, ${Math.min(0.9, alpha * 1.25).toFixed(3)})`;
          wispColor = `rgba(103, 232, 249, ${(alpha * 0.8).toFixed(3)})`;
        } else if (!p.irrigationActive && (p.soilState === 'cracked_arid' || (p.tempAnomalyC >= 1.5 && p.soilMoisturePct <= 35))) {
          // Hot arid evaporative desiccation shimmer
          headColor = `rgba(253, 224, 71, ${alpha.toFixed(3)})`;
          wispColor = `rgba(251, 191, 36, ${(alpha * 0.55).toFixed(3)})`;
        } else if (p.soilState === 'charred_ash') {
          headColor = `rgba(249, 115, 22, ${alpha.toFixed(3)})`;
          wispColor = `rgba(168, 162, 158, ${(alpha * 0.5).toFixed(3)})`;
        }

        // Draw rising vapor ribbon trail
        const tailWave = Math.sin(pt.age * 5.0 + pt.phase) * 4.5;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.quadraticCurveTo(pt.x - tailWave, pt.y + 8, pt.x - p.windSpeedMs * 0.6, pt.y + 16 + activeEvapStrength * 6);
        ctx.strokeStyle = wispColor;
        ctx.lineWidth = Math.max(1, pt.radius * 0.48);
        ctx.lineCap = 'round';
        ctx.stroke();

        // Draw vapor droplet orb
        const r = pt.radius * (0.75 + lifeRatio * 0.85);
        const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * 2.1);
        grad.addColorStop(0, headColor);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Frost Stress & Cryo-Nucleation Particle Overlay
      const showFrost = p.overlayMode === 'auto' || p.overlayMode === 'frost';
      const activeFrostStrength =
        p.overlayMode === 'frost'
          ? Math.max(0.32, p.frostStressIndex)
          : p.frostStressIndex;
      const targetFrostCount =
        showFrost && activeFrostStrength > 0.04
          ? Math.min(110, Math.round(activeFrostStrength * 88))
          : 0;

      while (frostPool.length < targetFrostCount) {
        frostPool.push(spawnFrostParticle());
      }
      if (frostPool.length > targetFrostCount) {
        frostPool.length = targetFrostCount;
      }

      for (let i = 0; i < frostPool.length; i++) {
        const fp = frostPool[i];
        fp.age += dt;
        if (fp.age >= fp.maxAge || fp.y > LOGICAL_H - 8) {
          frostPool[i] = spawnFrostParticle(fp.kind === 'nucleation');
          continue;
        }

        const lifeRatio = fp.age / fp.maxAge;
        const alpha = Math.sin(lifeRatio * Math.PI) * Math.min(0.95, 0.35 + activeFrostStrength * 0.65);

        fp.x += fp.vx * dt;
        fp.y += fp.vy * dt;
        fp.rotation += fp.spin * dt;
        if (fp.x > LOGICAL_W + 20) fp.x -= LOGICAL_W + 40;

        const strokeCol =
          p.viewMode === 'thermal'
            ? `rgba(96, 165, 250, ${alpha.toFixed(3)})`
            : `rgba(224, 242, 254, ${alpha.toFixed(3)})`;
        const glowCol =
          p.viewMode === 'thermal'
            ? `rgba(59, 130, 246, ${(alpha * 0.45).toFixed(3)})`
            : `rgba(125, 211, 252, ${(alpha * 0.55).toFixed(3)})`;

        ctx.save();
        ctx.translate(fp.x, fp.y);
        ctx.rotate(fp.rotation);

        if (fp.kind === 'nucleation') {
          // 4-point cryo-nucleation sparkle + ice ring directly on soil/canopy
          const pulseScale = 0.6 + Math.sin(lifeRatio * Math.PI) * 0.7;
          const s = fp.size * pulseScale;

          ctx.strokeStyle = glowCol;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 0, s * 1.1, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = strokeCol;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.25, -s * 0.25);
          ctx.lineTo(s, 0);
          ctx.lineTo(s * 0.25, s * 0.25);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.25, s * 0.25);
          ctx.lineTo(-s, 0);
          ctx.lineTo(-s * 0.25, -s * 0.25);
          ctx.closePath();
          ctx.fill();
        } else {
          // 6-branch hexagonal ice crystal
          const s = fp.size;
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 1.15;
          ctx.lineCap = 'round';
          for (let arm = 0; arm < 3; arm++) {
            const ang = (arm * Math.PI) / 3;
            const dx = Math.cos(ang) * s;
            const dy = Math.sin(ang) * s;
            ctx.beginPath();
            ctx.moveTo(-dx, -dy);
            ctx.lineTo(dx, dy);
            ctx.stroke();
          }
          ctx.fillStyle = glowCol;
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Real-time soil moisture evaporation and frost stress particle system overlay"
      className="absolute inset-0 w-full h-full pointer-events-none z-[5]"
    />
  );
};
