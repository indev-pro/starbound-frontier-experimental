import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Shield, Timer, Zap } from 'lucide-react';
import { FlightExamResult } from '../../types/game';
import { soundFX } from '../../utils/sound';

interface BountyPursuitCanvasProps {
  onComplete: (result: FlightExamResult) => void;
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
}

interface ShockMine {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  ttl: number;
  maxTtl: number;
  armTimer: number;
}

interface BoostCell {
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
const EXAM_DURATION_SECONDS = 35;
const LOCK_RADIUS = 96;
const DECAY_RADIUS = 165;
const MAX_HULL = 3;

function createAsteroidVerts(count = 8): number[] {
  const verts: number[] = [];
  for (let i = 0; i < count; i++) {
    verts.push(0.75 + Math.random() * 0.38);
  }
  return verts;
}

export const BountyPursuitCanvas: React.FC<BountyPursuitCanvasProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [hud, setHud] = useState({
    timeLeft: EXAM_DURATION_SECONDS,
    lockPct: 0,
    hull: MAX_HULL,
    inRange: false,
    boostActive: false,
    countdown: 1.2,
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
    let lockProgress = 0;
    let peakLockPct = 0;
    let hull = MAX_HULL;
    let invulnTimer = 0;
    let shakeTimer = 0;
    let boostTimer = 0;
    let lockSoundTick = 0;

    const player = {
      x: ARENA_WIDTH * 0.5,
      y: ARENA_HEIGHT - 64,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      radius: 11,
    };

    const fugitive = {
      x: ARENA_WIDTH * 0.5,
      y: 84,
      vx: 115,
      vy: 55,
      angle: 0,
      radius: 12,
      jukeTimer: 2.2,
      jukeFlash: 0,
      mineTimer: 2.8,
      wanderAngle: Math.random() * Math.PI * 2,
    };

    const keys = {
      up: false,
      down: false,
      left: false,
      right: false,
    };

    let pointerTarget: { x: number; y: number } | null = null;
    let controlMode: 'keyboard' | 'pointer' = 'keyboard';

    const stars: StarDot[] = Array.from({ length: 56 }, () => ({
      x: Math.random() * ARENA_WIDTH,
      y: Math.random() * ARENA_HEIGHT,
      speed: 14 + Math.random() * 34,
      size: 0.8 + Math.random() * 1.4,
      alpha: 0.2 + Math.random() * 0.6,
    }));

    const asteroids: Asteroid[] = Array.from({ length: 6 }, (_, idx) => {
      const angle = (idx / 6) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 85 + Math.random() * 80;
      const radius = 14 + Math.random() * 9;
      return {
        x: Math.max(40, Math.min(ARENA_WIDTH - 40, ARENA_WIDTH / 2 + Math.cos(angle) * dist)),
        y: Math.max(40, Math.min(ARENA_HEIGHT - 40, ARENA_HEIGHT / 2 + Math.sin(angle) * dist * 0.7)),
        vx: (Math.random() - 0.5) * 44,
        vy: (Math.random() - 0.5) * 44,
        radius,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.4,
        vertices: createAsteroidVerts(9),
      };
    });

    const mines: ShockMine[] = [];
    const boostCells: BoostCell[] = [];
    const particles: Particle[] = [];
    const popups: FloatingPopup[] = [];
    let spawnCellTimer = 2.5;

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      speedScale = 1
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (32 + Math.random() * 115) * speedScale;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          color,
          size: 1.5 + Math.random() * 2.4,
        });
      }
    };

    const finishExam = (passed: boolean, failReason?: string) => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(animId);
      const roundedTime = Math.min(EXAM_DURATION_SECONDS, Math.round(elapsed * 10) / 10);
      const finalLock = passed ? 100 : Math.round(peakLockPct);
      const speedBonus = passed ? Math.max(0, Math.round((EXAM_DURATION_SECONDS - elapsed) * 4)) : 0;
      const hullBonus = passed ? hull * 12 : 0;
      const score = Math.min(100, Math.round(finalLock * 0.75 + speedBonus * 0.35 + hullBonus * 0.35));

      onCompleteRef.current({
        passed,
        score: passed ? Math.max(82, score) : Math.min(79, Math.round(finalLock * 0.75)),
        peakLockPct: finalLock,
        timeElapsed: roundedTime,
        hullRemaining: hull,
        maxHull: MAX_HULL,
        failReason,
        summary: passed
          ? `Fugitive transponder locked at 100% in ${roundedTime}s with ${hull}/${MAX_HULL} hull intact.`
          : failReason === 'hull'
          ? `Interceptor hull breached after ${roundedTime}s (Peak lock: ${finalLock}%).`
          : `Fugitive broke scanner contact into hyperspace after ${EXAM_DURATION_SECONDS}s (Peak lock: ${finalLock}%).`,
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

    const damagePlayer = (reasonLabel: string) => {
      if (invulnTimer > 0) return;
      hull = Math.max(0, hull - 1);
      invulnTimer = 1.25;
      shakeTimer = 0.25;
      soundFX.playAlert();
      spawnParticles(player.x, player.y, '#f43f5e', 18, 1.3);
      popups.push({
        x: player.x,
        y: player.y - 16,
        text: reasonLabel,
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

      // Ambient stars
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
        if (fugitive.jukeFlash > 0) fugitive.jukeFlash = Math.max(0, fugitive.jukeFlash - dt);

        // 1. Move Player Interceptor
        const maxSpeed = boostTimer > 0 ? 310 : 238;
        if (controlMode === 'pointer' && pointerTarget) {
          const dx = pointerTarget.x - player.x;
          const dy = pointerTarget.y - player.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 4) {
            const desiredSpd = Math.min(maxSpeed, dist * 7.5);
            player.vx += ((dx / dist) * desiredSpd - player.vx) * Math.min(1, dt * 13);
            player.vy += ((dy / dist) * desiredSpd - player.vy) * Math.min(1, dt * 13);
          } else {
            player.vx *= 0.8;
            player.vy *= 0.8;
          }
        } else {
          let ax = 0;
          let ay = 0;
          if (keys.left) ax -= 1;
          if (keys.right) ax += 1;
          if (keys.up) ay -= 1;
          if (keys.down) ay += 1;
          if (ax !== 0 || ay !== 0) {
            const len = Math.hypot(ax, ay);
            player.vx += ((ax / len) * maxSpeed - player.vx) * Math.min(1, dt * 11);
            player.vy += ((ay / len) * maxSpeed - player.vy) * Math.min(1, dt * 11);
          } else {
            player.vx *= Math.pow(0.06, dt);
            player.vy *= Math.pow(0.06, dt);
          }
        }

        player.x = Math.max(player.radius + 8, Math.min(ARENA_WIDTH - player.radius - 8, player.x + player.vx * dt));
        player.y = Math.max(player.radius + 8, Math.min(ARENA_HEIGHT - player.radius - 8, player.y + player.vy * dt));
        if (Math.hypot(player.vx, player.vy) > 18) {
          player.angle = Math.atan2(player.vy, player.vx);
        }

        // 2. Move Fugitive Target (Cat & Mouse AI)
        const toPlayerX = player.x - fugitive.x;
        const toPlayerY = player.y - fugitive.y;
        const distToPlayer = Math.hypot(toPlayerX, toPlayerY);

        fugitive.wanderAngle += (Math.random() - 0.5) * 3.1 * dt;
        let desiredVx = Math.cos(fugitive.wanderAngle) * 145;
        let desiredVy = Math.sin(fugitive.wanderAngle) * 145;

        // Evade strongly when interceptor closes inside 145px
        if (distToPlayer < 150 && distToPlayer > 1) {
          const awayX = -toPlayerX / distToPlayer;
          const awayY = -toPlayerY / distToPlayer;
          // Add slight tangential swirl so fugitive cuts corners rather than hugging edges blindly
          const swirlX = -awayY * 0.45;
          const swirlY = awayX * 0.45;
          const escapeSpeed = distToPlayer < 90 ? 198 : 168;
          desiredVx = (awayX + swirlX) * escapeSpeed;
          desiredVy = (awayY + swirlY) * escapeSpeed;
        }

        // Repel away from arena edges cleanly
        const edgeMargin = 48;
        if (fugitive.x < edgeMargin) desiredVx += 180;
        if (fugitive.x > ARENA_WIDTH - edgeMargin) desiredVx -= 180;
        if (fugitive.y < edgeMargin) desiredVy += 180;
        if (fugitive.y > ARENA_HEIGHT - edgeMargin) desiredVy -= 180;

        // Periodic juke burst
        fugitive.jukeTimer -= dt;
        if (fugitive.jukeTimer <= 0) {
          fugitive.jukeTimer = 2.4 + Math.random() * 1.6;
          fugitive.jukeFlash = 0.45;
          const perpAng = Math.atan2(toPlayerY, toPlayerX) + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
          fugitive.vx = Math.cos(perpAng) * 235;
          fugitive.vy = Math.sin(perpAng) * 235;
          spawnParticles(fugitive.x, fugitive.y, '#fb923c', 8, 0.9);
        }

        fugitive.vx += (desiredVx - fugitive.vx) * Math.min(1, dt * 4.2);
        fugitive.vy += (desiredVy - fugitive.vy) * Math.min(1, dt * 4.2);

        const maxFugSpeed = 205;
        const fSpd = Math.hypot(fugitive.vx, fugitive.vy);
        if (fSpd > maxFugSpeed) {
          fugitive.vx = (fugitive.vx / fSpd) * maxFugSpeed;
          fugitive.vy = (fugitive.vy / fSpd) * maxFugSpeed;
        }

        fugitive.x += fugitive.vx * dt;
        fugitive.y += fugitive.vy * dt;
        if (fugitive.x < 18 || fugitive.x > ARENA_WIDTH - 18) {
          fugitive.vx *= -0.9;
          fugitive.x = Math.max(18, Math.min(ARENA_WIDTH - 18, fugitive.x));
        }
        if (fugitive.y < 18 || fugitive.y > ARENA_HEIGHT - 18) {
          fugitive.vy *= -0.9;
          fugitive.y = Math.max(18, Math.min(ARENA_HEIGHT - 18, fugitive.y));
        }
        fugitive.angle = Math.atan2(fugitive.vy, fugitive.vx);

        // Drop shock mines periodically behind fugitive
        fugitive.mineTimer -= dt;
        if (fugitive.mineTimer <= 0 && mines.length < 5) {
          fugitive.mineTimer = 3.1 + Math.random() * 1.4;
          mines.push({
            x: fugitive.x,
            y: fugitive.y,
            vx: (Math.random() - 0.5) * 14,
            vy: (Math.random() - 0.5) * 14,
            radius: 7,
            ttl: 5.5,
            maxTtl: 5.5,
            armTimer: 0.75,
          });
        }

        // 3. Scanner Lock-On Accumulation
        const inRange = distToPlayer <= LOCK_RADIUS;
        if (inRange) {
          const lockRate = boostTimer > 0 ? 31 : 25;
          lockProgress = Math.min(100, lockProgress + lockRate * dt);
          peakLockPct = Math.max(peakLockPct, lockProgress);
          lockSoundTick -= dt;
          if (lockSoundTick <= 0) {
            lockSoundTick = 0.42;
            soundFX.playClick();
          }
          if (lockProgress >= 100) {
            spawnParticles(fugitive.x, fugitive.y, '#22d3ee', 26, 1.4);
            soundFX.playSuccess();
            finishExam(true);
            return;
          }
        } else if (distToPlayer > DECAY_RADIUS && lockProgress > 0) {
          lockProgress = Math.max(0, lockProgress - 3.8 * dt);
        }

        // 4. Boost / Sensor Overclock Cells
        spawnCellTimer -= dt;
        if (spawnCellTimer <= 0 && boostCells.length < 2) {
          spawnCellTimer = 4.5 + Math.random() * 2.2;
          boostCells.push({
            x: 36 + Math.random() * (ARENA_WIDTH - 72),
            y: 36 + Math.random() * (ARENA_HEIGHT - 72),
            radius: 10,
            pulse: 0,
            ttl: 9.0,
          });
        }

        for (let i = boostCells.length - 1; i >= 0; i--) {
          const cell = boostCells[i];
          cell.pulse += dt * 4.5;
          cell.ttl -= dt;
          if (cell.ttl <= 0) {
            boostCells.splice(i, 1);
            continue;
          }
          if (Math.hypot(cell.x - player.x, cell.y - player.y) < cell.radius + player.radius + 3) {
            boostTimer = 2.6;
            lockProgress = Math.min(100, lockProgress + 12);
            peakLockPct = Math.max(peakLockPct, lockProgress);
            soundFX.playSuccess();
            spawnParticles(cell.x, cell.y, '#34d399', 14, 1.0);
            popups.push({
              x: cell.x,
              y: cell.y - 10,
              text: '+12% LOCK · BOOST',
              color: '#34d399',
              life: 0.85,
            });
            boostCells.splice(i, 1);
            if (lockProgress >= 100) {
              finishExam(true);
              return;
            }
          }
        }

        // 5. Update & Collide Asteroids
        for (const rock of asteroids) {
          rock.x += rock.vx * dt;
          rock.y += rock.vy * dt;
          rock.angle += rock.spin * dt;
          if (rock.x < rock.radius + 6 || rock.x > ARENA_WIDTH - rock.radius - 6) {
            rock.vx *= -1;
            rock.x = Math.max(rock.radius + 6, Math.min(ARENA_WIDTH - rock.radius - 6, rock.x));
          }
          if (rock.y < rock.radius + 6 || rock.y > ARENA_HEIGHT - rock.radius - 6) {
            rock.vy *= -1;
            rock.y = Math.max(rock.radius + 6, Math.min(ARENA_HEIGHT - rock.radius - 6, rock.y));
          }

          if (Math.hypot(rock.x - player.x, rock.y - player.y) < rock.radius + player.radius - 2) {
            damagePlayer('ASTEROID IMPACT');
            if (finished) return;
          }
        }

        // 6. Update & Collide Mines
        for (let i = mines.length - 1; i >= 0; i--) {
          const m = mines[i];
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.ttl -= dt;
          if (m.armTimer > 0) m.armTimer = Math.max(0, m.armTimer - dt);
          if (m.ttl <= 0) {
            mines.splice(i, 1);
            continue;
          }
          if (m.armTimer <= 0 && Math.hypot(m.x - player.x, m.y - player.y) < m.radius + player.radius + 1) {
            mines.splice(i, 1);
            damagePlayer('SHOCK MINE');
            if (finished) return;
          }
        }

        // Check Time Expiration
        if (elapsed >= EXAM_DURATION_SECONDS) {
          soundFX.playAlert();
          finishExam(false, 'timeout');
          return;
        }
      }

      // Particles & Popups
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

      // Background
      ctx.fillStyle = '#030812';
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

      // Tactical grid
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.06)';
      ctx.lineWidth = 1;
      for (let x = 40; x < ARENA_WIDTH; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, ARENA_HEIGHT);
        ctx.stroke();
      }
      for (let y = 40; y < ARENA_HEIGHT; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(ARENA_WIDTH, y);
        ctx.stroke();
      }

      // Stars
      for (const s of stars) {
        ctx.fillStyle = `rgba(186, 230, 253, ${s.alpha})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }

      // Lock Radius Halo around Player
      const distNow = Math.hypot(fugitive.x - player.x, fugitive.y - player.y);
      const lockedNow = distNow <= LOCK_RADIUS;
      ctx.save();
      ctx.beginPath();
      ctx.arc(player.x, player.y, LOCK_RADIUS, 0, Math.PI * 2);
      ctx.strokeStyle = lockedNow ? 'rgba(34, 211, 238, 0.65)' : 'rgba(34, 211, 238, 0.22)';
      ctx.lineWidth = lockedNow ? 1.8 : 1;
      ctx.setLineDash(lockedNow ? [] : [5, 5]);
      ctx.stroke();
      if (lockedNow) {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.07)';
        ctx.fill();
      }
      ctx.restore();

      // Tether line while locking
      if (lockedNow) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(fugitive.x, fugitive.y);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Boost Cells
      for (const cell of boostCells) {
        const glow = 0.65 + Math.sin(cell.pulse) * 0.25;
        ctx.save();
        ctx.translate(cell.x, cell.y);
        ctx.rotate(cell.pulse * 0.4);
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

      // Draw Shock Mines
      for (const m of mines) {
        const armed = m.armTimer <= 0;
        const alpha = Math.min(1, m.ttl * 0.7);
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.beginPath();
        ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
        ctx.fillStyle = armed ? `rgba(244, 63, 94, ${0.45 * alpha})` : `rgba(251, 191, 36, 0.25)`;
        ctx.strokeStyle = armed ? `rgba(251, 113, 133, ${0.95 * alpha})` : 'rgba(251, 191, 36, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
        if (armed) {
          ctx.beginPath();
          ctx.arc(0, 0, m.radius + 5, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.22 * alpha})`;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Asteroids
      for (const rock of asteroids) {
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
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw Fugitive Outlaw Vessel
      ctx.save();
      ctx.translate(fugitive.x, fugitive.y);
      // Lock progress ring around fugitive
      ctx.beginPath();
      ctx.arc(0, 0, 19, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * lockProgress) / 100);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.rotate(fugitive.angle);
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, -9);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 9);
      ctx.closePath();
      ctx.fillStyle = fugitive.jukeFlash > 0 ? '#fb923c' : '#e11d48';
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Draw Player Interceptor
      const blinkHide = invulnTimer > 0 && Math.floor(invulnTimer * 14) % 2 === 0;
      if (!blinkHide) {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-10, -8);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-10, 8);
        ctx.closePath();
        ctx.fillStyle = boostTimer > 0 ? '#34d399' : '#22d3ee';
        ctx.strokeStyle = '#ecfeff';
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
        ctx.fillStyle = 'rgba(3, 8, 18, 0.6)';
        ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
        ctx.fillStyle = '#22d3ee';
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PURSUIT SENSORS ARMED', ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 8);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`INTERCEPT IN ${countdown.toFixed(1)}s`, ARENA_WIDTH / 2, ARENA_HEIGHT / 2 + 14);
      }

      ctx.restore();

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.08) {
        hudSyncAccum = 0;
        setHud({
          timeLeft: Math.max(0, Math.ceil((EXAM_DURATION_SECONDS - elapsed) * 10) / 10),
          lockPct: Math.round(lockProgress),
          hull,
          inRange: lockedNow,
          boostActive: boostTimer > 0,
          countdown,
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

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Unobtrusive Top Telemetry Header */}
      <div className="w-full max-w-[400px] rounded-[10px] bg-[#051120] border border-cyan-500/35 px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-1.5">
          <Crosshair className={`w-3.5 h-3.5 ${hud.inRange ? 'text-amber-400' : 'text-cyan-400'}`} />
          <span className="text-zinc-400">LOCK</span>
          <span className={`font-bold ${hud.lockPct >= 75 ? 'text-emerald-400' : hud.inRange ? 'text-amber-300' : 'text-cyan-200'}`}>
            {hud.lockPct}%
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Timer className="w-3.5 h-3.5 text-cyan-400" />
          <span className={hud.timeLeft <= 8 ? 'text-rose-400 font-bold' : 'text-zinc-100 font-semibold'}>
            {hud.timeLeft.toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {hud.boostActive ? (
            <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
              <Zap className="w-3.5 h-3.5" />
              BOOST
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-zinc-300">
              <Shield className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                {hud.hull}/{MAX_HULL}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Lock-On Progress Strip */}
      <div className="w-full max-w-[400px] h-1.5 rounded bg-[#081220] border border-cyan-500/25 overflow-hidden">
        <div
          className={`h-full transition-[width] duration-75 ${
            hud.inRange ? 'bg-amber-400' : 'bg-cyan-400'
          }`}
          style={{ width: `${hud.lockPct}%` }}
        />
      </div>

      {/* 400x400 Tactical Arena */}
      <canvas
        ref={canvasRef}
        className="w-full max-w-[400px] aspect-square rounded-[12px] border border-cyan-400/45 shadow-[0_0_24px_rgba(6,182,212,0.18)] touch-none cursor-crosshair select-none"
      />

      <div className="text-[11px] text-cyan-200/75 text-center max-w-[400px]">
        Steer with <span className="font-mono text-cyan-300">WASD / Arrows</span> or drag cursor. Keep the red outlaw inside your cyan scanner ring to reach <span className="font-mono text-amber-300">100% Lock-On</span> while dodging shock mines &amp; asteroids.
      </div>
    </div>
  );
};
