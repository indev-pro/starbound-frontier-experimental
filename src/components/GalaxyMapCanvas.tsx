import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ZoomIn,
  ZoomOut,
  Crosshair,
  Filter,
} from 'lucide-react';
import { SPECTRAL_COLORS } from '../data/commodities';
import {
  ComputedShipStats,
  findShortestRoute,
  getPortAdministration,
  getUnderworldFrontInfo,
} from '../engine/economyEngine';
import {
  EconomyType,
  GalaxyState,
  PlayerState,
  PortAdministration,
  TravelAnimationState,
} from '../types/game';
import { drawShipSprite, subscribeShipSprites } from '../utils/shipSprite';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';
import { RepublicFlag } from './RepublicFlag';

interface GalaxyMapCanvasProps {
  galaxy: GalaxyState;
  player: PlayerState;
  shipStats: ComputedShipStats;
  selectedSystemId: string;
  onSelectSystem: (systemId: string) => void;
  travelAnim: TravelAnimationState | null;
}

const ECONOMY_FILTERS: ('All' | EconomyType)[] = [
  'All',
  'Mining',
  'Agricultural',
  'Refinery',
  'Industrial',
  'High-Tech',
  'Trade Hub',
  'Frontier',
];

function hashEdgeKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getHyperlaneControlPoint(
  a: { id: string; x: number; y: number },
  b: { id: string; x: number; y: number }
): { cx: number; cy: number } {
  const first = a.id < b.id ? a : b;
  const second = a.id < b.id ? b : a;
  const key = `${first.id}-${second.id}`;
  const dx = second.x - first.x;
  const dy = second.y - first.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const h = hashEdgeKey(key);
  const sign = h % 2 === 0 ? 1 : -1;
  const magnitude = Math.min(20, len * 0.085) * (0.55 + ((h >>> 4) % 10) * 0.045);
  return {
    cx: (first.x + second.x) * 0.5 + nx * sign * magnitude,
    cy: (first.y + second.y) * 0.5 + ny * sign * magnitude,
  };
}

function evalQuadraticBezier(
  p0: { x: number; y: number },
  c: { cx: number; cy: number },
  p1: { x: number; y: number },
  t: number
): { x: number; y: number; angle: number } {
  const u = 1 - t;
  const x = u * u * p0.x + 2 * u * t * c.cx + t * t * p1.x;
  const y = u * u * p0.y + 2 * u * t * c.cy + t * t * p1.y;
  const dxdt = 2 * u * (c.cx - p0.x) + 2 * t * (p1.x - c.cx);
  const dydt = 2 * u * (c.cy - p0.y) + 2 * t * (p1.y - c.cy);
  return { x, y, angle: Math.atan2(dydt, dxdt) };
}

