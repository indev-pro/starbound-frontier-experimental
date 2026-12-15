import React, { useEffect, useRef, useState } from 'react';
import { Shield, AlertTriangle, Radio, Zap } from 'lucide-react';
import { soundFX } from '../../utils/sound';
import { GtrExamResult, getGtrTierFromScore } from './gtrLoanData';

interface GtrHazardCanvasProps {
  onComplete: (result: GtrExamResult) => void;
}

interface Asteroid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  spin: number;
  vertices: number[];
  craterX: number;
  craterY: number;
  isGiant?: boolean;
}

interface NavBeacon {
  x: number;
  y: number;
  vy: number;
  radius: number;
  pulse: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface StarDot {
  x: number;
  y: number;
  speed: number;
  size: number;
  alpha: number;
}

const TEST_DURATION_SECONDS = 30;
const ARENA_WIDTH = 380;
const ARENA_HEIGHT = 400;

function createAsteroidShape(vertexCount = 9): number[] {
  const verts: number[] = [];
  for (let i = 0; i < vertexCount; i++) {
    verts.push(0.76 + Math.random() * 0.36);
  }
  return verts;
}

export const GtrHazardCanvas: React.FC<GtrHazardCanvasProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [hud, setHud] = useState({
    timeLeft: TEST_DURATION_SECONDS,
    score: 0,
    beacons: 0,
    integrity: 2,
    waveLabel: 'CALIBRATION',
    countdown: 1.4,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = ARENA_WIDTH * dpr;
    canvas.height = ARENA_HEIGHT * dpr;

    let animId = 0;
    let finished = false;
    let lastTime = performance.now();

    // Game State inside loop
    let countdown = 1.4; // Short 1.4s launch prep so player is ready
    let elapsed = 0;
    let beaconsCollected = 0;
    let penaltyPoints = 0;
    let integrity = 2; // 2 = Shield + Hull; 1 = Hull only; 0 = Crash
    let invulnTimer = 0;
    let shakeTimer = 0;
    let spawnRockTimer = 0.25;
    let spawnBeaconTimer = 2.6;

    // Player craft
    const player = {
      x: ARENA_WIDTH / 2,
      y: ARENA_HEIGHT - 56,
      vx: 0,
      vy: 0,
      radius: 11,
    };

    const keys = {
      up: false,
      down: false,
      left: false,
      right: false,
    };

    let pointerTarget: { x: number; y: number } | null = null;
    let controlMode: 'keyboard' | 'pointer' = 'keyboard';

    const stars: StarDot[] = Array.from({ length: 48 }, () => ({
      x: Math.random() * ARENA_WIDTH,
      y: Math.random() * ARENA_HEIGHT,
      speed: 45 + Math.random() * 160,
      size: 0.9 + Math.random() * 1.6,
      alpha: 0.25 + Math.random() * 0.65,
    }));

    const rocks: Asteroid[] = [];
    const beacons: NavBeacon[] = [];
    const particles: Particle[] = [];
    const popups: FloatingPopup[] = [];

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      speedScale = 1
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (35 + Math.random() * 120) * speedScale;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          color,
          size: 1.5 + Math.random() * 2.5,
        });
      }
    };

    const spawnAsteroid = (progressRatio: number) => {
      // Escalate size, speed, and cross-lane angles sharply over 30s inside a tight corridor
      const isGiant = progressRatio > 0.28 && Math.random() < 0.16 + progressRatio * 0.15;
      const radius = isGiant
        ? 21 + Math.random() * 11
        : 10 + Math.random() * (11 + progressRatio * 5.5);
      const speedBase = 185 + progressRatio * 340;
      const vy = speedBase + Math.random() * (95 + progressRatio * 155);
      const driftSpread = 45 + progressRatio * 145;
      const vx = (Math.random() - 0.5) * 2 * driftSpread;

      // Bias spawns above player's corridor to punish parking in one lane
      const aimAtPlayer = Math.random() < 0.34 + progressRatio * 0.28;
      const x = aimAtPlayer
        ? Math.max(radius, Math.min(ARENA_WIDTH - radius, player.x + (Math.random() - 0.5) * 70))
        : radius + Math.random() * (ARENA_WIDTH - radius * 2);

      rocks.push({
        x,
        y: -radius - 12,
        vx,
        vy,
        radius,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * (3 + progressRatio * 4),
        vertices: createAsteroidShape(isGiant ? 11 : 8),
        craterX: (Math.random() - 0.5) * radius * 0.45,
        craterY: (Math.random() - 0.5) * radius * 0.45,
        isGiant,
      });
    };

    const spawnBeacon = () => {
      const margin = 32;
      beacons.push({
        x: margin + Math.random() * (ARENA_WIDTH - margin * 2),
        y: -18,
        vy: 150 + (elapsed / TEST_DURATION_SECONDS) * 95,
        radius: 10,
        pulse: Math.random() * Math.PI * 2,
      });
    };

    const computeScore = () => {
      const survivalPts = Math.floor(elapsed);
      return Math.max(0, survivalPts + beaconsCollected * 2 - penaltyPoints);
    };

    const finishRun = (crashed: boolean) => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(animId);
      const finalScore = computeScore();
      const tier = getGtrTierFromScore(finalScore);
      onCompleteRef.current({
        score: finalScore,
        survivalSeconds: Math.min(TEST_DURATION_SECONDS, Math.round(elapsed * 10) / 10),
        beaconsCollected,
        crashed,
        tier,
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        keys.up = true;
        controlMode = 'keyboard';
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        keys.down = true;
        controlMode = 'keyboard';
      } else if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        keys.left = true;
        controlMode = 'keyboard';
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        keys.right = true;
        controlMode = 'keyboard';
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') keys.up = false;
      else if (k === 'arrowdown' || k === 's') keys.down = false;
      else if (k === 'arrowleft' || k === 'a') keys.left = false;
      else if (k === 'arrowright' || k === 'd') keys.right = false;
    };

    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const sx = ((clientX - rect.left) / rect.width) * ARENA_WIDTH;
      const sy = ((clientY - rect.top) / rect.height) * ARENA_HEIGHT;
      pointerTarget = {
        x: Math.max(18, Math.min(ARENA_WIDTH - 18, sx)),
        y: Math.max(24, Math.min(ARENA_HEIGHT - 20, sy)),
      };
      controlMode = 'pointer';
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerFromClient(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      updatePointerFromClient(e.clientX, e.clientY);
    };

    const onPointerLeave = () => {
      if (controlMode === 'pointer') {
        pointerTarget = null;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerleave', onPointerLeave);

    let lastHudSync = 0;

    const frame = (now: number) => {
      if (finished) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Update countdown vs active flight
      if (countdown > 0) {
        const prevCountdown = countdown;
        countdown = Math.max(0, countdown - dt);
        if (prevCountdown > 0 && countdown === 0) {
          // Spawn opening hazard wave right at the top gate
          spawnAsteroid(0.06);
          spawnAsteroid(0.1);
          spawnAsteroid(0.12);
          spawnAsteroid(0.15);
        }
      } else {
        elapsed += dt;
        if (elapsed >= TEST_DURATION_SECONDS) {
          elapsed = TEST_DURATION_SECONDS;
          soundFX.playSuccess();
          finishRun(false);
          return;
        }
      }

      const progressRatio = Math.min(1, elapsed / TEST_DURATION_SECONDS);
      if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

      // Update player steering (works even during countdown prep)
      const kbX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const kbY = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      const maxSpeed = 325;

      if (kbX !== 0 || kbY !== 0) {
        controlMode = 'keyboard';
        const mag = Math.hypot(kbX, kbY) || 1;
        player.vx = (kbX / mag) * maxSpeed;
        player.vy = (kbY / mag) * maxSpeed;
        player.x += player.vx * dt;
        player.y += player.vy * dt;
      } else if (controlMode === 'pointer' && pointerTarget) {
        const dx = pointerTarget.x - player.x;
        const dy = pointerTarget.y - player.y;
        const dist = Math.hypot(dx, dy);
        const step = Math.min(dist, 460 * dt);
        if (dist > 1) {
          player.vx = (dx / dist) * (step / dt);
          player.vy = (dy / dist) * (step / dt);
          player.x += (dx / dist) * step;
          player.y += (dy / dist) * step;
        } else {
          player.vx *= 0.6;
          player.vy *= 0.6;
        }
      } else {
        player.vx *= 0.8;
        player.vy *= 0.8;
      }

      player.x = Math.max(16, Math.min(ARENA_WIDTH - 16, player.x));
      player.y = Math.max(22, Math.min(ARENA_HEIGHT - 18, player.y));

      // Scroll background starfield (accelerates with test intensity)
      const starWarp = 1 + progressRatio * 2.1;
      for (const s of stars) {
        s.y += s.speed * starWarp * dt;
        if (s.y > ARENA_HEIGHT + 4) {
          s.y = -4;
          s.x = Math.random() * ARENA_WIDTH;
        }
      }

      // Active hazard spawning once countdown completes
      if (countdown <= 0) {
        spawnRockTimer -= dt;
        if (spawnRockTimer <= 0) {
          spawnAsteroid(progressRatio);
          if (progressRatio > 0.48 && Math.random() < 0.28) {
            spawnAsteroid(progressRatio);
          }
          // Tighter corridor + faster cadence ("gets really hard fast")
          const minInterval = Math.max(0.075, 0.35 - progressRatio * 0.275);
          const jitter = Math.random() * Math.max(0.035, 0.13 - progressRatio * 0.095);
          spawnRockTimer = minInterval + jitter;
        }

        spawnBeaconTimer -= dt;
        if (spawnBeaconTimer <= 0) {
          spawnBeacon();
          spawnBeaconTimer = 3.4 - progressRatio * 0.6;
        }
      }

      // Update rocks & check collisions
      for (let i = rocks.length - 1; i >= 0; i--) {
        const r = rocks[i];
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.angle += r.spin * dt;

        if (r.y - r.radius > ARENA_HEIGHT + 40 || r.x < -80 || r.x > ARENA_WIDTH + 80) {
          rocks.splice(i, 1);
          continue;
        }

        if (countdown <= 0 && invulnTimer <= 0) {
          const dist = Math.hypot(r.x - player.x, r.y - player.y);
          if (dist < r.radius * 0.9 + player.radius) {
            rocks.splice(i, 1);
            integrity -= 1;
            shakeTimer = 0.28;
            if (integrity <= 0) {
              // Crash! Apply 2pt telemetry penalty clamped at 0 so immediate crashes yield 0 -> Network Error
              penaltyPoints += 2;
              soundFX.playAlert();
              spawnParticles(player.x, player.y, '#FB7185', 26, 1.4);
              finishRun(true);
              return;
            } else {
              // Shield absorbed hit!
              penaltyPoints += 1;
              invulnTimer = 0.65;
              soundFX.playAlert();
              spawnParticles(player.x, player.y, '#F59E0B', 16, 1.1);
              popups.push({
                x: player.x,
                y: player.y - 14,
                text: 'SHIELD DOWN (-1)',
                color: '#FBBF24',
                life: 1.0,
              });
            }
          }
        }
      }

      // Update navigation beacons & pickups
      for (let i = beacons.length - 1; i >= 0; i--) {
        const b = beacons[i];
        b.y += b.vy * dt;
        b.pulse += dt * 5;

        if (b.y > ARENA_HEIGHT + 30) {
          beacons.splice(i, 1);
          continue;
        }

        const dist = Math.hypot(b.x - player.x, b.y - player.y);
        if (dist < b.radius + player.radius + 6) {
          beacons.splice(i, 1);
          beaconsCollected += 1;
          soundFX.playSuccess();
          spawnParticles(b.x, b.y, '#22D3EE', 14, 0.9);
          popups.push({
            x: b.x,
            y: b.y - 10,
            text: '+2 BEACON',
            color: '#22D3EE',
            life: 0.95,
          });
        }
      }

      // Update particles & floating popups
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 28 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      // Draw frame
      ctx.save();
      ctx.scale(dpr, dpr);

      if (shakeTimer > 0) {
        const mag = shakeTimer * 18;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // Space backdrop
      ctx.fillStyle = '#030812';
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

      // Subtle tactical grid
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.05)';
      ctx.lineWidth = 1;
      for (let gx = 32; gx < ARENA_WIDTH; gx += 46) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, ARENA_HEIGHT);
        ctx.stroke();
      }

      // Stars
      for (const s of stars) {
        ctx.fillStyle = `rgba(186, 230, 253, ${s.alpha})`;
        ctx.fillRect(s.x, s.y, s.size, s.size + starWarp * 1.4);
      }

      // Beacons
      for (const b of beacons) {
        const glowR = b.radius + 6 + Math.sin(b.pulse) * 2.5;
        const grad = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, glowR);
        grad.addColorStop(0, 'rgba(34, 211, 238, 0.95)');
        grad.addColorStop(0.55, 'rgba(6, 182, 212, 0.35)');
        grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.pulse * 0.4);
        ctx.strokeStyle = '#67E8F9';
        ctx.fillStyle = '#083344';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Asteroids
      for (const r of rocks) {
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle);

        ctx.fillStyle = r.isGiant ? '#2C2421' : '#332C28';
        ctx.strokeStyle = r.isGiant ? '#F59E0B' : '#94A3B8';
        ctx.lineWidth = r.isGiant ? 1.8 : 1.3;

        ctx.beginPath();
        const len = r.vertices.length;
        for (let vi = 0; vi < len; vi++) {
          const ang = (vi / len) * Math.PI * 2;
          const rad = r.radius * r.vertices[vi];
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (vi === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crater detail
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.arc(r.craterX, r.craterY, Math.max(2.5, r.radius * 0.24), 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // Particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Player Drone (blink if invulnerable)
      const showCraft = invulnTimer <= 0 || Math.floor(invulnTimer * 18) % 2 === 0;
      if (showCraft) {
        ctx.save();
        ctx.translate(player.x, player.y);
        const tilt = Math.max(-0.28, Math.min(0.28, player.vx * 0.0009));
        ctx.rotate(tilt);

        // Shield bubble if integrity === 2
        if (integrity >= 2) {
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
          ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, player.radius + 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Thruster exhaust flame
        const flameLen = 8 + Math.random() * 8;
        ctx.fillStyle = integrity >= 2 ? '#38BDF8' : '#FB7185';
        ctx.beginPath();
        ctx.moveTo(-4, 10);
        ctx.lineTo(0, 10 + flameLen);
        ctx.lineTo(4, 10);
        ctx.closePath();
        ctx.fill();

        // Delta Hull
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(11, 10);
        ctx.lineTo(4, 7);
        ctx.lineTo(-4, 7);
        ctx.lineTo(-11, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cockpit Canopy
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.ellipse(0, -3, 2.5, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // Floating score popups
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (const pop of popups) {
        ctx.globalAlpha = Math.max(0, Math.min(1, pop.life * 1.4));
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      // Countdown Banner Overlay
      if (countdown > 0) {
        ctx.fillStyle = 'rgba(3, 8, 18, 0.56)';
        ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillStyle = '#22D3EE';
        ctx.textAlign = 'center';
        ctx.fillText('GTR DRONE ONLINE · WASD / ARROWS / MOUSE', ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 16);
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#FBBF24';
        ctx.fillText(countdown > 0.7 ? 'CALIBRATING...' : 'ENGAGE!', ARENA_WIDTH / 2, ARENA_HEIGHT / 2 + 16);
      }

      ctx.restore();

      // Sync React HUD at ~15fps
      if (now - lastHudSync > 65) {
        lastHudSync = now;
        const currentScore = computeScore();
        const waveLabel =
          progressRatio < 0.22
            ? 'WAVE 1 · DRIFT BELT'
            : progressRatio < 0.48
            ? 'WAVE 2 · DENSE ROCKS'
            : progressRatio < 0.74
            ? 'WAVE 3 · METEOR STORM'
            : 'WAVE 4 · HYPERLANE SURGE';
        setHud({
          timeLeft: Math.max(0, TEST_DURATION_SECONDS - elapsed),
          score: currentScore,
          beacons: beaconsCollected,
          integrity,
          waveLabel,
          countdown,
        });
      }

      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);

    return () => {
      finished = true;
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  const liveTier = getGtrTierFromScore(hud.score);
  const bracketPreview =
    liveTier === 'ERROR_BAILOUT'
      ? 'RATE: 0.85%/d (WIPEOUT)'
      : liveTier === 'TIER_1'
      ? 'RATE: 0.65%/d (0–10)'
      : liveTier === 'TIER_2'
      ? 'RATE: 0.40%/d (10–20)'
      : 'RATE: 0.20%/d (20–30+ FAN)';

  return (
    <div className="max-w-[560px] mx-auto space-y-2.5">
      {/* Live Telemetry Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums bg-[#051120]/90 border border-cyan-500/30 rounded-lg px-3 py-2">
        <div className="flex items-center gap-1.5">
          <span className="text-cyan-300/70 font-sans">Time Left</span>
          <span
            className={`font-bold ${
              hud.timeLeft <= 6 ? 'text-amber-300' : 'text-cyan-100'
            }`}
          >
            {hud.timeLeft.toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-cyan-300/70 font-sans">Score</span>
          <span className="font-bold text-amber-300">{hud.score} pts</span>
          <span className="text-[10px] text-cyan-300/70">({hud.beacons} beacons)</span>
        </div>

        <div className="flex items-center gap-1.5">
          {hud.integrity >= 2 ? (
            <>
              <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="text-cyan-200 font-semibold">Shield + Hull</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="text-rose-300 font-semibold">Hull Critical (1 Hit)</span>
            </>
          )}
        </div>

        <div className="text-right truncate">
          <span
            className={`text-[11px] font-semibold ${
              liveTier === 'TIER_3'
                ? 'text-emerald-300'
                : liveTier === 'TIER_2'
                ? 'text-cyan-300'
                : liveTier === 'TIER_1'
                ? 'text-amber-300'
                : 'text-rose-400'
            }`}
          >
            {bracketPreview}
          </span>
        </div>
      </div>

      {/* Narrow Vertical Corridor Playfield Canvas */}
      <div className="relative max-w-[390px] mx-auto rounded-[12px] overflow-hidden border border-cyan-400/45 bg-[#030812] shadow-[0_0_24px_rgba(6,182,212,0.18)]">
        <canvas
          ref={canvasRef}
          className="w-full h-auto block touch-none cursor-crosshair"
          style={{ aspectRatio: `${ARENA_WIDTH} / ${ARENA_HEIGHT}` }}
        />

        {/* Subtle Top Corner Wave Readout */}
        <div className="pointer-events-none absolute top-2 left-2.5 flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#030812]/80 border border-cyan-500/30 text-[10px] font-mono text-cyan-300">
          <Zap className="w-3 h-3 text-amber-400" />
          <span>{hud.waveLabel}</span>
        </div>

        <div className="pointer-events-none absolute top-2 right-2.5 flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#030812]/80 border border-cyan-500/30 text-[10px] font-mono text-cyan-200">
          <Radio className="w-3 h-3 text-cyan-400" />
          <span>Beacon +2 pts</span>
        </div>
      </div>

      {/* Control Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-cyan-200/75 px-1">
        <span>
          Steer with <span className="text-cyan-50 font-medium">WASD</span>,{' '}
          <span className="text-cyan-50 font-medium">Arrow Keys</span>, or{' '}
          <span className="text-cyan-50 font-medium">Mouse / Touch</span>
        </span>
        <span className="font-mono text-[10px] text-cyan-300/80">
          0–10: 0.65%/d · 10–20: 0.40%/d · 20–30+: 0.20%/d
        </span>
      </div>
    </div>
  );
};
