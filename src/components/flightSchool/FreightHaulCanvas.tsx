import React, { useEffect, useRef, useState } from 'react';
import { Flame, Package, Shield, Timer } from 'lucide-react';
import { FlightExamResult } from '../../types/game';
import { soundFX } from '../../utils/sound';

interface FreightHaulCanvasProps {
  onComplete: (result: FlightExamResult) => void;
}

interface CorridorRock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  spin: number;
  vertices: number[];
}

interface SolarFlareBand {
  y: number;
  height: number;
  warnTimer: number;
  activeTimer: number;
}

interface StabilizerBuoy {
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
const EXAM_DURATION_SECONDS = 50;
const TARGET_GATES = 3;
const MAX_HULL = 3;

const DELIVERY_GATES = [
  { label: 'GATE 1', x: 332, y: 68, radius: 28 },
  { label: 'GATE 2', x: 68, y: 68, radius: 28 },
  { label: 'GATE 3', x: 332, y: 332, radius: 28 },
];

function createRockVerts(count = 8): number[] {
  const verts: number[] = [];
  for (let i = 0; i < count; i++) {
    verts.push(0.76 + Math.random() * 0.36);
  }
  return verts;
}

export const FreightHaulCanvas: React.FC<FreightHaulCanvasProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [hud, setHud] = useState({
    timeLeft: EXAM_DURATION_SECONDS,
    gatesCleared: 0,
    hull: MAX_HULL,
    flareStatus: 'CLEAR' as 'CLEAR' | 'WARNING' | 'ERUPTION',
    boostActive: false,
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
    let gatesCleared = 0;
    let hull = MAX_HULL;
    let invulnTimer = 0;
    let shakeTimer = 0;
    let boostTimer = 0;
    let gateHoldTimer = 0;

    // Heavy freighter + articulated towed cargo pod
    const player = {
      x: 68,
      y: 332,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 4,
      radius: 12,
    };

    const pod = {
      x: 46,
      y: 350,
      vx: 0,
      vy: 0,
      radius: 8,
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
      speed: 8 + Math.random() * 20,
      size: 0.8 + Math.random() * 1.4,
      alpha: 0.2 + Math.random() * 0.5,
    }));

    // Corridor rocks patrol mid-band [115..285] vertically so corner gates remain clear
    const rocks: CorridorRock[] = [
      { x: 130, y: 150, vx: 38, vy: 18, radius: 15, angle: 0, spin: 0.9, vertices: createRockVerts(9) },
      { x: 270, y: 175, vx: -42, vy: -16, radius: 17, angle: 1, spin: -0.7, vertices: createRockVerts(9) },
      { x: 200, y: 215, vx: 48, vy: 14, radius: 14, angle: 2, spin: 1.1, vertices: createRockVerts(8) },
      { x: 145, y: 260, vx: -34, vy: 22, radius: 16, angle: 3, spin: -0.8, vertices: createRockVerts(9) },
      { x: 285, y: 245, vx: 32, vy: -24, radius: 14, angle: 4, spin: 1.0, vertices: createRockVerts(8) },
    ];

    let activeFlare: SolarFlareBand | null = null;
    let flareCooldown = 3.8;