export const GalaxyMapCanvas: React.FC<GalaxyMapCanvasProps> = ({
  galaxy,
  player,
  shipStats,
  selectedSystemId,
  onSelectSystem,
  travelAnim,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [economyFilter, setEconomyFilter] = useState<'All' | EconomyType>('All');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0, moved: false });
  const [hoveredSystemId, setHoveredSystemId] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 900, height: 640 });
  const [spriteTick, setSpriteTick] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterDropdownRef = useRef<HTMLDivElement | null>(null);

  useRightClickBack(
    filterOpen,
    () => {
      soundFX.playClick();
      setFilterOpen(false);
    },
    30
  );

  useRightClickBack(true, () => {}, 10);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        filterDropdownRef.current &&
        !filterDropdownRef.current.contains(e.target as Node)
      ) {
        setFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    return subscribeShipSprites(() => setSpriteTick((t) => t + 1));
  }, []);

  // Measure container & center camera on player ship before first paint
  useLayoutEffect(() => {
    const el = containerRef.current;
    const curr = galaxy.systems[player.currentSystemId];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(320, Math.round(rect.height));
    setCanvasSize({ width: w, height: h });
    if (curr) {
      setPan({
        x: w / 2 - curr.x,
        y: h / 2 - curr.y,
      });
    }
  }, []);

  // Resize observer for crisp HiDPI canvas without feedback jitter
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, Math.round(entry.contentRect.width));
        const h = Math.max(320, Math.round(entry.contentRect.height));
        setCanvasSize((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h }
        );
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const [adminFilter, setAdminFilter] = useState<'All' | PortAdministration>('All');

  const filteredIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const set = new Set<string>();
    for (const id of galaxy.systemOrder) {
      const sys = galaxy.systems[id];
      const matchesName = !q || sys.name.toLowerCase().includes(q);
      const matchesEcon =
        economyFilter === 'All' || sys.economy === economyFilter;
      const matchesAdmin =
        adminFilter === 'All' || getPortAdministration(sys) === adminFilter;
      if (matchesName && matchesEcon && matchesAdmin) {
        set.add(id);
      }
    }
    return set;
  }, [galaxy, searchQuery, economyFilter, adminFilter]);

  const plannedRoute = useMemo(() => {
    return findShortestRoute(
      galaxy.systems,
      player.currentSystemId,
      selectedSystemId,
      shipStats.effectiveJumpEfficiency
    );
  }, [galaxy.systems, player.currentSystemId, selectedSystemId, shipStats.effectiveJumpEfficiency]);



  // Background stars memoized per seed
  const bgStars = useMemo(() => {
    const stars: { x: number; y: number; r: number; a: number }[] = [];
    let s = 1337;
    for (let i = 0; i < 240; i++) {
      s = (s * 16807) % 2147483647;
      const x = (s % 2200) - 300;
      s = (s * 16807) % 2147483647;
      const y = (s % 1600) - 300;
      s = (s * 16807) % 2147483647;
      const r = 0.6 + ((s % 10) / 10) * 1.1;
      const a = 0.15 + ((s % 10) / 10) * 0.45;
      stars.push({ x, y, r, a });
    }
    return stars;
  }, [galaxy.seed]);

  // Territory regions & closed Republic Core perimeter loop (zero dangling segments)
  const territoryOverlay = useMemo(() => {
    const coreCoords: { x: number; y: number }[] = [];
    const fringeCoords: { x: number; y: number }[] = [];

    for (const id of galaxy.systemOrder) {
      const sys = galaxy.systems[id];
      if (!sys) continue;
      if (getPortAdministration(sys) === 'Core Republic') {
        coreCoords.push({ x: sys.x, y: sys.y });
      } else {
        fringeCoords.push({ x: sys.x, y: sys.y });
      }
    }

    if (coreCoords.length < 3 || fringeCoords.length === 0) {
      return { coreLoop: null as { x: number; y: number }[] | null, coreCoords, fringeCoords };
    }

    let cx = 0;
    let cy = 0;
    for (const pt of coreCoords) {
      cx += pt.x;
      cy += pt.y;
    }
    cx /= coreCoords.length;
    cy /= coreCoords.length;

    // Check whether Core Republic stars form an inner core separate from outer Fringe stars
    const coreDists = coreCoords.map((p) => Math.hypot(p.x - cx, p.y - cy));
    const fringeDists = fringeCoords.map((p) => Math.hypot(p.x - cx, p.y - cy));
    const avgCoreDist = coreDists.reduce((s, d) => s + d, 0) / coreDists.length;
    const avgFringeDist = fringeDists.reduce((s, d) => s + d, 0) / fringeDists.length;

    if (avgFringeDist <= avgCoreDist * 1.2) {
      // Legacy mixed distribution: skip radial perimeter ring and rely on halos + markers
      return { coreLoop: null as { x: number; y: number }[] | null, coreCoords, fringeCoords };
    }

    const SAMPLES = 32;
    const radii: number[] = [];
    const coneHalfAngle = Math.PI / 5;

    for (let k = 0; k < SAMPLES; k++) {
      const theta = (k / SAMPLES) * Math.PI * 2;
      let maxCoreInCone = 0;
      let minFringeInCone = Infinity;

      for (const p of coreCoords) {
        const ang = Math.atan2(p.y - cy, p.x - cx);
        let diff = Math.abs(ang - theta);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff <= coneHalfAngle) {
          const dist = Math.hypot(p.x - cx, p.y - cy) * Math.cos(diff * 0.55);
          if (dist > maxCoreInCone) maxCoreInCone = dist;
        }
      }

      for (const p of fringeCoords) {
        const ang = Math.atan2(p.y - cy, p.x - cx);
        let diff = Math.abs(ang - theta);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff <= coneHalfAngle) {
          const dist = Math.hypot(p.x - cx, p.y - cy);
          if (dist < minFringeInCone) minFringeInCone = dist;
        }
      }

      const refCore = maxCoreInCone > 0 ? maxCoreInCone : avgCoreDist;
      const baseR = refCore + 38;
      const clampedR =
        minFringeInCone < Infinity
          ? Math.min(baseR, (refCore + minFringeInCone) * 0.5)
          : baseR;
      radii.push(Math.max(70, clampedR));
    }

    // Smooth radii circularly so the closed boundary wraps gently around the Core Republic
    let smoothed = [...radii];
    for (let pass = 0; pass < 3; pass++) {
      const next: number[] = [];
      for (let k = 0; k < SAMPLES; k++) {
        const prev = smoothed[(k - 1 + SAMPLES) % SAMPLES];
        const curr = smoothed[k];
        const nxt = smoothed[(k + 1) % SAMPLES];
        next.push(prev * 0.25 + curr * 0.5 + nxt * 0.25);
      }
      smoothed = next;
    }

    const coreLoop = smoothed.map((r, k) => {
      const theta = (k / SAMPLES) * Math.PI * 2;
      return {
        x: cx + Math.cos(theta) * r,
        y: cy + Math.sin(theta) * r,
      };
    });

    return { coreLoop, coreCoords, fringeCoords };
  }, [galaxy.systems, galaxy.systemOrder]);

  // Render 2D Galaxy Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const targetWidth = Math.round(canvasSize.width * dpr);
    const targetHeight = Math.round(canvasSize.height * dpr);
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Deep Space Backdrop (light wash over animated CSS starfield)
    ctx.clearRect(0, 0, canvasSize.width, canvasSize.height);
    ctx.fillStyle = 'rgba(11, 11, 12, 0.22)';
    ctx.fillRect(0, 0, canvasSize.width, canvasSize.height);

    // World Transform
    ctx.save();
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    // Subtle Sector Grid
    ctx.strokeStyle = 'rgba(38, 38, 42, 0.4)';
    ctx.lineWidth = 1 / zoom;
    for (let gx = 0; gx <= 1600; gx += 160) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, 1100);
      ctx.stroke();
    }
    for (let gy = 0; gy <= 1100; gy += 160) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(1600, gy);
      ctx.stroke();
    }

    // Starfield
    for (const st of bgStars) {
      ctx.fillStyle = `rgba(226, 232, 240, ${st.a})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r / Math.sqrt(zoom), 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft Territory Fields (Core Republic vs Fringe Outposts)
    ctx.save();
    for (const pt of territoryOverlay.coreCoords) {
      const tGrad = ctx.createRadialGradient(pt.x, pt.y, 10, pt.x, pt.y, 130);
      tGrad.addColorStop(0, 'rgba(14, 165, 233, 0.075)');
      tGrad.addColorStop(0.55, 'rgba(14, 165, 233, 0.03)');
      tGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 130, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pt of territoryOverlay.fringeCoords) {
      const fGrad = ctx.createRadialGradient(pt.x, pt.y, 10, pt.x, pt.y, 120);
      fGrad.addColorStop(0, 'rgba(217, 119, 6, 0.065)');
      fGrad.addColorStop(0.55, 'rgba(217, 119, 6, 0.024)');
      fGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 120, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Closed Republic Core Territory Perimeter Loop (smooth closed spline, never open-ended)
    if (territoryOverlay.coreLoop && territoryOverlay.coreLoop.length >= 3) {
      const pts = territoryOverlay.coreLoop;
      const n = pts.length;
      ctx.save();
      ctx.beginPath();
      const firstMidX = (pts[n - 1].x + pts[0].x) * 0.5;
      const firstMidY = (pts[n - 1].y + pts[0].y) * 0.5;
      ctx.moveTo(firstMidX, firstMidY);
      for (let i = 0; i < n; i++) {
        const next = pts[(i + 1) % n];
        const midX = (pts[i].x + next.x) * 0.5;
        const midY = (pts[i].y + next.y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      ctx.closePath();

      // Subtle cool Republic jurisdiction fill
      ctx.fillStyle = 'rgba(14, 165, 233, 0.045)';
      ctx.fill();

      // Crisp closed Republic border contour
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1.35 / zoom;
      ctx.setLineDash([6 / zoom, 6 / zoom]);
      ctx.stroke();
      ctx.restore();
    }

    // Astrometric Curved Hyperlanes (Republic Trunk vs Border Gateway vs Frontier Trail)
    const drawnEdges = new Set<string>();
    const hasActiveFilter =
      economyFilter !== 'All' || adminFilter !== 'All' || searchQuery.trim().length > 0;

    for (const id of galaxy.systemOrder) {
      const sys = galaxy.systems[id];
      for (const nId of sys.neighbors) {
        const key = id < nId ? `${id}-${nId}` : `${nId}-${id}`;
        if (drawnEdges.has(key)) continue;
        drawnEdges.add(key);
        const neighbor = galaxy.systems[nId];
        if (!neighbor) continue;

        const adminA = getPortAdministration(sys);
        const adminB = getPortAdministration(neighbor);
        const isCoreCore = adminA === 'Core Republic' && adminB === 'Core Republic';
        const isFringeFringe = adminA === 'Fringe Outpost' && adminB === 'Fringe Outpost';

        const touchesFiltered = filteredIds.has(id) || filteredIds.has(nId);
        const edgeAlpha = hasActiveFilter ? (touchesFiltered ? 1 : 0.22) : 1;

        const ctrl = getHyperlaneControlPoint(sys, neighbor);

        ctx.save();
        ctx.globalAlpha = edgeAlpha;
        ctx.lineCap = 'round';

        if (isCoreCore) {
          // Republic Core Trunk Highway: soft cyan corridor halo + crisp inner conduit + midpoint node
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.lineWidth = 4.6 / zoom;
          ctx.beginPath();
          ctx.moveTo(sys.x, sys.y);
          ctx.quadraticCurveTo(ctrl.cx, ctrl.cy, neighbor.x, neighbor.y);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(125, 211, 252, 0.46)';
          ctx.lineWidth = 1.45 / zoom;
          ctx.beginPath();
          ctx.moveTo(sys.x, sys.y);
          ctx.quadraticCurveTo(ctrl.cx, ctrl.cy, neighbor.x, neighbor.y);
          ctx.stroke();

          const mid = evalQuadraticBezier(sys, ctrl, neighbor, 0.5);
          ctx.fillStyle = 'rgba(125, 211, 252, 0.58)';
          ctx.beginPath();
          ctx.arc(mid.x, mid.y, 1.8 / zoom, 0, Math.PI * 2);
          ctx.fill();
        } else if (isFringeFringe) {
          // Outer Frontier Drift Trail: unpaved warm ochre dashed line
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.34)';
          ctx.lineWidth = 1.3 / zoom;
          ctx.setLineDash([6 / zoom, 5 / zoom]);
          ctx.beginPath();
          ctx.moveTo(sys.x, sys.y);
          ctx.quadraticCurveTo(ctrl.cx, ctrl.cy, neighbor.x, neighbor.y);
          ctx.stroke();
        } else {
          // Border Crossing Gateway: cyan-to-amber gradient transition + customs relay diamond
          const coreSys = adminA === 'Core Republic' ? sys : neighbor;
          const fringeSys = adminA === 'Core Republic' ? neighbor : sys;
          const grad = ctx.createLinearGradient(coreSys.x, coreSys.y, fringeSys.x, fringeSys.y);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
          grad.addColorStop(0.5, 'rgba(148, 163, 184, 0.46)');
          grad.addColorStop(1, 'rgba(245, 158, 11, 0.46)');

          ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
          ctx.lineWidth = 3.4 / zoom;
          ctx.beginPath();
          ctx.moveTo(sys.x, sys.y);
          ctx.quadraticCurveTo(ctrl.cx, ctrl.cy, neighbor.x, neighbor.y);
          ctx.stroke();

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.4 / zoom;
          ctx.beginPath();
          ctx.moveTo(sys.x, sys.y);
          ctx.quadraticCurveTo(ctrl.cx, ctrl.cy, neighbor.x, neighbor.y);
          ctx.stroke();

          const mid = evalQuadraticBezier(sys, ctrl, neighbor, 0.5);
          const r = 2.6 / zoom;
          ctx.fillStyle = '#03070E';
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.68)';
          ctx.lineWidth = 1.1 / zoom;
          ctx.beginPath();
          ctx.moveTo(mid.x, mid.y - r);
          ctx.lineTo(mid.x + r, mid.y);
          ctx.lineTo(mid.x, mid.y + r);
          ctx.lineTo(mid.x - r, mid.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    // Highlight Planned Route along the exact curved hyperlanes
    if (plannedRoute.path.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      // Outer amber navigation bloom
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.lineWidth = 5.6 / zoom;
      ctx.beginPath();
      for (let i = 0; i < plannedRoute.path.length - 1; i++) {
        const a = galaxy.systems[plannedRoute.path[i]];
        const b = galaxy.systems[plannedRoute.path[i + 1]];
        if (!a || !b) continue;
        const ctrl = getHyperlaneControlPoint(a, b);
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(ctrl.cx, ctrl.cy, b.x, b.y);
      }
      ctx.stroke();

      // Inner bright dashed trajectory arc
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2.3 / zoom;
      ctx.setLineDash([7 / zoom, 5 / zoom]);
      ctx.beginPath();
      for (let i = 0; i < plannedRoute.path.length - 1; i++) {
        const a = galaxy.systems[plannedRoute.path[i]];
        const b = galaxy.systems[plannedRoute.path[i + 1]];
        if (!a || !b) continue;
        const ctrl = getHyperlaneControlPoint(a, b);
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(ctrl.cx, ctrl.cy, b.x, b.y);
      }
      ctx.stroke();

      // Directional chevron on each hop midpoint
      ctx.setLineDash([]);
      ctx.fillStyle = '#FBBF24';
      for (let i = 0; i < plannedRoute.path.length - 1; i++) {
        const a = galaxy.systems[plannedRoute.path[i]];
        const b = galaxy.systems[plannedRoute.path[i + 1]];
        if (!a || !b) continue;
        const ctrl = getHyperlaneControlPoint(a, b);
        const mid = evalQuadraticBezier(a, ctrl, b, 0.5);
        const s = 4.2 / zoom;
        ctx.save();
        ctx.translate(mid.x, mid.y);
        ctx.rotate(mid.angle);
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(-s * 0.75, -s * 0.68);
        ctx.lineTo(-s * 0.35, 0);
        ctx.lineTo(-s * 0.75, s * 0.68);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Star Systems
    for (const id of galaxy.systemOrder) {
      const sys = galaxy.systems[id];
      const spec = SPECTRAL_COLORS[sys.spectralClass];
      const admin = getPortAdministration(sys);
      const isCorePort = admin === 'Core Republic';
      const securityColor =
        sys.security === 'Lawless'
          ? '#FB7185'
          : sys.security === 'Contested'
          ? '#F59E0B'
          : '#38BDF8';
      const isFiltered = filteredIds.has(id);
      const isSelected = id === selectedSystemId;
      const isCurrent = id === player.currentSystemId;
      const isHovered = id === hoveredSystemId;
      const hasContractDest = player.activeContracts.some(
        (c) => c.status === 'Active' && c.destinationSystemId === id
      );

      ctx.save();
      ctx.globalAlpha = isFiltered ? 1 : 0.2;

      // Subtle System Security Halo
      ctx.fillStyle = `${securityColor}12`;
      ctx.beginPath();
      ctx.arc(sys.x, sys.y, 24, 0, Math.PI * 2);
      ctx.fill();

      // Star Glow
      const grad = ctx.createRadialGradient(sys.x, sys.y, 1, sys.x, sys.y, 16);
      grad.addColorStop(0, spec.core);
      grad.addColorStop(0.45, spec.glow);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sys.x, sys.y, 16, 0, Math.PI * 2);
      ctx.fill();

      // Star Core
      ctx.fillStyle = spec.core;
      ctx.beginPath();
      ctx.arc(sys.x, sys.y, isCurrent || isSelected ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Jurisdiction & Security Outer Frame:
      // Core Republic = precision double circle + cardinal port ticks
      // Fringe Outpost = rotated frontier diamond bracket
      if (isCorePort) {
        ctx.strokeStyle = securityColor;
        ctx.lineWidth = (isSelected ? 2.2 : 1.3) / zoom;
        ctx.beginPath();
        ctx.arc(sys.x, sys.y, 9.5, 0, Math.PI * 2);
        ctx.stroke();

        // Subtle inner Republic grid ring & cardinal ticks
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
        ctx.lineWidth = 0.9 / zoom;
        ctx.beginPath();
        ctx.arc(sys.x, sys.y, 11.8, 0, Math.PI * 2);
        ctx.stroke();

        for (let t = 0; t < 4; t++) {
          const ang = (t * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(sys.x + Math.cos(ang) * 9.5, sys.y + Math.sin(ang) * 9.5);
          ctx.lineTo(sys.x + Math.cos(ang) * 13.2, sys.y + Math.sin(ang) * 13.2);
          ctx.stroke();
        }
      } else {
        const dR = 11.2;
        ctx.save();
        ctx.strokeStyle = securityColor;
        ctx.lineWidth = (isSelected ? 2.2 : 1.35) / zoom;
        ctx.beginPath();
        ctx.moveTo(sys.x, sys.y - dR);
        ctx.lineTo(sys.x + dR, sys.y);
        ctx.lineTo(sys.x, sys.y + dR);
        ctx.lineTo(sys.x - dR, sys.y);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      // Active Event Ring
      if (sys.activeEvent) {
        const isBlockade = sys.activeEvent.type === 'Pirate Blockade';
        ctx.save();
        ctx.strokeStyle = isBlockade ? '#FB7185' : '#F59E0B';
        ctx.lineWidth = (isBlockade ? 1.8 : 1.4) / zoom;
        if (isBlockade) {
          ctx.setLineDash([4 / zoom, 3 / zoom]);
        }
        ctx.beginPath();
        ctx.arc(sys.x, sys.y, 14.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Subtle Encrypted / Off-Grid Underworld Relay Indicator (discovered non-blockaded active fronts)
      if (sys.discovered && sys.activeEvent?.type !== 'Pirate Blockade') {
        const uw = getUnderworldFrontInfo(sys, galaxy.day, galaxy.seed, galaxy.systems);
        if (uw.active) {
          ctx.save();
          ctx.strokeStyle =
            uw.channelType === 'rotating' || uw.channelType === 'crackdown'
              ? 'rgba(251, 113, 133, 0.78)'
              : 'rgba(244, 63, 94, 0.45)';
          ctx.lineWidth = 1.4 / zoom;
          ctx.setLineDash([2.5 / zoom, 2.5 / zoom]);
          ctx.beginPath();
          ctx.arc(sys.x, sys.y, 12.6, -Math.PI * 0.42, Math.PI * 0.12);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Contract Destination Marker
      if (hasContractDest) {
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 1.6 / zoom;
        ctx.strokeRect(sys.x - 14, sys.y - 14, 28, 28);
      }

      // Selection Reticle
      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? '#F59E0B' : '#94A3B8';
        ctx.lineWidth = 1.6 / zoom;
        ctx.beginPath();
        ctx.arc(sys.x, sys.y, 17, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Labels
      const fontSize = Math.max(10, Math.round(11.5 / Math.pow(zoom, 0.25)));
      ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = isSelected || isCurrent ? '#FAFAFA' : '#CBD5E1';
      ctx.fillText(sys.name, sys.x, sys.y + 24);

      if (zoom >= 0.9 || isSelected || isHovered || isCurrent) {
        ctx.font = `500 ${Math.max(9, fontSize - 2)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#71717A';
        ctx.fillText(sys.economy, sys.x, sys.y + 36);
      }

      if (isSelected || isHovered) {
        ctx.font = `600 8.5px "JetBrains Mono", monospace`;
        ctx.fillStyle = isCorePort ? '#22D3EE' : '#FBBF24';
        ctx.fillText(isCorePort ? 'REPUBLIC' : 'FRONTIER', sys.x, sys.y + 47);
      }

      ctx.restore();
    }

    // Player Ship Sprite (static orbiting current system or animated along curved hyperlane)
    let shipX = galaxy.systems[player.currentSystemId]?.x ?? 0;
    let shipY = galaxy.systems[player.currentSystemId]?.y ?? 0;
    let shipAngle = -Math.PI / 4;
    const isMoving = Boolean(travelAnim && travelAnim.path.length > 1);

    if (travelAnim && travelAnim.path.length > 1) {
      const fromNode = galaxy.systems[travelAnim.path[travelAnim.currentHopIndex]];
      const toNode = galaxy.systems[travelAnim.path[travelAnim.currentHopIndex + 1]];
      if (fromNode && toNode) {
        const ctrl = getHyperlaneControlPoint(fromNode, toNode);
        const pt = evalQuadraticBezier(fromNode, ctrl, toNode, travelAnim.progress);
        shipX = pt.x;
        shipY = pt.y;
        shipAngle = pt.angle;
      }
    }

    const spriteScale = 1 / Math.pow(zoom, 0.55);
    const dockedOffset = isMoving ? 0 : 34 / Math.pow(zoom, 0.55);
    drawShipSprite(
      ctx,
      player.ship.classId,
      shipX,
      shipY - dockedOffset,
      shipAngle,
      spriteScale,
      isMoving,
      travelAnim?.progress ?? 0,
      shipStats.imagePath
    );

    ctx.restore();
  }, [
    canvasSize,
    galaxy,
    pan,
    zoom,
    selectedSystemId,
    hoveredSystemId,
    player.currentSystemId,
    player.ship.classId,
    shipStats.imagePath,
    player.activeContracts,
    plannedRoute,
    filteredIds,
    economyFilter,
    adminFilter,
    searchQuery,
    territoryOverlay,
    bgStars,
    travelAnim,
    spriteTick,
  ]);

  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - pan.x) / zoom,
      y: (sy - pan.y) / zoom,
    };
  };

  const findSystemAt = (wx: number, wy: number): string | null => {
    let bestId: string | null = null;
    let bestDist = 22 / zoom;
    for (const id of galaxy.systemOrder) {
      const sys = galaxy.systems[id];
      const d = Math.hypot(sys.x - wx, sys.y - wy);
      if (d < bestDist) {
        bestDist = d;
        bestId = id;
      }
    }
    return bestId;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDragging) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 4) {
        dragStartRef.current.moved = true;
      }
      setPan({
        x: dragStartRef.current.panX + dx,
        y: dragStartRef.current.panY + dy,
      });
      return;
    }

    const world = screenToWorld(e.clientX, e.clientY);
    const hit = findSystemAt(world.x, world.y);
    setHoveredSystemId(hit);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    if (!dragStartRef.current.moved) {
      const world = screenToWorld(e.clientX, e.clientY);
      const hit = findSystemAt(world.x, world.y);
      if (hit) {
        soundFX.playClick();
        onSelectSystem(hit);
      }
    }
    setIsDragging(false);
  };

  const wheelZoomRef = useRef({ zoom, pan });
  wheelZoomRef.current = { zoom, pan };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { zoom: currZoom, pan: currPan } = wheelZoomRef.current;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextZoom = Math.max(0.55, Math.min(2.4, currZoom * factor));
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const wx = (mx - currPan.x) / currZoom;
      const wy = (my - currPan.y) / currZoom;
      setZoom(nextZoom);
      setPan({
        x: mx - wx * nextZoom,
        y: my - wy * nextZoom,
      });
    };
    canvas.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onNativeWheel);
  }, []);

  const centerOnShip = () => {
    soundFX.playClick();
    const curr = galaxy.systems[player.currentSystemId];
    if (!curr) return;
    setZoom(1);
    setPan({
      x: canvasSize.width / 2 - curr.x,
      y: canvasSize.height / 2 - curr.y,
    });
  };

  const totalCharsIgnored = useMemo(() => null, []);
  void totalCharsIgnored;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Main Interactive Full-Viewport Canvas Stage */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 relative">
        {/* Canvas Container */}
        <div
          ref={containerRef}
          className="flex-1 relative min-h-[240px] bg-transparent overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              setIsDragging(false);
              setHoveredSystemId(null);
            }}
            className={`absolute inset-0 w-full h-full block ${
              hoveredSystemId
                ? 'cursor-pointer'
                : isDragging
                ? 'cursor-grabbing'
                : 'cursor-crosshair'
            }`}
          />          
		  
		
		{/* Unified Map Controls & Filter Toolbar */}
		<div
		  className="absolute bottom-14 lg:bottom-3 left-3 sm:left-4 z-20 flex items-center gap-1.5 bg-[#040810]/92 backdrop-blur-md border border-cyan-500/35 rounded-[12px] p-1 shadow-[0_0_24px_rgba(6,182,212,0.16)]"
		  ref={filterDropdownRef}
		>
		  {/* 1. Filter Dropdown Toggle */}
		  <div className="relative">
			<button
			  type="button"
			  onClick={() => {
				soundFX.playClick();
				setFilterOpen(!filterOpen);
			  }}
			  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
				economyFilter !== 'All' || adminFilter !== 'All' || searchQuery.trim()
				  ? 'bg-amber-400 text-zinc-950 font-semibold'
				  : 'text-cyan-100 hover:bg-cyan-950/50'
			  }`}
			  title="Sector Filter Options"
			>
			  <Filter
				className={`w-3.5 h-3.5 ${
				  economyFilter !== 'All' || adminFilter !== 'All' || searchQuery.trim()
					? 'text-zinc-950'
					: 'text-amber-400'
				}`}
			  />
			  <span>{economyFilter === 'All' ? (adminFilter === 'All' ? 'Filter' : adminFilter === 'Core Republic' ? 'Republic' : 'Frontier') : economyFilter}</span>
			  {(economyFilter !== 'All' || adminFilter !== 'All' || searchQuery.trim()) && (
				<span className="w-1.5 h-1.5 rounded-full bg-zinc-950" />
			  )}
			</button>

			{filterOpen && (
			  <div className="absolute bottom-full left-0 mb-2 w-60 bg-[#040810]/96 backdrop-blur-md border border-cyan-500/35 rounded-[12px] py-[14px] px-4 shadow-[0_0_28px_rgba(6,182,212,0.2)] z-30 space-y-2.5 text-xs">
				<div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
				  <span className="font-bold text-cyan-50">Sector Filters</span>
				  <span className="font-mono text-cyan-300/70">
					{filteredIds.size} / {galaxy.systemOrder.length}
				  </span>
				</div>

				<div className="relative w-full">
				  <Search className="w-3.5 h-3.5 text-cyan-400/60 absolute left-2.5 top-1/2 -translate-y-1/2" />
				  <input
					type="text"
					value={searchQuery}
					onChange={(e) => setSearchQuery(e.target.value)}
					placeholder="Search system name..."
					className="w-full pl-7 pr-2.5 py-1.5 text-xs bg-[#070E18] border border-cyan-500/25 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
				  />
				</div>

				{/* Administration Scope Filter */}
				<div className="grid grid-cols-3 gap-1 p-1 bg-[#070E18] border border-cyan-500/25 rounded-lg text-[10px]">
				  {(['All', 'Core Republic', 'Fringe Outpost'] as const).map((adm) => {
					const active = adminFilter === adm;
					return (
					  <button
						key={adm}
						type="button"
						onClick={() => {
						  soundFX.playClick();
						  setAdminFilter(adm);
						}}
						className={`py-1 px-1 text-center rounded transition-colors truncate font-semibold cursor-pointer ${
						  active
							? adm === 'Core Republic'
							  ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-400/50'
							  : adm === 'Fringe Outpost'
							  ? 'bg-amber-950/80 text-amber-300 border border-amber-400/50'
							  : 'bg-[#0D1A2B] text-cyan-100 border border-cyan-500/40'
							: 'text-zinc-400 hover:text-cyan-100 border border-transparent'
						}`}
					  >
						{adm === 'All' ? 'All Ports' : adm === 'Core Republic' ? 'Republic' : 'Frontier'}
					  </button>
					);
				  })}
				</div>

				<div className="space-y-1 max-h-48 overflow-y-auto pr-1">
				  {ECONOMY_FILTERS.map((econ) => {
					const active = economyFilter === econ;
					const count =
					  econ === 'All'
						? galaxy.systemOrder.length
						: galaxy.systemOrder.filter(
							(id) => galaxy.systems[id].economy === econ
						  ).length;
					return (
					  <button
						key={econ}
						type="button"
						onClick={() => {
						  soundFX.playClick();
						  setEconomyFilter(econ);
						}}
						className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-colors cursor-pointer ${
						  active
							? 'bg-[#070E18] border border-cyan-500/35 text-amber-300 font-semibold'
							: 'text-zinc-300 hover:bg-[#070E18] hover:text-cyan-100 border border-transparent'
						}`}
					  >
						<span>{econ}</span>
						<span className="font-mono tabular-nums text-zinc-500 text-[11px]">
						  {count}
						</span>
					  </button>
					);
				  })}
				</div>
			  </div>
			)}
		  </div>

		  <div className="h-4 w-px bg-cyan-500/25 mx-0.5" />

		  {/* 2. Center */}
		  <button
			type="button"
			onClick={centerOnShip}
			title="Center on Ship"
			className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-cyan-100 hover:bg-cyan-950/50 transition-colors cursor-pointer"
		  >
			<Crosshair className="w-3.5 h-3.5 text-amber-400" />
			<span>Center</span>
		  </button>

		  <div className="h-4 w-px bg-cyan-500/25 mx-0.5" />

		  {/* 3. Zoom In & Zoom Out */}
		  <button
			type="button"
			onClick={() => setZoom((z) => Math.min(2.4, z * 1.2))}
			title="Zoom In"
			className="p-2 rounded-md text-cyan-200/80 hover:text-cyan-100 hover:bg-cyan-950/50 transition-colors cursor-pointer"
		  >
			<ZoomIn className="w-4 h-4" />
		  </button>

		  <button
			type="button"
			onClick={() => setZoom((z) => Math.max(0.55, z / 1.2))}
			title="Zoom Out"
			className="p-2 rounded-md text-cyan-200/80 hover:text-cyan-100 hover:bg-cyan-950/50 transition-colors cursor-pointer"
		  >
			<ZoomOut className="w-4 h-4" />
		  </button>
		</div>
          {/* System Security & Territory Legend */}
          <div className="hidden lg:flex absolute bottom-14 xl:bottom-3 right-4 items-center gap-3.5 bg-[#040810]/92 backdrop-blur-md border border-cyan-500/30 rounded-[12px] py-2 px-3.5 text-[11px] text-zinc-400 shadow-[0_0_20px_rgba(6,182,212,0.12)]">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <RepublicFlag size="xs" />
              <span className="text-cyan-300 font-medium">Republic Space</span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <polygon
                  points="7,2 12,7 7,12 2,7"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="1.4"
                />
              </svg>
              <span className="text-amber-300 font-medium">Frontier Space</span>
            </div>
            <div className="h-3.5 w-px bg-cyan-500/25" />
            {[
              { label: 'High Security', color: '#38BDF8' },
              { label: 'Frontier Space', color: '#F59E0B' },
              { label: 'Lawless', color: '#FB7185' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ backgroundColor: item.color }}
                />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
