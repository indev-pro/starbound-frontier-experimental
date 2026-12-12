import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ZoomIn,
  ZoomOut,
  Crosshair,
  Navigation,
  Store,
  Anchor,
  Filter,
  ClipboardList,
  Clock,
  BookOpen,
  Radio,
  MapPin,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import {
  COMMODITY_MAP,
  SPECTRAL_COLORS,
} from '../data/commodities';
import {
  ComputedShipStats,
  RoutePlan,
  doesSystemHaveMiningCluster,
  findShortestRoute,
  getUnderworldFrontInfo,
} from '../engine/economyEngine';
import {
  EconomyType,
  GalaxyState,
  PlayerState,
  StarSystem,
  TravelAnimationState,
} from '../types/game';
import { formatGameDate, formatGameDateWithDay } from '../utils/date';
import { drawShipSprite, subscribeShipSprites } from '../utils/shipSprite';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';

interface GalaxyMapCanvasProps {
  galaxy: GalaxyState;
  player: PlayerState;
  shipStats: ComputedShipStats;
  selectedSystemId: string;
  onSelectSystem: (systemId: string) => void;
  onJumpToSystem: (route: RoutePlan) => void;
  onOpenMarket: () => void;
  onOpenSpaceport: () => void;
  onOpenContracts?: () => void;
  onOpenBlackMarket?: () => void;
  travelAnim: TravelAnimationState | null;
}