    const buoys: StabilizerBuoy[] = [];
    let buoyTimer = 2.6;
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
        const spd = (26 + Math.random() * 100) * speedScale;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          color,
          size: 1.6 + Math.random() * 2.4,
        });
      }
    };

    const finishExam = (passed: boolean, failReason?: string) => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(animId);
      const roundedTime = Math.min(EXAM_DURATION_SECONDS, Math.round(elapsed * 10) / 10);
      const timeBonus = passed ? Math.max(0, Math.round((EXAM_DURATION_SECONDS - elapsed) * 0.7)) : 0;
      const hullBonus = passed ? hull * 6 : 0;
      const score = passed
        ? Math.min(100, Math.max(82, 74 + timeBonus + hullBonus))
        : Math.min(79, Math.round((gatesCleared / TARGET_GATES) * 70 + hull * 3));

      onCompleteRef.current({
        passed,
        score,
        gatesCleared,
        targetGates: TARGET_GATES,
        timeElapsed: roundedTime,
        hullRemaining: hull,
        maxHull: MAX_HULL,
        failReason,
        summary: passed
          ? `All ${TARGET_GATES}/${TARGET_GATES} hazardous cargo gates cleared in ${roundedTime}s with ${hull}/${MAX_HULL} hull containment intact.`
          : failReason === 'hull'
          ? `Cargo containment breached after clearing ${gatesCleared}/${TARGET_GATES} gates (${roundedTime}s elapsed).`
          : `Haul window expired with ${gatesCleared}/${TARGET_GATES} delivery gates cleared.`,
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

    const damageFreighter = (label: string) => {
      if (invulnTimer > 0) return;
      hull = Math.max(0, hull - 1);
      invulnTimer = 1.35;
      shakeTimer = 0.28;
      soundFX.playAlert();
      spawnParticles(player.x, player.y, '#f43f5e', 18, 1.3);
      spawnParticles(pod.x, pod.y, '#fbbf24', 10, 1.0);
      popups.push({
        x: player.x,
        y: player.y - 18,
        text: label,
        color: '#fb7185',
        life: 0.95,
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

      if (countdown > 0) {
        countdown = Math.max(0, countdown - dt);
      } else {
        elapsed += dt;
        if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
        if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
        if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);

        // 1. Heavy Freighter Inertia Physics
        const maxSpeed = boostTimer > 0 ? 250 : 192;
        const accelRate = boostTimer > 0 ? 7.8 : 4.8; // heavier inertia than fighter/shuttle
        if (controlMode === 'pointer' && pointerTarget) {
          const dx = pointerTarget.x - player.x;
          const dy = pointerTarget.y - player.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            const desiredSpd = Math.min(maxSpeed, dist * 4.5);
            player.vx += ((dx / dist) * desiredSpd - player.vx) * Math.min(1, dt * accelRate);
            player.vy += ((dy / dist) * desiredSpd - player.vy) * Math.min(1, dt * accelRate);
          } else {
            player.vx *= Math.pow(0.04, dt);
            player.vy *= Math.pow(0.04, dt);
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
            player.vx += ((ax / len) * maxSpeed - player.vx) * Math.min(1, dt * accelRate);
            player.vy += ((ay / len) * maxSpeed - player.vy) * Math.min(1, dt * accelRate);
          } else {
            // Heavy drift unless holding Space retro-brake
            const damp = keys.brake ? 0.008 : 0.28;
            player.vx *= Math.pow(damp, dt);
            player.vy *= Math.pow(damp, dt);
          }
        }

        player.x = Math.max(player.radius + 8, Math.min(ARENA_WIDTH - player.radius - 8, player.x + player.vx * dt));
        player.y = Math.max(player.radius + 8, Math.min(ARENA_HEIGHT - player.radius - 8, player.y + player.vy * dt));
        if (Math.hypot(player.vx, player.vy) > 14) {
          player.angle = Math.atan2(player.vy, player.vx);
        }

        // 2. Towed Articulated Cargo Pod (spring-tether physics)
        const tetherRest = 24;
        const dxPod = player.x - pod.x;
        const dyPod = player.y - pod.y;
        const podDist = Math.hypot(dxPod, dyPod) || 1;
        if (podDist > tetherRest) {
          const pull = (podDist - tetherRest) * 14;
          pod.vx += (dxPod / podDist) * pull * dt * 10;
          pod.vy += (dyPod / podDist) * pull * dt * 10;
        }
        pod.vx *= Math.pow(0.08, dt);
        pod.vy *= Math.pow(0.08, dt);
        pod.x = Math.max(pod.radius + 6, Math.min(ARENA_WIDTH - pod.radius - 6, pod.x + pod.vx * dt));
        pod.y = Math.max(pod.radius + 6, Math.min(ARENA_HEIGHT - pod.radius - 6, pod.y + pod.vy * dt));

        // 3. Solar Flare Warning & Eruption Band
        if (!activeFlare) {
          flareCooldown -= dt;
          if (flareCooldown <= 0) {
            const bandCenters = [148, 200, 252];
            activeFlare = {
              y: bandCenters[Math.floor(Math.random() * bandCenters.length)],
              height: 66,
              warnTimer: 1.9,
              activeTimer: 1.05,
            };
          }
        } else if (activeFlare.warnTimer > 0) {
          activeFlare.warnTimer = Math.max(0, activeFlare.warnTimer - dt);
        } else {
          activeFlare.activeTimer -= dt;
          const topY = activeFlare.y - activeFlare.height / 2;
          const botY = activeFlare.y + activeFlare.height / 2;
          const shipInFlare = player.y + player.radius - 2 > topY && player.y - player.radius + 2 < botY;
          const podInFlare = pod.y + pod.radius - 2 > topY && pod.y - pod.radius + 2 < botY;
          if (shipInFlare || podInFlare) {
            damageFreighter('SOLAR FLARE');
            if (finished) return;
          }
          if (activeFlare.activeTimer <= 0) {
            activeFlare = null;
            flareCooldown = 5.2 + Math.random() * 1.5;
          }
        }

        // 4. Containment Stabilizer Buoys
        buoyTimer -= dt;
        if (buoyTimer <= 0 && buoys.length < 2) {
          buoyTimer = 4.8 + Math.random() * 2.2;
          buoys.push({
            x: 70 + Math.random() * (ARENA_WIDTH - 140),
            y: 115 + Math.random() * 170,
            radius: 10,
            pulse: 0,
            ttl: 9.0,
          });
        }
        for (let i = buoys.length - 1; i >= 0; i--) {
          const b = buoys[i];
          b.pulse += dt * 4.5;
          b.ttl -= dt;
          if (b.ttl <= 0) {
            buoys.splice(i, 1);
            continue;
          }
          if (Math.hypot(b.x - player.x, b.y - player.y) < b.radius + player.radius + 3) {
            boostTimer = 3.2;
            soundFX.playSuccess();
            spawnParticles(b.x, b.y, '#34d399', 14, 1.0);
            popups.push({
              x: b.x,
              y: b.y - 12,
              text: 'STABILIZER · TORQUE BOOST',
              color: '#34d399',
              life: 0.9,
            });
            buoys.splice(i, 1);
          }
        }

        // 5. Corridor Asteroid Obstacles
        for (const rock of rocks) {
          rock.x += rock.vx * dt;
          rock.y += rock.vy * dt;
          rock.angle += rock.spin * dt;

          if (rock.x < rock.radius + 16 || rock.x > ARENA_WIDTH - rock.radius - 16) {
            rock.vx *= -1;
            rock.x = Math.max(rock.radius + 16, Math.min(ARENA_WIDTH - rock.radius - 16, rock.x));
          }
          if (rock.y < 115 || rock.y > 285) {
            rock.vy *= -1;
            rock.y = Math.max(115, Math.min(285, rock.y));
          }

          const hitShip = Math.hypot(rock.x - player.x, rock.y - player.y) < rock.radius + player.radius - 2;
          const hitPod = Math.hypot(rock.x - pod.x, rock.y - pod.y) < rock.radius + pod.radius - 1;
          if (hitShip || hitPod) {
            damageFreighter(hitPod && !hitShip ? 'CARGO POD HIT' : 'ASTEROID IMPACT');
            if (finished) return;
          }
        }

        // 6. Delivery Gate Arrival Check
        const activeGate = DELIVERY_GATES[Math.min(gatesCleared, DELIVERY_GATES.length - 1)];
        const distGate = Math.hypot(player.x - activeGate.x, player.y - activeGate.y);
        if (distGate <= activeGate.radius) {
          gateHoldTimer += dt;
          if (gateHoldTimer >= 0.16) {
            gateHoldTimer = 0;
            gatesCleared += 1;
            soundFX.playSuccess();
            spawnParticles(activeGate.x, activeGate.y, '#34d399', 24, 1.25);
            popups.push({
              x: activeGate.x,
              y: activeGate.y - 20,
              text: `${activeGate.label} CLEARED!`,
              color: '#34d399',
              life: 1.05,
            });
            if (gatesCleared >= TARGET_GATES) {
              finishExam(true);
              return;
            }
          }
        } else {
          gateHoldTimer = Math.max(0, gateHoldTimer - dt * 2);
        }

        // 7. Timer Expiry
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

      // Render Canvas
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

      // Hazardous Corridor Boundary Guides
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 108);
      ctx.lineTo(ARENA_WIDTH, 108);
      ctx.moveTo(0, 292);
      ctx.lineTo(ARENA_WIDTH, 292);
      ctx.stroke();
      ctx.restore();

      // Solar Flare Warning / Active Band
      if (activeFlare) {
        const topY = activeFlare.y - activeFlare.height / 2;
        if (activeFlare.warnTimer > 0) {
          const blink = 0.3 + 0.35 * Math.sin(now * 0.02);
          ctx.fillStyle = `rgba(245, 158, 11, ${blink * 0.35})`;
          ctx.fillRect(0, topY, ARENA_WIDTH, activeFlare.height);
          ctx.strokeStyle = `rgba(251, 191, 36, ${0.4 + blink})`;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(0, topY, ARENA_WIDTH, activeFlare.height);
          ctx.fillStyle = '#fbbf24';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`SOLAR FLARE WARNING · ${activeFlare.warnTimer.toFixed(1)}s`, ARENA_WIDTH / 2, activeFlare.y + 3);
        } else {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.36)';
          ctx.fillRect(0, topY, ARENA_WIDTH, activeFlare.height);
          ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
          ctx.fillRect(0, topY + 12, ARENA_WIDTH, activeFlare.height - 24);
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 2;
          ctx.strokeRect(0, topY, ARENA_WIDTH, activeFlare.height);
        }
      }

      // Draw Delivery Gates
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
      DELIVERY_GATES.forEach((gate, idx) => {
        const isCleared = idx < gatesCleared;
        const isCurrent = idx === gatesCleared;

        ctx.save();
        ctx.translate(gate.x, gate.y);
        ctx.beginPath();
        ctx.arc(0, 0, gate.radius, 0, Math.PI * 2);
        ctx.fillStyle = isCurrent
          ? 'rgba(52, 211, 153, 0.14)'
          : isCleared
          ? 'rgba(34, 211, 238, 0.06)'
          : 'rgba(15, 23, 42, 0.65)';
        ctx.strokeStyle = isCurrent
          ? '#34d399'
          : isCleared
          ? 'rgba(34, 211, 238, 0.4)'
          : 'rgba(100, 116, 139, 0.3)';
        ctx.lineWidth = isCurrent ? 2.2 : 1;
        ctx.fill();
        ctx.stroke();

        if (isCurrent) {
          ctx.beginPath();
          ctx.arc(0, 0, gate.radius + 4 + pulse * 5, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(52, 211, 153, ${0.65 - pulse * 0.35})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        ctx.fillStyle = isCurrent ? '#ecfdf5' : isCleared ? '#67e8f9' : '#64748b';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isCleared ? 'DONE' : `G${idx + 1}`, 0, isCurrent ? -4 : 0);
        if (isCurrent) {
          ctx.fillStyle = '#6ee7b7';
          ctx.font = 'bold 8px monospace';
          ctx.fillText('DELIVER', 0, 8);
        }
        ctx.restore();
      });

      // Direction arrow toward current gate
      const currentGate = DELIVERY_GATES[Math.min(gatesCleared, DELIVERY_GATES.length - 1)];
      const angGate = Math.atan2(currentGate.y - player.y, currentGate.x - player.x);
      if (Math.hypot(currentGate.x - player.x, currentGate.y - player.y) > 40) {
        ctx.save();
        ctx.translate(player.x + Math.cos(angGate) * 22, player.y + Math.sin(angGate) * 22);
        ctx.rotate(angGate);
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fillStyle = '#34d399';
        ctx.fill();
        ctx.restore();
      }

      // Draw Stabilizer Buoys
      for (const b of buoys) {
        const glow = 0.65 + Math.sin(b.pulse) * 0.25;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.pulse * 0.45);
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

      // Draw Corridor Asteroids
      for (const rock of rocks) {
        ctx.save();
        ctx.translate(rock.x, rock.y);
        ctx.rotate(rock.angle);
        ctx.beginPath();
        for (let i = 0; i < rock.vertices.length; i++) {
          const ang = (i / rock.vertices.length) * Math.PI * 2;
          const r = rock.radius * rock.vertices[i];
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw Tow Cable + Volatile Cargo Pod
      const blinkHide = invulnTimer > 0 && Math.floor(invulnTimer * 14) % 2 === 0;
      if (!blinkHide) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(pod.x, pod.y);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Cargo Pod (amber hex/box)
        ctx.translate(pod.x, pod.y);
        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-pod.radius, -pod.radius, pod.radius * 2, pod.radius * 2);
        ctx.strokeRect(-pod.radius, -pod.radius, pod.radius * 2, pod.radius * 2);
        ctx.restore();

        // Draw Heavy Freighter Rig
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(8, -9);
        ctx.lineTo(-12, -9);
        ctx.lineTo(-12, 9);
        ctx.lineTo(8, 9);
        ctx.closePath();
        ctx.fillStyle = boostTimer > 0 ? '#34d399' : '#f59e0b';
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1.6;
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

      // Countdown Overlay
      if (countdown > 0) {
        ctx.fillStyle = 'rgba(3, 8, 18, 0.62)';
        ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('VOLATILE CARGO TETHERED', ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 8);
        ctx.fillStyle = '#22d3ee';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`CORRIDOR LAUNCH IN ${countdown.toFixed(1)}s`, ARENA_WIDTH / 2, ARENA_HEIGHT / 2 + 14);
      }

      ctx.restore();

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.08) {
        hudSyncAccum = 0;
        const flareStatus = activeFlare
          ? activeFlare.warnTimer > 0
            ? 'WARNING'
            : 'ERUPTION'
          : 'CLEAR';
        setHud({
          timeLeft: Math.max(0, Math.ceil((EXAM_DURATION_SECONDS - elapsed) * 10) / 10),
          gatesCleared,
          hull,
          flareStatus,
          boostActive: boostTimer > 0,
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

  const progressPct = Math.round((hud.gatesCleared / TARGET_GATES) * 100);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Unobtrusive Top Telemetry Header */}
      <div className="w-full max-w-[400px] rounded-[10px] bg-[#051120] border border-cyan-500/35 px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-1.5">
          <Package className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-zinc-400">GATES</span>
          <span className="font-bold text-zinc-100">
            {hud.gatesCleared}/{TARGET_GATES}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Flame
            className={`w-3.5 h-3.5 ${
              hud.flareStatus === 'ERUPTION'
                ? 'text-rose-400'
                : hud.flareStatus === 'WARNING'
                ? 'text-amber-400'
                : 'text-emerald-400'
            }`}
          />
          <span
            className={
              hud.flareStatus === 'ERUPTION'
                ? 'text-rose-300 font-bold'
                : hud.flareStatus === 'WARNING'
                ? 'text-amber-300 font-bold'
                : 'text-emerald-300 font-semibold'
            }
          >
            {hud.flareStatus === 'ERUPTION'
              ? 'FLARE ACTIVE!'
              : hud.flareStatus === 'WARNING'
              ? 'FLARE WARN'
              : hud.boostActive
              ? 'TORQUE BOOST'
              : 'CORRIDOR OK'}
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

      {/* Gate Delivery Progress Strip */}
      <div className="w-full max-w-[400px] h-1.5 rounded bg-[#081220] border border-cyan-500/25 overflow-hidden">
        <div
          className="h-full bg-amber-400 transition-[width] duration-100"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* 400x400 Hazardous Cargo Corridor Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full max-w-[400px] aspect-square rounded-[12px] border border-cyan-400/45 shadow-[0_0_24px_rgba(6,182,212,0.18)] touch-none cursor-crosshair select-none"
      />

      <div className="text-[11px] text-cyan-200/75 text-center max-w-[400px]">
        Steer your heavy rig with <span className="font-mono text-cyan-300">WASD / Arrows</span> (hold <span className="font-mono text-amber-300">Space</span> for retro-brake) or cursor drag. Thread asteroid gaps, clear <span className="font-mono text-emerald-300">Gates G1–G3</span>, and keep ship &amp; tethered pod out of erupting <span className="font-mono text-rose-300">Solar Flares</span>.
      </div>
    </div>
  );
};
