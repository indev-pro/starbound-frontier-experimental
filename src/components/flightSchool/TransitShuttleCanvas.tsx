import React, { useEffect, useRef, useState } from 'react';
import { Navigation, Shield, Timer, Users } from 'lucide-react';
import { FlightExamResult } from '../../types/game';
import { soundFX } from '../../utils/sound';

interface TransitShuttleCanvasProps {
  onComplete: (result: FlightExamResult) => void;
}

interface LandingPad {
  id: 'A' | 'B' | 'C' | 'D';
  label: string;
  x: number;
  y: number;
  radius: number;
}

interface TrafficVessel {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  width: number;
  color: string;
}

interface ExpressBeacon {
  x: number;
  y: number;
  radius: number;
  pulse: number;
  ttl: number;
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

const ARENA_WIDTH = 400;
const ARENA_HEIGHT = 400;
const EXAM_DURATION_SECONDS = 45;
const TARGET_FARES = 4;
const MAX_HULL = 3;
const SAFE_DOCK_SPEED = 118;
const DOCK_HOLD_REQUIRED = 0.36;

const LANDING_PADS: LandingPad[] = [
  { id: 'A', label: 'PAD A', x: 64, y: 66, radius: 28 },
  { id: 'B', label: 'PAD B', x: 336, y: 66, radius: 28 },
  { id: 'C', label: 'PAD C', x: 64, y: 334, radius: 28 },
  { id: 'D', label: 'PAD D', x: 336, y: 334, radius: 28 },
];

export const TransitShuttleCanvas: React.FC<TransitShuttleCanvasProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [hud, setHud] = useState({
    timeLeft: EXAM_DURATION_SECONDS,
    fares: 0,
    hull: MAX_HULL,
    phase: 'PICKUP' as 'PICKUP' | 'DROPOFF',
    targetPadId: 'C' as LandingPad['id'],
    tooFast: false,
    boostActive: false,
    dockPct: 0,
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

    let countdown = 1.2;
    let elapsed = 0;
    let faresCompleted = 0;
    let hull = MAX_HULL;
    let invulnTimer = 0;
    let shakeTimer = 0;
    let boostTimer = 0;
    let dockHold = 0;
    let speedWarnCooldown = 0;

    let missionPhase: 'PICKUP' | 'DROPOFF' = 'PICKUP';
    let targetPadIndex = Math.floor(Math.random() * LANDING_PADS.length);

    const pickNextPadIndex = (excludeIdx: number): number => {
      const candidates = [0, 1, 2, 3].filter((i) => i !== excludeIdx);
      return candidates[Math.floor(Math.random() * candidates.length)];
    };

    const player = {
      x: ARENA_WIDTH * 0.5,
      y: ARENA_HEIGHT * 0.5,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      radius: 10,
    };

    const keys = {
      up: false,
      down: false,
      left: false,
      right: false,
      brake: false,
    };

    let pointerTarget: { x: number; y: number } | null = null;
    let controlMode: 'keyboard' | 'pointer' = 'keyboard';

    const stars: StarDot[] = Array.from({ length: 50 }, () => ({
      x: Math.random() * ARENA_WIDTH,
      y: Math.random() * ARENA_HEIGHT,
      speed: 10 + Math.random() * 24,
      size: 0.8 + Math.random() * 1.3,
      alpha: 0.2 + Math.random() * 0.5,
    }));

    // Central orbital cross-traffic lanes (kept clear of the 4 corner pads)
    const traffic: TrafficVessel[] = [
      { x: 60, y: 132, vx: 98, vy: 0, length: 28, width: 12, color: '#f59e0b' },
      { x: 260, y: 132, vx: 98, vy: 0, length: 24, width: 12, color: '#fb923c' },
      { x: 355, y: 200, vx: -112, vy: 0, length: 30, width: 13, color: '#f43f5e' },
      { x: 35, y: 200, vx: -112, vy: 0, length: 24, width: 12, color: '#f59e0b' },
      { x: 110, y: 268, vx: 104, vy: 0, length: 28, width: 12, color: '#fb923c' },
      { x: 315, y: 268, vx: 104, vy: 0, length: 24, width: 12, color: '#f59e0b' },
      { x: 145, y: 45, vx: 0, vy: 82, length: 24, width: 12, color: '#38bdf8' },
      { x: 255, y: 355, vx: 0, vy: -82, length: 24, width: 12, color: '#38bdf8' },
    ];

    const beacons: ExpressBeacon[] = [];
    const particles: Particle[] = [];
    const popups: FloatingPopup[] = [];
    let beaconTimer = 4.0;

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      speedScale = 1
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (28 + Math.random() * 105) * speedScale;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.32 + Math.random() * 0.35,
          maxLife: 0.67,
          color,
          size: 1.5 + Math.random() * 2.2,
        });
      }
    };

    const finishExam = (passed: boolean, failReason?: string) => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(animId);
      const roundedTime = Math.min(EXAM_DURATION_SECONDS, Math.round(elapsed * 10) / 10);
      const timeBonus = passed ? Math.max(0, Math.round((EXAM_DURATION_SECONDS - elapsed) * 0.8)) : 0;
      const hullBonus = passed ? hull * 6 : 0;
      const score = passed
        ? Math.min(100, Math.max(82, 74 + timeBonus + hullBonus))
        : Math.min(79, Math.round((faresCompleted / TARGET_FARES) * 70 + hull * 3));

      onCompleteRef.current({
        passed,
        score,
        faresCompleted,
        targetFares: TARGET_FARES,
        timeElapsed: roundedTime,
        hullRemaining: hull,
        maxHull: MAX_HULL,
        failReason,
        summary: passed
          ? `All ${TARGET_FARES}/${TARGET_FARES} orbital passenger dispatches completed in ${roundedTime}s with ${hull}/${MAX_HULL} hull intact.`
          : failReason === 'hull'
          ? `Shuttle hull compromised after ${faresCompleted}/${TARGET_FARES} dispatches (${roundedTime}s elapsed).`
          : `Shift clock expired with ${faresCompleted}/${TARGET_FARES} dispatches completed.`,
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
      } else if (e.code === 'Space') {
        e.preventDefault();
        keys.brake = true;
        controlMode = 'keyboard';
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') keys.up = false;
      else if (k === 'arrowdown' || k === 's') keys.down = false;
      else if (k === 'arrowleft' || k === 'a') keys.left = false;
      else if (k === 'arrowright' || k === 'd') keys.right = false;
      else if (e.code === 'Space') keys.brake = false;
    };

    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const sx = ((clientX - rect.left) / rect.width) * ARENA_WIDTH;
      const sy = ((clientY - rect.top) / rect.height) * ARENA_HEIGHT;
      pointerTarget = {
        x: Math.max(16, Math.min(ARENA_WIDTH - 16, sx)),
        y: Math.max(16, Math.min(ARENA_HEIGHT - 16, sy)),
      };
      controlMode = 'pointer';
    };

    const onPointerDown = (e: PointerEvent) => {
      canvas.setPointerCapture?.(e.pointerId);
      updatePointerFromClient(e.clientX, e.clientY);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.buttons > 0 || e.pointerType === 'mouse') {
        updatePointerFromClient(e.clientX, e.clientY);
      }
    };
    const onPointerLeave = () => {
      pointerTarget = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    let hudSyncAccum = 0;

    const damageShuttle = (label: string) => {
      if (invulnTimer > 0) return;
      hull = Math.max(0, hull - 1);
      invulnTimer = 1.25;
      shakeTimer = 0.25;
      dockHold = 0;
      soundFX.playAlert();
      spawnParticles(player.x, player.y, '#f43f5e', 18, 1.3);
      popups.push({
        x: player.x,
        y: player.y - 16,
        text: label,
        color: '#fb7185',
        life: 0.9,
      });
      if (hull <= 0) {
        finishExam(false, 'hull');
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      for (const s of stars) {
        s.y += s.speed * dt;
        if (s.y > ARENA_HEIGHT) {
          s.y = -2;
          s.x = Math.random() * ARENA_WIDTH;
        }
      }

      // Move traffic even during final countdown ticks? Keep traffic live after countdown so spawn is 100% fair
      let tooFastAtPad = false;

      if (countdown > 0) {
        countdown = Math.max(0, countdown - dt);
      } else {
        elapsed += dt;
        if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
        if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
        if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
        if (speedWarnCooldown > 0) speedWarnCooldown = Math.max(0, speedWarnCooldown - dt);

        // 1. Move Player Shuttle (responsive thruster + smooth air-brake)
        const maxSpeed = boostTimer > 0 ? 295 : 235;
        if (controlMode === 'pointer' && pointerTarget) {
          const dx = pointerTarget.x - player.x;
          const dy = pointerTarget.y - player.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 5) {
            const desiredSpd = Math.min(maxSpeed, dist * 5.6);
            player.vx += ((dx / dist) * desiredSpd - player.vx) * Math.min(1, dt * 11);
            player.vy += ((dy / dist) * desiredSpd - player.vy) * Math.min(1, dt * 11);
          } else {
            player.vx *= Math.pow(0.015, dt);
            player.vy *= Math.pow(0.015, dt);
          }
        } else {
          let ax = 0;
          let ay = 0;
          if (!keys.brake) {
            if (keys.left) ax -= 1;
            if (keys.right) ax += 1;
            if (keys.up) ay -= 1;
            if (keys.down) ay += 1;
          }
          if (ax !== 0 || ay !== 0) {
            const len = Math.hypot(ax, ay);
            player.vx += ((ax / len) * maxSpeed - player.vx) * Math.min(1, dt * 9.5);
            player.vy += ((ay / len) * maxSpeed - player.vy) * Math.min(1, dt * 9.5);
          } else {
            const damp = keys.brake ? 0.004 : 0.08;
            player.vx *= Math.pow(damp, dt);
            player.vy *= Math.pow(damp, dt);
          }
        }

        player.x = Math.max(player.radius + 8, Math.min(ARENA_WIDTH - player.radius - 8, player.x + player.vx * dt));
        player.y = Math.max(player.radius + 8, Math.min(ARENA_HEIGHT - player.radius - 8, player.y + player.vy * dt));
        const playerSpeed = Math.hypot(player.vx, player.vy);
        if (playerSpeed > 18) {
          player.angle = Math.atan2(player.vy, player.vx);
        }

        // 2. Move Cross-Traffic Vessels & Check Collisions
        for (const ship of traffic) {
          ship.x += ship.vx * dt;
          ship.y += ship.vy * dt;

          if (ship.vx > 0 && ship.x - ship.length > ARENA_WIDTH) ship.x = -ship.length;
          else if (ship.vx < 0 && ship.x + ship.length < 0) ship.x = ARENA_WIDTH + ship.length;
          if (ship.vy > 0 && ship.y - ship.length > ARENA_HEIGHT) ship.y = -ship.length;
          else if (ship.vy < 0 && ship.y + ship.length < 0) ship.y = ARENA_HEIGHT + ship.length;

          // Axis-aligned bounding proximity check
          const halfW = (Math.abs(ship.vx) >= Math.abs(ship.vy) ? ship.length : ship.width) * 0.5;
          const halfH = (Math.abs(ship.vx) >= Math.abs(ship.vy) ? ship.width : ship.length) * 0.5;
          const closestX = Math.max(ship.x - halfW, Math.min(player.x, ship.x + halfW));
          const closestY = Math.max(ship.y - halfH, Math.min(player.y, ship.y + halfH));
          if (Math.hypot(player.x - closestX, player.y - closestY) < player.radius - 1) {
            damageShuttle('TRAFFIC IMPACT');
            if (finished) return;
          }
        }

        // 3. Express Boost Beacons
        beaconTimer -= dt;
        if (beaconTimer <= 0 && beacons.length < 1) {
          beaconTimer = 6.2 + Math.random() * 2.5;
          beacons.push({
            x: 115 + Math.random() * (ARENA_WIDTH - 230),
            y: 115 + Math.random() * (ARENA_HEIGHT - 230),
            radius: 10,
            pulse: 0,
            ttl: 8.5,
          });
        }
        for (let i = beacons.length - 1; i >= 0; i--) {
          const b = beacons[i];
          b.pulse += dt * 4.5;
          b.ttl -= dt;
          if (b.ttl <= 0) {
            beacons.splice(i, 1);
            continue;
          }
          if (Math.hypot(b.x - player.x, b.y - player.y) < b.radius + player.radius + 3) {
            boostTimer = 2.4;
            soundFX.playSuccess();
            spawnParticles(b.x, b.y, '#34d399', 14, 1.0);
            popups.push({
              x: b.x,
              y: b.y - 10,
              text: 'THRUST OVERDRIVE',
              color: '#34d399',
              life: 0.85,
            });
            beacons.splice(i, 1);
          }
        }

        // 4. Pad Docking / Boarding Check
        const activePad = LANDING_PADS[targetPadIndex];
        const distToPad = Math.hypot(player.x - activePad.x, player.y - activePad.y);
        if (distToPad <= activePad.radius - 2) {
          if (playerSpeed <= SAFE_DOCK_SPEED) {
            dockHold += dt;
            if (dockHold >= DOCK_HOLD_REQUIRED) {
              dockHold = 0;
              if (missionPhase === 'PICKUP') {
                missionPhase = 'DROPOFF';
                targetPadIndex = pickNextPadIndex(targetPadIndex);
                soundFX.playClick();
                spawnParticles(activePad.x, activePad.y, '#22d3ee', 16, 1.0);
                popups.push({
                  x: activePad.x,
                  y: activePad.y - 22,
                  text: `BOARDED -> ${LANDING_PADS[targetPadIndex].label}`,
                  color: '#22d3ee',
                  life: 1.05,
                });
              } else {
                faresCompleted += 1;
                soundFX.playSuccess();
                spawnParticles(activePad.x, activePad.y, '#34d399', 22, 1.2);
                popups.push({
                  x: activePad.x,
                  y: activePad.y - 22,
                  text: `FARE ${faresCompleted}/${TARGET_FARES} DELIVERED!`,
                  color: '#34d399',
                  life: 1.1,
                });
                if (faresCompleted >= TARGET_FARES) {
                  finishExam(true);
                  return;
                }
                missionPhase = 'PICKUP';
                targetPadIndex = pickNextPadIndex(targetPadIndex);
              }
            }
          } else {
            tooFastAtPad = true;
            dockHold = Math.max(0, dockHold - dt * 1.5);
            if (speedWarnCooldown <= 0) {
              speedWarnCooldown = 0.65;
              popups.push({
                x: activePad.x,
                y: activePad.y - 22,
                text: 'BRAKE TO DOCK!',
                color: '#fbbf24',
                life: 0.65,
              });
            }
          }
        } else {
          dockHold = Math.max(0, dockHold - dt * 2);
        }

        // 5. Clock Expiration
        if (elapsed >= EXAM_DURATION_SECONDS) {
          soundFX.playAlert();
          finishExam(false, 'timeout');
          return;
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 24 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      // Render Frame
      ctx.save();
      ctx.scale(dpr, dpr);

      if (shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
      }

      ctx.fillStyle = '#030812';
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

      // Stars
      for (const s of stars) {
        ctx.fillStyle = `rgba(186, 230, 253, ${s.alpha})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }

      // Subtle traffic lane guidelines
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.08)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1;
      for (const laneY of [132, 200, 268]) {
        ctx.beginPath();
        ctx.moveTo(0, laneY);
        ctx.lineTo(ARENA_WIDTH, laneY);
        ctx.stroke();
      }
      for (const laneX of [145, 255]) {
        ctx.beginPath();
        ctx.moveTo(laneX, 0);
        ctx.lineTo(laneX, ARENA_HEIGHT);
        ctx.stroke();
      }
      ctx.restore();

      // Draw All 4 Orbital Landing Pads
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
      LANDING_PADS.forEach((pad, idx) => {
        const isTarget = idx === targetPadIndex;
        const isPickup = missionPhase === 'PICKUP';
        const ringColor = isTarget
          ? isPickup
            ? '#22d3ee'
            : '#34d399'
          : 'rgba(100, 116, 139, 0.35)';

        ctx.save();
        ctx.translate(pad.x, pad.y);

        // Outer pad platform square
        ctx.fillStyle = isTarget ? (isPickup ? 'rgba(34, 211, 238, 0.12)' : 'rgba(52, 211, 153, 0.14)') : 'rgba(15, 23, 42, 0.7)';
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = isTarget ? 2 : 1;
        ctx.beginPath();
        ctx.arc(0, 0, pad.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Target pulsing beacon ring
        if (isTarget) {
          ctx.beginPath();
          ctx.arc(0, 0, pad.radius + 4 + pulse * 5, 0, Math.PI * 2);
          ctx.strokeStyle = isPickup
            ? `rgba(34, 211, 238, ${0.55 - pulse * 0.3})`
            : `rgba(52, 211, 153, ${0.6 - pulse * 0.3})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Docking hold progress arc
          if (dockHold > 0) {
            ctx.beginPath();
            ctx.arc(0, 0, pad.radius - 4, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * dockHold) / DOCK_HOLD_REQUIRED);
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        }

        // Pad letter & label
        ctx.fillStyle = isTarget ? '#f8fafc' : '#64748b';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pad.id, 0, isTarget ? -4 : 0);

        if (isTarget) {
          ctx.fillStyle = isPickup ? '#67e8f9' : '#6ee7b7';
          ctx.font = 'bold 8px monospace';
          ctx.fillText(isPickup ? 'PICKUP' : 'DROP', 0, 9);
        }

        ctx.restore();
      });

      // Direction guide line toward active pad
      const activePad = LANDING_PADS[targetPadIndex];
      const angleToPad = Math.atan2(activePad.y - player.y, activePad.x - player.x);
      const distPad = Math.hypot(activePad.x - player.x, activePad.y - player.y);
      if (distPad > 38) {
        ctx.save();
        ctx.translate(player.x + Math.cos(angleToPad) * 20, player.y + Math.sin(angleToPad) * 20);
        ctx.rotate(angleToPad);
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fillStyle = missionPhase === 'PICKUP' ? '#22d3ee' : '#34d399';
        ctx.fill();
        ctx.restore();
      }

      // Draw Express Overdrive Beacons
      for (const b of beacons) {
        const glow = 0.65 + Math.sin(b.pulse) * 0.25;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.pulse * 0.4);
        ctx.strokeStyle = `rgba(52, 211, 153, ${glow})`;
        ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw Cross-Traffic Vessels
      for (const ship of traffic) {
        const horiz = Math.abs(ship.vx) >= Math.abs(ship.vy);
        const w = horiz ? ship.length : ship.width;
        const h = horiz ? ship.width : ship.length;
        ctx.save();
        ctx.translate(ship.x, ship.y);
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = ship.color;
        ctx.lineWidth = 1.8;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        // Thruster glow dot
        ctx.fillStyle = ship.color;
        if (horiz) {
          ctx.fillRect(ship.vx > 0 ? w / 2 - 4 : -w / 2 + 1, -2, 3, 4);
        } else {
          ctx.fillRect(-2, ship.vy > 0 ? h / 2 - 4 : -h / 2 + 1, 4, 3);
        }
        ctx.restore();
      }

      // Draw Player Shuttle
      const blinkHide = invulnTimer > 0 && Math.floor(invulnTimer * 14) % 2 === 0;
      if (!blinkHide) {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);
        // Shuttle body (wider passenger fuselage)
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(4, -7);
        ctx.lineTo(-10, -7);
        ctx.lineTo(-12, 0);
        ctx.lineTo(-10, 7);
        ctx.lineTo(4, 7);
        ctx.closePath();
        ctx.fillStyle = boostTimer > 0 ? '#34d399' : missionPhase === 'DROPOFF' ? '#fbbf24' : '#22d3ee';
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.5;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Particles
      for (const p of particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // Floating Popups
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      for (const pop of popups) {
        ctx.fillStyle = pop.color;
        ctx.globalAlpha = Math.min(1, pop.life * 1.4);
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      // Launch Countdown Overlay
      if (countdown > 0) {
        ctx.fillStyle = 'rgba(3, 8, 18, 0.62)';
        ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
        ctx.fillStyle = '#22d3ee';
        ctx.font = 'bold 15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ORBITAL SHUTTLE CLEARANCE', ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 8);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`FIRST HAIL IN ${countdown.toFixed(1)}s`, ARENA_WIDTH / 2, ARENA_HEIGHT / 2 + 14);
      }

      ctx.restore();

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.08) {
        hudSyncAccum = 0;
        setHud({
          timeLeft: Math.max(0, Math.ceil((EXAM_DURATION_SECONDS - elapsed) * 10) / 10),
          fares: faresCompleted,
          hull,
          phase: missionPhase,
          targetPadId: LANDING_PADS[targetPadIndex].id,
          tooFast: tooFastAtPad,
          boostActive: boostTimer > 0,
          dockPct: Math.min(100, Math.round((dockHold / DOCK_HOLD_REQUIRED) * 100)),
        });
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  const progressPct = Math.round(((hud.fares + (hud.phase === 'DROPOFF' ? 0.5 : 0)) / TARGET_FARES) * 100);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Unobtrusive Top Telemetry Header */}
      <div className="w-full max-w-[400px] rounded-[10px] bg-[#051120] border border-cyan-500/35 px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-1.5">
          <Users className={`w-3.5 h-3.5 ${hud.phase === 'DROPOFF' ? 'text-emerald-400' : 'text-cyan-400'}`} />
          <span className="text-zinc-400">FARES</span>
          <span className="font-bold text-zinc-100">
            {hud.fares}/{TARGET_FARES}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Navigation className={`w-3.5 h-3.5 ${hud.tooFast ? 'text-amber-400' : hud.phase === 'DROPOFF' ? 'text-emerald-400' : 'text-cyan-400'}`} />
          <span className={hud.tooFast ? 'text-amber-300 font-bold' : hud.phase === 'DROPOFF' ? 'text-emerald-300 font-semibold' : 'text-cyan-200 font-semibold'}>
            {hud.tooFast ? 'BRAKE!' : `${hud.phase === 'PICKUP' ? 'PICKUP' : 'DROP'} PAD ${hud.targetPadId}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 ${hud.timeLeft <= 10 ? 'text-rose-400 font-bold' : 'text-zinc-100 font-semibold'}`}>
            <Timer className="w-3.5 h-3.5 text-cyan-400" />
            {hud.timeLeft.toFixed(1)}s
          </span>
          <span className="inline-flex items-center gap-1 text-zinc-300">
            <Shield className="w-3.5 h-3.5 text-cyan-400" />
            {hud.hull}/{MAX_HULL}
          </span>
        </div>
      </div>

      {/* Fare Completion Bar */}
      <div className="w-full max-w-[400px] h-1.5 rounded bg-[#081220] border border-cyan-500/25 overflow-hidden">
        <div
          className={`h-full transition-[width] duration-100 ${
            hud.phase === 'DROPOFF' ? 'bg-emerald-400' : 'bg-cyan-400'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* 400x400 Orbital Concourse Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full max-w-[400px] aspect-square rounded-[12px] border border-cyan-400/45 shadow-[0_0_24px_rgba(6,182,212,0.18)] touch-none cursor-crosshair select-none"
      />

      <div className="text-[11px] text-cyan-200/75 text-center max-w-[400px]">
        Steer with <span className="font-mono text-cyan-300">WASD / Arrows</span> (hold <span className="font-mono text-amber-300">Space</span> to brake) or drag cursor. Slow down inside highlighted pads to board &amp; deliver <span className="font-mono text-emerald-300">4 fares</span> while dodging cross-traffic.
      </div>
    </div>
  );
};