interface WireFeedItem {
  id: string;
  kind: 'event' | 'log' | 'other';
  tag: string;
  badge: string;
  text: string;
  tone: 'alert' | 'boom' | 'log';
  day: number;
  system?: StarSystem;
  eventData?: NonNullable<StarSystem['activeEvent']>;
  logType?: GalaxyState['logs'][number]['type'];
  extraDetail?: string;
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

export const GalaxyMapCanvas: React.FC<GalaxyMapCanvasProps> = ({
  galaxy,
  player,
  shipStats,
  selectedSystemId,
  onSelectSystem,
  onJumpToSystem,
  onOpenMarket,
  onOpenSpaceport,
  onOpenContracts,
  onOpenBlackMarket,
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
  const [wireDropdownOpen, setWireDropdownOpen] = useState(false);
  const wireDropdownRef = useRef<HTMLDivElement | null>(null);
  const [wireFilter, setWireFilter] = useState<'all' | 'log' | 'event' | 'other'>('all');
  const [expandedWireIds, setExpandedWireIds] = useState<Record<string, boolean>>({});

  useRightClickBack(
    filterOpen,
    () => {
      soundFX.playClick();
      setFilterOpen(false);
    },
    30
  );

  useRightClickBack(
    wireDropdownOpen,
    () => {
      soundFX.playClick();
      setWireDropdownOpen(false);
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
      if (
        wireDropdownRef.current &&
        !wireDropdownRef.current.contains(e.target as Node)
      ) {
        setWireDropdownOpen(false);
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

  const filteredIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const set = new Set<string>();
    for (const id of galaxy.systemOrder) {
      const sys = galaxy.systems[id];
      const matchesName = !q || sys.name.toLowerCase().includes(q);
      const matchesEcon =
        economyFilter === 'All' || sys.economy === economyFilter;
      if (matchesName && matchesEcon) {
        set.add(id);
      }
    }
    return set;
  }, [galaxy, searchQuery, economyFilter]);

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

    // Hyperlanes
    const drawnEdges = new Set<string>();
    for (const id of galaxy.systemOrder) {
      const sys = galaxy.systems[id];
      for (const nId of sys.neighbors) {
        const key = id < nId ? `${id}-${nId}` : `${nId}-${id}`;
        if (drawnEdges.has(key)) continue;
        drawnEdges.add(key);
        const neighbor = galaxy.systems[nId];
        if (!neighbor) continue;

        ctx.strokeStyle = 'rgba(82, 82, 91, 0.4)';
        ctx.lineWidth = 1.4 / zoom;
        ctx.beginPath();
        ctx.moveTo(sys.x, sys.y);
        ctx.lineTo(neighbor.x, neighbor.y);
        ctx.stroke();
      }
    }

    // Highlight Planned Route
    if (plannedRoute.path.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.6 / zoom;
      ctx.setLineDash([7 / zoom, 5 / zoom]);
      ctx.beginPath();
      for (let i = 0; i < plannedRoute.path.length; i++) {
        const node = galaxy.systems[plannedRoute.path[i]];
        if (!node) continue;
        if (i === 0) ctx.moveTo(node.x, node.y);
        else ctx.lineTo(node.x, node.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Star Systems
    for (const id of galaxy.systemOrder) {
      const sys = galaxy.systems[id];
      const spec = SPECTRAL_COLORS[sys.spectralClass];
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
      ctx.globalAlpha = isFiltered ? 1 : 0.22;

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

      // Security Outer Ring
      ctx.strokeStyle = securityColor;
      ctx.lineWidth = (isSelected ? 2.2 : 1.2) / zoom;
      ctx.beginPath();
      ctx.arc(sys.x, sys.y, 9.5, 0, Math.PI * 2);
      ctx.stroke();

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
        ctx.arc(sys.x, sys.y, 13.5, 0, Math.PI * 2);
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
          ctx.arc(sys.x, sys.y, 12.1, -Math.PI * 0.42, Math.PI * 0.12);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Contract Destination Marker
      if (hasContractDest) {
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 1.6 / zoom;
        ctx.strokeRect(sys.x - 13, sys.y - 13, 26, 26);
      }

      // Selection Reticle
      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? '#F59E0B' : '#94A3B8';
        ctx.lineWidth = 1.6 / zoom;
        ctx.beginPath();
        ctx.arc(sys.x, sys.y, 16, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Labels
      const fontSize = Math.max(10, Math.round(11.5 / Math.pow(zoom, 0.25)));
      ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = isSelected || isCurrent ? '#FAFAFA' : '#CBD5E1';
      ctx.fillText(sys.name, sys.x, sys.y + 23);

      if (zoom >= 0.9 || isSelected || isHovered || isCurrent) {
        ctx.font = `500 ${Math.max(9, fontSize - 2)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#71717A';
        ctx.fillText(sys.economy, sys.x, sys.y + 35);
      }

      ctx.restore();
    }

    // Player Ship Sprite (static orbiting current system or animated along hyperlane)
    let shipX = galaxy.systems[player.currentSystemId]?.x ?? 0;
    let shipY = galaxy.systems[player.currentSystemId]?.y ?? 0;
    let shipAngle = -Math.PI / 4;
    const isMoving = Boolean(travelAnim && travelAnim.path.length > 1);

    if (travelAnim && travelAnim.path.length > 1) {
      const fromNode = galaxy.systems[travelAnim.path[travelAnim.currentHopIndex]];
      const toNode = galaxy.systems[travelAnim.path[travelAnim.currentHopIndex + 1]];
      if (fromNode && toNode) {
        shipX = fromNode.x + (toNode.x - fromNode.x) * travelAnim.progress;
        shipY = fromNode.y + (toNode.y - fromNode.y) * travelAnim.progress;
        shipAngle = Math.atan2(toNode.y - fromNode.y, toNode.x - fromNode.x);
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

  const selectedSys: StarSystem =
    galaxy.systems[selectedSystemId] ?? galaxy.systems[player.currentSystemId];
  const isDockedHere = selectedSys.id === player.currentSystemId;
  const selectedIntel = player.intelCache[selectedSys.id];
  const canAffordFuel = player.ship.fuel >= plannedRoute.totalFuel;

  // Highlight top cheap & expensive goods in intel
  const intelDeals = useMemo(() => {
    if (!selectedIntel) return null;
    const list = Object.entries(selectedIntel.prices)
      .map(([cid, price]) => {
        const def = COMMODITY_MAP[cid];
        if (!def) return null;
        const deltaPct = Math.round(((price - def.basePrice) / def.basePrice) * 100);
        return { cid, name: def.name, price, deltaPct, stock: selectedIntel.stocks[cid] ?? 0 };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    const bargains = [...list].sort((a, b) => a.deltaPct - b.deltaPct).slice(0, 3);
    const shortages = [...list].sort((a, b) => b.deltaPct - a.deltaPct).slice(0, 3);
    return { bargains, shortages, day: selectedIntel.day };
  }, [selectedIntel]);

  const activeContracts = useMemo(
    () => player.activeContracts.filter((c) => c.status === 'Active'),
    [player.activeContracts]
  );

  // Build unified Galactic Wire feed from ALL sector events, Captain's Logs, and other sector dispatches
  const wireFeedItems = useMemo<WireFeedItem[]>(() => {
    const items: WireFeedItem[] = [];
    const allSystems = galaxy.systemOrder
      .map((id) => galaxy.systems[id])
      .filter((sys): sys is StarSystem => Boolean(sys));
    const systemsByNameLen = [...allSystems].sort((a, b) => b.name.length - a.name.length);

    const findMentionedSystem = (msg: string): StarSystem | undefined => {
      const lower = msg.toLowerCase();
      return systemsByNameLen.find((s) => lower.includes(s.name.toLowerCase()));
    };

    const eventSystems = allSystems.filter((sys) => Boolean(sys.activeEvent));

    for (const sys of eventSystems) {
      const ev = sys.activeEvent!;
      const isAlert =
        ev.type === 'Pirate Blockade' ||
        ev.type === 'Famine' ||
        ev.type === 'Solar Storm' ||
        ev.type === 'Solar Flare' ||
        ev.type === 'Smuggler Crackdown';
      items.push({
        id: `ev-${sys.id}`,
        kind: 'event',
        tag: `${sys.name} · ${ev.type}`,
        badge: isAlert ? 'ALERT' : 'EVENT',
        text: `${ev.description} (${ev.daysRemaining}d left)`,
        tone: isAlert ? 'alert' : 'boom',
        day: galaxy.day,
        system: sys,
        eventData: ev,
      });
    }

    const logBadgeMap: Record<GalaxyState['logs'][number]['type'], string> = {
      trade: 'TRADE',
      travel: 'NAV',
      event: 'EVENT',
      combat: 'COMBAT',
      contract: 'CHARTER',
    };

    for (const log of galaxy.logs) {
      const matchedSystem = findMentionedSystem(log.message);
      items.push({
        id: `log-${log.id}`,
        kind: 'log',
        tag: `${formatGameDate(log.day)} · ${logBadgeMap[log.type] ?? 'LOG'}`,
        badge: logBadgeMap[log.type] ?? 'LOG',
        text: log.message,
        tone: log.type === 'combat' ? 'alert' : log.type === 'contract' ? 'boom' : 'log',
        day: log.day,
        system: matchedSystem,
        logType: log.type,
      });
    }

    // Other dispatches: urgent active contracts & mapped underworld frequencies
    for (const ctr of player.activeContracts) {
      if (ctr.status !== 'Active') continue;
      const daysLeft = ctr.deadlineDay - galaxy.day;
      const destSys = galaxy.systems[ctr.destinationSystemId];
      if (daysLeft <= 3) {
        items.push({
          id: `other-ctr-${ctr.id}`,
          kind: 'other',
          tag: `DEADLINE · ${daysLeft <= 0 ? 'DUE' : `${daysLeft}d`}`,
          badge: 'DISPATCH',
          text: `${ctr.title} (+${ctr.rewardCredits.toLocaleString()} cr)`,
          tone: daysLeft <= 1 ? 'alert' : 'boom',
          day: galaxy.day,
          system: destSys,
          extraDetail: `Charter expires Day ${ctr.deadlineDay}. Deliver to ${destSys?.name ?? 'destination'} for payout.`,
        });
      }
    }

    for (const sys of allSystems) {
      if (!sys.discovered && !player.intelCache[sys.id]) continue;
      const front = getUnderworldFrontInfo(sys, galaxy.day, galaxy.seed, galaxy.systems);
      if (front.active) {
        items.push({
          id: `other-uw-${sys.id}`,
          kind: 'other',
          tag: `${sys.name} · ${front.frequencyLabel}`,
          badge: 'SIGNAL',
          text: front.summary,
          tone: 'alert',
          day: galaxy.day,
          system: sys,
          extraDetail: `Off-grid underworld channel (${front.channelType}) active in ${sys.name}.`,
        });
      }
    }

    if (items.length === 0) {
      const currentSys = galaxy.systems[player.currentSystemId];
      items.push({
        id: 'wire-status',
        kind: 'other',
        tag: `${currentSys?.name ?? 'Sector Hub'} Wire`,
        badge: 'WIRE',
        text: `${galaxy.systemOrder.length} systems monitored across frontier trade lanes.`,
        tone: 'log',
        day: galaxy.day,
        system: currentSys,
      });
    }

    return items;
  }, [galaxy.systemOrder, galaxy.systems, galaxy.logs, galaxy.day, galaxy.seed, player.currentSystemId, player.activeContracts, player.intelCache]);

  const tickerItems = wireFeedItems;

  const filteredWireItems = useMemo(() => {
    if (wireFilter === 'all') return wireFeedItems;
    return wireFeedItems.filter((item) => item.kind === wireFilter);
  }, [wireFeedItems, wireFilter]);

  const toggleWireItemDetails = (itemId: string) => {
    soundFX.playClick();
    setWireDropdownOpen(true);
    setExpandedWireIds((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const tickerDurationSec = useMemo(() => {
    const totalChars = tickerItems.reduce(
      (sum, item) => sum + item.tag.length + item.text.length + 12,
      0
    );
    return Math.max(56, Math.min(420, Math.round(totalChars * 0.18)));
  }, [tickerItems]);

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
      {/* Left / Main Interactive Canvas Stage */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 relative">
        {/* Canvas Container */}
        <div
          ref={containerRef}
          className="flex-1 relative min-h-[240px] lg:min-h-0 bg-transparent overflow-hidden"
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
		  className="absolute bottom-4 left-4 z-20 flex items-center gap-1.5 bg-[#161618] border border-[#242428] rounded-[12px] p-1 shadow-2xl"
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
			  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
				economyFilter !== 'All' || searchQuery.trim()
				  ? 'bg-amber-400 text-zinc-950 font-semibold'
				  : 'text-zinc-200 hover:bg-[#0E0E10]'
			  }`}
			  title="Sector Filter Options"
			>
			  <Filter
				className={`w-3.5 h-3.5 ${
				  economyFilter !== 'All' || searchQuery.trim() ? 'text-zinc-950' : 'text-amber-400'
				}`}
			  />
			  <span>{economyFilter === 'All' ? 'Filter' : economyFilter}</span>
			  {(economyFilter !== 'All' || searchQuery.trim()) && (
				<span className="w-1.5 h-1.5 rounded-full bg-zinc-950" />
			  )}
			</button>

			{filterOpen && (
			  <div className="absolute bottom-full left-0 mb-2 w-60 bg-[#161618] border border-[#242428] rounded-[12px] py-[14px] px-4 shadow-2xl z-30 space-y-2.5 text-xs">
				<div className="flex items-center justify-between border-b border-[#242428] pb-2">
				  <span className="font-bold text-zinc-100">Sector Filters</span>
				  <span className="font-mono text-zinc-400">
					{filteredIds.size} / {galaxy.systemOrder.length}
				  </span>
				</div>

				<div className="relative w-full">
				  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
				  <input
					type="text"
					value={searchQuery}
					onChange={(e) => setSearchQuery(e.target.value)}
					placeholder="Search system name..."
					className="w-full pl-7 pr-2.5 py-1.5 text-xs bg-[#0E0E10] border border-[#242428] rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
				  />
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
						className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-colors ${
						  active
							? 'bg-[#0E0E10] text-amber-400 font-semibold'
							: 'text-zinc-300 hover:bg-[#0E0E10] hover:text-zinc-100'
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

		  <div className="h-4 w-px bg-[#242428] mx-0.5" />

		  {/* 2. Center */}
		  <button
			type="button"
			onClick={centerOnShip}
			title="Center on Ship"
			className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-zinc-200 hover:bg-[#0E0E10] transition-colors"
		  >
			<Crosshair className="w-3.5 h-3.5 text-amber-400" />
			<span>Center</span>
		  </button>

		  <div className="h-4 w-px bg-[#242428] mx-0.5" />

		  {/* 3. Zoom In & Zoom Out */}
		  <button
			type="button"
			onClick={() => setZoom((z) => Math.min(2.4, z * 1.2))}
			title="Zoom In"
			className="p-2 rounded-md text-zinc-300 hover:bg-[#0E0E10] transition-colors"
		  >
			<ZoomIn className="w-4 h-4" />
		  </button>

		  <button
			type="button"
			onClick={() => setZoom((z) => Math.max(0.55, z / 1.2))}
			title="Zoom Out"
			className="p-2 rounded-md text-zinc-300 hover:bg-[#0E0E10] transition-colors"
		  >
			<ZoomOut className="w-4 h-4" />
		  </button>
		</div>
          {/* System Security Legend */}
          <div className="hidden sm:flex absolute bottom-4 right-4 items-center gap-3 bg-[#161618] border border-[#242428] rounded-[12px] py-[14px] px-4 text-[11px] text-zinc-400">
            {[
              { label: 'High Security', color: '#38BDF8' },
              { label: 'Contested', color: '#F59E0B' },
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

      {/* Right-Hand Fixed Sidebar (No panel-level scroll on desktop; inner boxes scroll only when needed) */}
      <aside className="w-full lg:w-[380px] bg-[#161618] border-t lg:border-t-0 lg:border-l border-[#242428] flex flex-col min-h-0 overflow-y-auto lg:overflow-hidden shrink-0">
        <div className="p-4 flex flex-col gap-3 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
          {/* Top Dock/Jump Controls (Fixed) */}
          <div className="shrink-0">
            {/* Navigation / Dock Actions */}
            {isDockedHere ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    onOpenSpaceport();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-zinc-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors"
                >
                  <Anchor className="w-3.5 h-3.5" />
                  <span>Spaceport</span>
                </button>
                <button
                  type="button"
                  disabled={selectedSys.activeEvent?.type === 'Pirate Blockade'}
                  onClick={() => {
                    soundFX.playClick();
                    onOpenMarket();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-100 bg-[#0E0E10] border border-[#242428] hover:border-[#242428] rounded-lg hover:bg-[#161618] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>
                    {selectedSys.activeEvent?.type === 'Pirate Blockade'
                      ? 'Market Closed'
                      : 'Open Market'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-2">
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                  <div>
                    <div className="text-zinc-500 font-sans">Hops</div>
                    <div className="text-zinc-100 font-semibold">
                      {Math.max(0, plannedRoute.path.length - 1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500 font-sans">
                      Fuel Cost{shipStats.stealthActive ? ' (+Stealth)' : ''}
                    </div>
                    <div
                      className={`font-semibold ${
                        canAffordFuel ? 'text-zinc-100' : 'text-rose-400'
                      }`}
                    >
                      {plannedRoute.totalFuel} u
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500 font-sans">Transit</div>
                    <div className="text-zinc-100 font-semibold">
                      {plannedRoute.totalDays} days
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!plannedRoute.reachable || !canAffordFuel || Boolean(travelAnim)}
                  onClick={() => onJumpToSystem(plannedRoute)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    plannedRoute.reachable && canAffordFuel && !travelAnim
                      ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                      : 'bg-[#0E0E10] text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>
                    {travelAnim
                      ? 'In Transit...'
                      : !canAffordFuel
                      ? 'Insufficient Fuel'
                      : `Jump to ${selectedSys.name}`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Box 1: Market Telemetry (Uses cleared sidebar space) */}
          <section className="lg:flex-1 lg:min-h-[120px] flex flex-col gap-1.5 pt-2 border-t border-[#242428] min-h-0">
            <div className="shrink-0 flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-200">Market Telemetry</span>
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                {intelDeals
                  ? intelDeals.day === galaxy.day
                    ? 'Live Data'
                    : `Recorded ${formatGameDateWithDay(intelDeals.day)}`
                  : 'Unmapped'}
              </span>
            </div>

            <div className="flex-1 min-h-[110px] max-h-56 lg:max-h-none overflow-y-auto bg-[#0E0E10] border border-[#242428] rounded-[12px] py-[14px] px-4">
              {intelDeals ? (
                <div className="space-y-2">
                  <div>
                    <div className="text-[10px] text-zinc-500 mb-1">
                      Surplus Exports (Low Price)
                    </div>
                    <div className="space-y-1">
                      {intelDeals.bargains.map((item) => (
                        <div
                          key={item.cid}
                          className="flex items-center justify-between text-[11px] font-mono tabular-nums"
                        >
                          <span className="font-sans text-zinc-200 truncate pr-2">
                            {item.name}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-zinc-500">{item.stock}t</span>
                            <span className="text-emerald-400">
                              {item.price} cr ({item.deltaPct > 0 ? `+${item.deltaPct}` : item.deltaPct}%)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-[#242428]">
                    <div className="text-[10px] text-zinc-500 mb-1">
                      Local Shortages (High Price)
                    </div>
                    <div className="space-y-1">
                      {intelDeals.shortages.map((item) => (
                        <div
                          key={item.cid}
                          className="flex items-center justify-between text-[11px] font-mono tabular-nums"
                        >
                          <span className="font-sans text-zinc-200 truncate pr-2">
                            {item.name}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-zinc-500">{item.stock}t</span>
                            <span className="text-amber-400">
                              {item.price} cr ({item.deltaPct > 0 ? `+${item.deltaPct}` : item.deltaPct}%)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Unmapped system. Visit this starport or install a Trade Relay to
                  scan market prices.
                </p>
              )}
            </div>
          </section>

          {/* Box 2: Active Charters (Uses cleared sidebar space) */}
          <section className="lg:flex-1 lg:min-h-[120px] flex flex-col gap-1.5 pt-2 border-t border-[#242428] min-h-0">
            <div className="shrink-0 flex items-center justify-between text-xs">
              <span
                className="font-semibold text-zinc-100 inline-flex items-center gap-1.5"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <ClipboardList className="w-3.5 h-3.5 text-amber-400" />
                <span>Active Charters</span>
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                  {activeContracts.length}/4
                </span>
                {onOpenContracts && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onOpenContracts();
                    }}
                    className="text-[11px] text-amber-400 hover:text-amber-300 transition-colors"
                  >
                    Board
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-[100px] max-h-56 lg:max-h-none overflow-y-auto bg-[#0E0E10] border border-[#242428] rounded-[12px] py-[14px] px-4">
              {activeContracts.length === 0 ? (
                <div className="flex items-start gap-2.5 text-xs text-zinc-400 leading-relaxed">
                  <BookOpen className="w-4 h-4 text-amber-400/80 shrink-0 mt-0.5" />
                  <span>
                    No active contracts. Accept charters matching your licenses from
                    the station board.
                  </span>
                </div>
              ) : (
                <div className="divide-y divide-[#242428]">
                  {activeContracts.map((ctr) => {
                    const destSys = galaxy.systems[ctr.destinationSystemId];
                    const isAtDest = player.currentSystemId === ctr.destinationSystemId;
                    const daysLeft = ctr.deadlineDay - galaxy.day;

                    return (
                      <div
                        key={ctr.id}
                        className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-zinc-100 truncate flex items-center gap-1.5">
                            <span className="truncate">{ctr.title}</span>
                          </div>
                          <div className="text-[11px] text-zinc-400 font-mono tabular-nums flex items-center gap-1.5 mt-0.5">
                            <span>To {destSys?.name ?? 'Unknown'}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`inline-flex items-center gap-0.5 ${
                                daysLeft <= 2 ? 'text-rose-400' : 'text-zinc-400'
                              }`}
                            >
                              <Clock className="w-3 h-3" />
                              {daysLeft}d
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-400">
                              +{ctr.rewardCredits.toLocaleString()} cr
                            </span>
                          </div>
                        </div>

                        {isAtDest && onOpenContracts ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundFX.playClick();
                              onOpenContracts();
                            }}
                            className="px-2 py-1 text-[11px] font-semibold rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 transition-colors whitespace-nowrap shrink-0"
                          >
                            Turn In
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              soundFX.playClick();
                              onSelectSystem(ctr.destinationSystemId);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded bg-[#0E0E10] border border-[#242428] hover:border-[#242428] text-zinc-200 hover:bg-[#161618] transition-colors whitespace-nowrap shrink-0"
                            title={`Plot course to ${destSys?.name ?? 'destination'}`}
                          >
                            <MapPin className="w-3 h-3 text-amber-400" />
                            <span>Plot</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Box 3: Compact Galactic Wire Bar (Dropdown opens ONLY when clicked) */}
          <section
            ref={wireDropdownRef}
            className="shrink-0 relative pt-2 border-t border-[#242428]"
          >
            {/* Click-Only Wire Feed Dropdown */}
            {wireDropdownOpen && (
              <div className="absolute bottom-full left-0 right-0 mb-2 z-40 rounded-[12px] bg-[#161618] border border-[#242428] shadow-2xl flex flex-col max-h-[min(430px,58vh)] overflow-hidden">
                <div className="shrink-0 px-3 py-2.5 border-b border-[#242428] bg-[#0E0E10] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Radio className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span
                      className="text-xs font-semibold text-zinc-100 truncate"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Galactic Wire
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      aria-label="Filter wire feed"
                      value={wireFilter}
                      onChange={(e) => {
                        soundFX.playClick();
                        setWireFilter(e.target.value as 'all' | 'log' | 'event' | 'other');
                      }}
                      className="px-1.5 py-0.5 text-[11px] rounded bg-[#161618] border border-[#242428] text-zinc-300 focus:outline-none focus:border-amber-400 cursor-pointer"
                    >
                      <option value="all">All ({wireFeedItems.length})</option>
                      <option value="event">
                        Events ({wireFeedItems.filter((i) => i.kind === 'event').length})
                      </option>
                      <option value="log">
                        Logs ({wireFeedItems.filter((i) => i.kind === 'log').length})
                      </option>
                      <option value="other">
                        Other ({wireFeedItems.filter((i) => i.kind === 'other').length})
                      </option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setWireDropdownOpen(false);
                      }}
                      aria-label="Close Galactic Wire feed"
                      className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-[#161618] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
                  {filteredWireItems.length === 0 ? (
                    <div className="text-xs text-zinc-500 py-4 text-center">
                      No dispatches match this wire filter.
                    </div>
                  ) : (
                    filteredWireItems.map((item) => {
                      const isExpanded = Boolean(expandedWireIds[item.id]);
                      const sys = item.system;
                      const ev = item.eventData;
                      const priceDeltaPct = ev ? Math.round((ev.priceMultiplier - 1) * 100) : 0;

                      return (
                        <div
                          key={item.id}
                          className="rounded-lg border border-[#242428] bg-[#0E0E10] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => toggleWireItemDetails(item.id)}
                            aria-expanded={isExpanded}
                            className="w-full px-2.5 py-2 flex items-start justify-between gap-2 text-left hover:bg-[#161618] transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums">
                                <span
                                  className={`px-1.5 py-0.2 rounded border ${
                                    item.tone === 'alert'
                                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                                      : item.tone === 'boom'
                                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                      : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                                  }`}
                                >
                                  {item.badge}
                                </span>
                                <span className="text-zinc-500">
                                  {formatGameDate(item.day)}
                                </span>
                                {sys && (
                                  <span className="text-cyan-300/80 truncate">
                                    · {sys.name}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-zinc-200 leading-snug line-clamp-2">
                                {item.text}
                              </div>
                            </div>
                            <span className="shrink-0 mt-0.5 text-zinc-400 inline-flex items-center gap-0.5 text-[10px]">
                              <span>More</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </span>
                          </button>

                          {isExpanded && (
                            <div className="px-2.5 py-2 border-t border-[#242428] bg-[#0B0D11] text-[11px] space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-zinc-400 font-mono text-[10px] tabular-nums">
                                <span>{formatGameDateWithDay(item.day)}</span>
                                <span>
                                  {item.kind === 'event'
                                    ? 'Live Sector Wire Broadcast'
                                    : item.kind === 'other'
                                    ? 'Frontier Telemetry Dispatch'
                                    : `Captain's Log · ${item.logType ?? 'dispatch'}`}
                                </span>
                              </div>

                              <p className="text-zinc-300 leading-relaxed">{item.text}</p>

                              {item.extraDetail && (
                                <p className="text-[10px] text-cyan-200/80 leading-relaxed">
                                  {item.extraDetail}
                                </p>
                              )}

                              {ev && (
                                <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px] font-mono tabular-nums">
                                  <div className="px-2 py-1 rounded bg-[#161618] border border-[#242428]">
                                    <span className="text-zinc-500 font-sans block">Price Impact</span>
                                    <span
                                      className={
                                        priceDeltaPct >= 0 ? 'text-amber-400' : 'text-emerald-400'
                                      }
                                    >
                                      {priceDeltaPct > 0 ? `+${priceDeltaPct}%` : `${priceDeltaPct}%`}
                                    </span>
                                  </div>
                                  <div className="px-2 py-1 rounded bg-[#161618] border border-[#242428]">
                                    <span className="text-zinc-500 font-sans block">Duration</span>
                                    <span className="text-zinc-200">{ev.daysRemaining}d remaining</span>
                                  </div>
                                  {ev.affectedClasses.length > 0 && (
                                    <div className="col-span-2 px-2 py-1 rounded bg-[#161618] border border-[#242428] text-zinc-300 font-sans">
                                      <span className="text-zinc-500">Affected Goods: </span>
                                      {ev.affectedClasses.join(', ')}
                                    </div>
                                  )}
                                </div>
                              )}

                              {sys && (
                                <div className="pt-1 flex items-center justify-between gap-2 border-t border-[#242428]/70">
                                  <div className="text-[10px] text-zinc-400 truncate">
                                    <span className="text-zinc-200 font-medium">{sys.name}</span>
                                    {' · '}
                                    {sys.economy}
                                    {' · '}
                                    {sys.security}
                                    {doesSystemHaveMiningCluster(sys) ? ' · Mining Belt' : ''}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundFX.playClick();
                                      onSelectSystem(sys.id);
                                      setWireDropdownOpen(false);
                                    }}
                                    className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/40 text-amber-300 hover:bg-amber-400/25 text-[10px] font-medium cursor-pointer transition-colors"
                                  >
                                    <MapPin className="w-2.5 h-2.5" />
                                    <span>Inspect</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Compact Single-Line Live Wire Bar (Events, Logs & Others) */}
            <div className="h-9 bg-[#0E0E10] border border-[#242428] rounded-[10px] flex items-center overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setWireDropdownOpen((prev) => !prev);
                }}
                aria-expanded={wireDropdownOpen}
                className={`px-2.5 h-full flex items-center gap-1.5 border-r border-[#242428] text-[10px] font-mono font-semibold shrink-0 cursor-pointer transition-colors ${
                  wireDropdownOpen
                    ? 'bg-amber-400 text-zinc-950'
                    : 'bg-[#161618] hover:bg-[#1E1E22] text-amber-400'
                }`}
                title="Open Galactic Wire & Log Feed"
              >
                <Radio className="w-3 h-3" />
                <span>WIRE</span>
                <span
                  className={`tabular-nums ${
                    wireDropdownOpen ? 'text-zinc-900' : 'text-zinc-400'
                  }`}
                >
                  {wireFeedItems.length}
                </span>
              </button>

              <div
                className="galactic-ticker-wrap flex-1 min-w-0 overflow-hidden"
                title="Hover to pause · Click any wire item for more info"
              >
                <div
                  className="galactic-ticker-track"
                  style={
                    {
                      '--ticker-duration': `${tickerDurationSec}s`,
                    } as React.CSSProperties
                  }
                >
                  {[0, 1].map((dupIndex) => (
                    <div
                      key={dupIndex}
                      aria-hidden={dupIndex === 1}
                      className="flex items-center gap-5 pr-5 whitespace-nowrap"
                    >
                      {tickerItems.map((item) => (
                        <button
                          key={`${dupIndex}-${item.id}`}
                          type="button"
                          tabIndex={dupIndex === 1 ? -1 : 0}
                          onClick={() => {
                            soundFX.playClick();
                            setWireDropdownOpen(true);
                            setWireFilter('all');
                            setExpandedWireIds((prev) => ({
                              ...prev,
                              [item.id]: true,
                            }));
                          }}
                          className="inline-flex items-center gap-1.5 text-[11px] hover:underline decoration-amber-400/60 cursor-pointer"
                        >
                          <span
                            className={`font-mono font-medium tabular-nums ${
                              item.tone === 'alert'
                                ? 'text-rose-400'
                                : item.tone === 'boom'
                                ? 'text-emerald-400'
                                : 'text-amber-400'
                            }`}
                          >
                            {item.tag}
                          </span>
                          <span className="text-zinc-300">{item.text}</span>
                          <span className="text-zinc-600 pl-1" aria-hidden="true">
                            ·
                          </span>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setWireDropdownOpen((prev) => !prev);
                }}
                aria-label="Toggle Wire Feed Dropdown"
                className="px-2 h-full flex items-center gap-1 border-l border-[#242428] bg-[#161618] hover:bg-[#1E1E22] text-[10px] font-medium text-zinc-300 hover:text-amber-400 shrink-0 cursor-pointer transition-colors"
                title={wireDropdownOpen ? 'Close Wire Feed' : 'Open Wire Feed & More Info'}
              >
                <span className="hidden sm:inline">More</span>
                {wireDropdownOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
};
