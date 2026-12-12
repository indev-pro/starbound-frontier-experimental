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
  RoutePlan,
  findShortestRoute,
  getUnderworldFrontInfo,
} from '../engine/economyEngine';
import {
  EconomyType,
  GalaxyState,
  PlayerState,
  TravelAnimationState,
} from '../types/game';
import { drawShipSprite, subscribeShipSprites } from '../utils/shipSprite';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';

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
		  className="absolute bottom-14 lg:bottom-3 left-3 sm:left-4 z-20 flex items-center gap-1.5 bg-[#161618] border border-[#242428] rounded-[12px] p-1 shadow-2xl"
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
          <div className="hidden lg:flex absolute bottom-3 right-4 items-center gap-3 bg-[#161618] border border-[#242428] rounded-[12px] py-2.5 px-3.5 text-[11px] text-zinc-400">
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
    </div>
  );
};
