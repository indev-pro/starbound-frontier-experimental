import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, MapPin, Radio, X } from 'lucide-react';
import { doesSystemHaveMiningCluster, getUnderworldFrontInfo } from '../engine/economyEngine';
import { formatSecurityLabel } from '../engine/galaxyGenerator';
import { GalaxyState, PlayerState, StarSystem } from '../types/game';
import { formatGameDate, formatGameDateWithDay } from '../utils/date';
import { useRightClickBack } from '../utils/rightClickBack';
import { soundFX } from '../utils/sound';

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

interface BottomWireTickerProps {
  galaxy: GalaxyState;
  player: PlayerState;
  onSelectSystem: (systemId: string) => void;
  placement?: 'top' | 'bottom';
}

export const BottomWireTicker: React.FC<BottomWireTickerProps> = ({
  galaxy,
  player,
  onSelectSystem,
  placement = 'top',
}) => {
  const [wireDropdownOpen, setWireDropdownOpen] = useState(false);
  const [wireFilter, setWireFilter] = useState<'all' | 'log' | 'event' | 'other'>('all');
  const [expandedWireIds, setExpandedWireIds] = useState<Record<string, boolean>>({});
  const wireRef = useRef<HTMLDivElement | null>(null);

  useRightClickBack(
    wireDropdownOpen,
    () => {
      soundFX.playClick();
      setWireDropdownOpen(false);
    },
    60
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wireRef.current && !wireRef.current.contains(e.target as Node)) {
        setWireDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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
  }, [
    galaxy.systemOrder,
    galaxy.systems,
    galaxy.logs,
    galaxy.day,
    galaxy.seed,
    player.currentSystemId,
    player.activeContracts,
    player.intelCache,
  ]);

  const filteredWireItems = useMemo(() => {
    if (wireFilter === 'all') return wireFeedItems;
    return wireFeedItems.filter((item) => item.kind === wireFilter);
  }, [wireFeedItems, wireFilter]);

  const tickerDurationSec = useMemo(() => {
    const totalChars = wireFeedItems.reduce(
      (sum, item) => sum + item.tag.length + item.text.length + 12,
      0
    );
    return Math.max(56, Math.min(420, Math.round(totalChars * 0.18)));
  }, [wireFeedItems]);

  const toggleWireItemDetails = (itemId: string) => {
    soundFX.playClick();
    setWireDropdownOpen(true);
    setExpandedWireIds((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const isTopPlacement = placement === 'top';

  return (
    <div
      ref={wireRef}
      className="pointer-events-auto relative w-[min(560px,calc(100vw-24px))] h-8 rounded-[10px] bg-[#03070E]/92 backdrop-blur-[10px] border border-cyan-500/30 shadow-[0_0_20px_rgba(6,182,212,0.14)] z-[55] flex items-center justify-center px-2"
    >
      {/* Click-Only Wire Dropdown */}
      {wireDropdownOpen && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 w-[min(560px,calc(100vw-24px))] max-h-[min(400px,54vh)] z-[60] rounded-[14px] bg-[#040912]/96 backdrop-blur-[10px] border border-cyan-500/40 shadow-[0_0_28px_rgba(6,182,212,0.2)] flex flex-col overflow-hidden ${
            isTopPlacement ? 'top-[calc(100%+8px)]' : 'bottom-[calc(100%+52px)]'
          }`}
        >
          <div className="shrink-0 px-3.5 py-2.5 border-b border-cyan-500/20 bg-[#060C16]/90 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Radio className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span
                className="text-xs font-semibold text-cyan-50 truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Galactic Wire &amp; Captain&apos;s Log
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
                className="px-2 py-0.5 text-[11px] rounded bg-[#0A111D] border border-cyan-500/30 text-cyan-100 focus:outline-none focus:border-cyan-400 cursor-pointer"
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
                className="p-1 rounded text-cyan-300/75 hover:text-cyan-100 hover:bg-cyan-950/50 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
            {filteredWireItems.length === 0 ? (
              <div className="text-xs text-zinc-400 py-4 text-center">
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
                    className="rounded-lg border border-cyan-500/20 bg-[#070E18]/90 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleWireItemDetails(item.id)}
                      aria-expanded={isExpanded}
                      className="w-full px-2.5 py-2 flex items-start justify-between gap-2 text-left hover:bg-cyan-950/30 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums">
                          <span
                            className={`px-1.5 py-0.2 rounded border ${
                              item.tone === 'alert'
                                ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                                : item.tone === 'boom'
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                : 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300'
                            }`}
                          >
                            {item.badge}
                          </span>
                          <span className="text-zinc-500">{formatGameDate(item.day)}</span>
                          {sys && (
                            <span className="text-amber-300/90 truncate">· {sys.name}</span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-200 leading-snug line-clamp-2">
                          {item.text}
                        </div>
                      </div>
                      <span className="shrink-0 mt-0.5 text-cyan-300/75 inline-flex items-center gap-0.5 text-[10px]">
                        <span>More</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="px-2.5 py-2 border-t border-cyan-500/20 bg-[#03070D] text-[11px] space-y-1.5">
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

                        <p className="text-zinc-200 leading-relaxed">{item.text}</p>

                        {item.extraDetail && (
                          <p className="text-[10px] text-cyan-200/80 leading-relaxed">
                            {item.extraDetail}
                          </p>
                        )}

                        {ev && (
                          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px] font-mono tabular-nums">
                            <div className="px-2 py-1 rounded bg-[#08101C] border border-cyan-500/20">
                              <span className="text-zinc-500 font-sans block">Price Impact</span>
                              <span
                                className={
                                  priceDeltaPct >= 0 ? 'text-amber-400' : 'text-emerald-400'
                                }
                              >
                                {priceDeltaPct > 0 ? `+${priceDeltaPct}%` : `${priceDeltaPct}%`}
                              </span>
                            </div>
                            <div className="px-2 py-1 rounded bg-[#08101C] border border-cyan-500/20">
                              <span className="text-zinc-500 font-sans block">Duration</span>
                              <span className="text-zinc-200">{ev.daysRemaining}d remaining</span>
                            </div>
                            {ev.affectedClasses.length > 0 && (
                              <div className="col-span-2 px-2 py-1 rounded bg-[#08101C] border border-cyan-500/20 text-zinc-300 font-sans">
                                <span className="text-zinc-500">Affected Goods: </span>
                                {ev.affectedClasses.join(', ')}
                              </div>
                            )}
                          </div>
                        )}

                        {sys && (
                          <div className="pt-1 flex items-center justify-between gap-2 border-t border-cyan-500/15">
                            <div className="text-[10px] text-zinc-400 truncate">
                              <span className="text-zinc-200 font-medium">{sys.name}</span>
                              {' · '}
                              {sys.economy}
                              {' · '}
                              {formatSecurityLabel(sys.security)}
                              {doesSystemHaveMiningCluster(sys) ? ' · Mining Belt' : ''}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                onSelectSystem(sys.id);
                                setWireDropdownOpen(false);
                              }}
                              className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/45 text-cyan-200 hover:bg-cyan-500/25 text-[10px] font-medium cursor-pointer transition-colors"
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

      {/* Centered Compact Ticker Strip */}
      <div className="w-full h-full flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setWireDropdownOpen((prev) => !prev);
          }}
          aria-expanded={wireDropdownOpen}
          className={`px-2.5 h-6 rounded flex items-center gap-1.5 text-[10px] font-mono font-semibold shrink-0 cursor-pointer border transition-colors ${
            wireDropdownOpen
              ? 'bg-cyan-400 text-zinc-950 border-cyan-300'
              : 'bg-[#08101A] hover:bg-cyan-950/60 text-cyan-300 border-cyan-500/35'
          }`}
          title="Open Galactic Wire & Log Feed"
        >
          <Radio className="w-3 h-3" />
          <span>WIRE</span>
          <span
            className={`tabular-nums ${
              wireDropdownOpen ? 'text-zinc-900' : 'text-amber-300'
            }`}
          >
            {wireFeedItems.length}
          </span>
        </button>

        <div
          className="galactic-ticker-wrap flex-1 min-w-0 overflow-hidden"
          title="Hover to pause · Click any dispatch for more info"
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
                {wireFeedItems.map((item) => (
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
                    className="inline-flex items-center gap-1.5 text-[11px] hover:underline decoration-cyan-400/60 cursor-pointer"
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
          className="px-2 h-6 rounded flex items-center gap-1 border border-cyan-500/30 bg-[#08101A] hover:bg-cyan-950/60 text-[10px] font-medium text-cyan-200 hover:text-amber-300 shrink-0 cursor-pointer transition-colors"
          title={wireDropdownOpen ? 'Close Wire Feed' : 'Open Wire Feed & More Info'}
        >
          <span className="hidden sm:inline">More</span>
          {isTopPlacement ? (
            wireDropdownOpen ? (
              <ChevronUp className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )
          ) : wireDropdownOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-amber-300" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </div>
  );
};
