import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Menu } from 'lucide-react';
import {
  COMMODITY_MAP,
  JOB_LICENSES,
  MODULE_TRANSFER_FEE,
  SHIP_CLASSES,
  SHIP_UPGRADES,
} from './data/commodities';
import {
  advanceEconomyDays,
  applyMortgagePrincipalPayment,
  computeMortgageDailyBreakdown,
  createBountyContractEncounter,
  createPirateBlockadeEncounter,
  createRepublicCharterMortgage,
  depositToWarehouse,
  extractFromMiningCluster,
  findShortestRoute,
  generateTravelEncounter,
  getFuelUnitCost,
  getJumpCost,
  getPassengersUsed,
  getPortAdministration,
  getPortLedgerSpecs,
  getShipStats,
  isBankAvailableAtSystem,
  rentWarehouseLocker,
  REPAIR_COST_PER_POINT,
  REPUBLIC_MORTGAGE_DAILY_INTEREST_RATE,
  RoutePlan,
  scanSystemsFromCurrent,
  withdrawFromWarehouse,
} from './engine/economyEngine';
import {
  buildCombatOutcomeSummary,
  createCombatSession,
  executeCombatTurn,
} from './engine/combatEngine';
import { computeMarketPrice, generateGalaxy, getEconomyProfile } from './engine/galaxyGenerator';
import {
  DEFAULT_CAREER_STATS,
  TOTAL_MILESTONES,
  applyMilestoneEvaluation,
} from './data/milestones';
import {
  CombatActionType,
  CombatState,
  CombatSubsystem,
  Contract,
  Difficulty,
  EncounterOption,
  EncounterResultSummary,
  GalaxySize,
  GalaxyState,
  GameScreen,
  JobLicense,
  LandingTab,
  ManufacturingRecipe,
  PlayerState,
  SaveSlotId,
  SaveSlotSummary,
  StarSystem,
  TravelAnimationState,
  TravelEncounter,
} from './types/game';
import {
  deleteSaveSlot,
  formatSlotLabel,
  getMostRecentSlotId,
  listSlotSummaries,
  loadSaveFromSlot,
  migrateLegacySaveIfNeeded,
  saveGameToSlot,
  setLastActiveSlotId,
} from './utils/saveSlots';
import { soundFX } from './utils/sound';
import { getGameSettings } from './utils/gameSettings';
import { TitleScreen } from './components/TitleScreen';
import { GalaxyMapCanvas } from './components/GalaxyMapCanvas';
import { MarketPanel } from './components/MarketPanel';
import { EncounterModal } from './components/EncounterModal';
import { PlayerStatusBar } from './components/PlayerStatusBar';
import { PlayerInfoModal, ProfileTab } from './components/PlayerInfoModal';
import { SystemLandingModal } from './components/SystemLandingModalnew';
import { SpaceportFacilityModal } from './components/SpaceportFacilityModal';
import { BottomWireTicker } from './components/BottomWireTicker';
import { OperationsManualModal } from './components/TradersGuideModal';
import { SaveSlotsModal } from './components/SaveSlotsModal';
import { SystemMenuModal } from './components/SystemMenuModal';
import { StarfieldBackground } from './components/StarfieldBackground';
import { LoadingOverlay } from './components/LoadingOverlay';

type BottomDrawerMode = 'system' | 'facility' | 'market' | null;

function initSlotSummaries(): Record<SaveSlotId, SaveSlotSummary | null> {
  migrateLegacySaveIfNeeded();
  return listSlotSummaries();
}

function applyPortDockingSettlement(
  galaxyState: GalaxyState,
  playerState: PlayerState,
  targetSystem: StarSystem
): {
  galaxy: GalaxyState;
  player: PlayerState;
  feeCharged: number;
  feeExpected: number;
  isCore: boolean;
} {
  const ledger = getPortLedgerSpecs(targetSystem);
  const feeExpected = ledger.dockingFee;
  if (feeExpected <= 0) {
    return {
      galaxy: galaxyState,
      player: playerState,
      feeCharged: 0,
      feeExpected: 0,
      isCore: ledger.isCore,
    };
  }

  const walletAvail = Math.max(0, playerState.credits);
  const vaultAvail = ledger.isAutomatedLedger ? Math.max(0, playerState.bankBalance ?? 0) : 0;
  const paid = Math.min(feeExpected, walletAvail + vaultAvail);
  const fromWallet = Math.min(walletAvail, paid);
  const fromVault = paid - fromWallet;

  const nextPlayer: PlayerState = {
    ...playerState,
    credits: walletAvail - fromWallet,
    ...(fromVault > 0 ? { bankBalance: vaultAvail - fromVault } : {}),
  };

  const nextGalaxy: GalaxyState =
    paid > 0
      ? {
          ...galaxyState,
          logs: [
            {
              id: `dock_${galaxyState.day}_${targetSystem.id}_${Date.now()}`,
              day: galaxyState.day,
              type: 'travel',
              message: `${
                ledger.isCore ? 'Automated Republic Port Ledger' : 'Outpost Pad'
              } deducted ${paid.toLocaleString()} cr docking fee at ${targetSystem.name}.`,
            },
            ...galaxyState.logs.slice(0, 59),
          ],
        }
      : galaxyState;

  return {
    galaxy: nextGalaxy,
    player: nextPlayer,
    feeCharged: paid,
    feeExpected,
    isCore: ledger.isCore,
  };
}

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [drawerMode, setDrawerMode] = useState<BottomDrawerMode>(null);
  const [slotSummaries, setSlotSummaries] = useState<
    Record<SaveSlotId, SaveSlotSummary | null>
  >(() => initSlotSummaries());
  const [activeSlotId, setActiveSlotId] = useState<SaveSlotId>(() => {
    const initial = initSlotSummaries();
    return getMostRecentSlotId(initial) ?? 'slot_1';
  });

  const [galaxy, setGalaxy] = useState<GalaxyState | null>(null);
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [selectedSystemId, setSelectedSystemId] = useState<string>('sys_0');
  const [showPlayerInfo, setShowPlayerInfo] = useState(false);
  const [playerInfoTab, setPlayerInfoTab] = useState<ProfileTab>('VESSEL');
  const [showGuide, setShowGuide] = useState(false);
  const [showSaveSlots, setShowSaveSlots] = useState(false);
  const [showSystemMenu, setShowSystemMenu] = useState(false);
  const [landingSubTab, setLandingSubTab] = useState<LandingTab>('OVERVIEW');
  const [flightSchoolCourse, setFlightSchoolCourse] = useState<JobLicense | null>(null);
  const [pausedRoutePath, setPausedRoutePath] = useState<string[]>([]);
  const [marketInitialSubTab, setMarketInitialSubTab] = useState<
    'exchange' | 'warehouse' | 'ledger' | 'manufacturing' | 'offgrid'
  >('exchange');

  const [travelAnim, setTravelAnim] = useState<TravelAnimationState | null>(null);
  const [pendingEncounter, setPendingEncounter] = useState<{
    encounter: TravelEncounter;
    remainingPath: string[];
    fromPort?: boolean;
    combat?: CombatState;
    result?: EncounterResultSummary;
  } | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'good' | 'warn' } | null>(
    null
  );

  const [sessionKey, setSessionKey] = useState(0);
  const [loadingOverlay, setLoadingOverlay] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);
  const transitionTimersRef = useRef<number[]>([]);
  const skipNextAutoSaveRef = useRef(false);
  const galaxyRef = useRef(galaxy);
  const playerRef = useRef(player);
  const travelAnimRef = useRef(travelAnim);
  galaxyRef.current = galaxy;
  playerRef.current = player;
  travelAnimRef.current = travelAnim;

  const noticeTimeoutRef = useRef<number | null>(null);
  const showNotice = useCallback((text: string, tone: 'info' | 'good' | 'warn' = 'info') => {
    if (!getGameSettings().showToasts && tone !== 'warn') return;
    setNotice({ text, tone });
    if (noticeTimeoutRef.current) {
      window.clearTimeout(noticeTimeoutRef.current);
    }
    noticeTimeoutRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 3600);
  }, []);

  useEffect(() => {
    return () => {
      transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
      if (noticeTimeoutRef.current) {
        window.clearTimeout(noticeTimeoutRef.current);
      }
    };
  }, []);

  const runTransition = useCallback(
    (title: string, subtitle: string, work: () => void, durationMs = 460) => {
      transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
      transitionTimersRef.current = [];
      setLoadingOverlay({ title, subtitle });

      const t1 = window.setTimeout(() => {
        work();
        const t2 = window.setTimeout(() => {
          setLoadingOverlay(null);
        }, durationMs);
        transitionTimersRef.current.push(t2);
      }, 60);
      transitionTimersRef.current.push(t1);
    },
    []
  );

  // Evaluate milestones & auto-save whenever player & galaxy update in active play
  useEffect(() => {
    if (screen !== 'PLAYING' || !player || !galaxy) return;

    const evaluated = applyMilestoneEvaluation(player, galaxy);
    if (evaluated.changed) {
      setPlayer(evaluated.player);
      setGalaxy(evaluated.galaxy);
      if (evaluated.newlyUnlocked.length > 0) {
        soundFX.playSuccess();
        const first = evaluated.newlyUnlocked[0];
        const extra =
          evaluated.newlyUnlocked.length > 1
            ? ` (+${evaluated.newlyUnlocked.length - 1} more)`
            : '';
        showNotice(
          `Milestone Unlocked: ${first.title} — Title "${first.captainTitle}"${extra}`,
          'good'
        );
      }
      return;
    }

    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }

    saveGameToSlot(activeSlotId, player, galaxy);
  }, [screen, player, galaxy, activeSlotId, showNotice]);

  const shipStats = useMemo(() => {
    if (!player) return null;
    return getShipStats(player.ship, player.activeContracts);
  }, [player]);

  const mostRecentSlotId = useMemo(
    () => getMostRecentSlotId(slotSummaries),
    [slotSummaries]
  );

  const handleStartNewGame = (config: {
    targetSlotId: SaveSlotId;
    captainName: string;
    shipName: string;
    portraitPath?: string;
    seed: string;
    size: GalaxySize;
    difficulty: Difficulty;
    startingShipId: string;
    mortgagePrincipal: number;
    dailyInterestRate?: number;
  }) => {
    runTransition(
      'Charting New Sector',
      `${config.captainName || 'Captain'} · ${formatSlotLabel(config.targetSlotId)}`,
      () => {
        const chosenShip =
          SHIP_CLASSES.find((s) => s.id === config.startingShipId) ?? SHIP_CLASSES[0];
        const cleanLoan = Math.max(5000, Math.round(config.mortgagePrincipal ?? 0));
        const launchCredits = Math.max(0, cleanLoan - chosenShip.baseCost);
        const loanRate = config.dailyInterestRate ?? REPUBLIC_MORTGAGE_DAILY_INTEREST_RATE;
        const mortgage = createRepublicCharterMortgage(cleanLoan, 1, loanRate);
        const breakdown = computeMortgageDailyBreakdown(cleanLoan, loanRate);

        const { galaxy: newGalaxy, player: newPlayer } = generateGalaxy(
          config.seed,
          config.size,
          config.difficulty,
          config.captainName,
          chosenShip.id,
          config.shipName,
          {
            startingCredits: launchCredits,
            mortgage,
            portraitPath: config.portraitPath,
          }
        );
        const evaluated = applyMilestoneEvaluation(newPlayer, newGalaxy);
        skipNextAutoSaveRef.current = true;
        setActiveSlotId(config.targetSlotId);
        setGalaxy(evaluated.galaxy);
        setPlayer(evaluated.player);
        setSelectedSystemId(evaluated.player.currentSystemId);
        setTravelAnim(null);
        setPendingEncounter(null);
        setShowPlayerInfo(false);
        setPlayerInfoTab('VESSEL');
        setShowSaveSlots(false);
        setShowGuide(false);
        setShowSystemMenu(false);
        setLandingSubTab('OVERVIEW');
        setPausedRoutePath([]);
        setDrawerMode(null);
        setSessionKey((k) => k + 1);
        setScreen('PLAYING');
        const saved = saveGameToSlot(
          config.targetSlotId,
          evaluated.player,
          evaluated.galaxy
        );
        if (saved.ok && saved.summary) {
          const summary = saved.summary;
          setSlotSummaries((prev) => ({
            ...prev,
            [config.targetSlotId]: summary,
          }));
        }
        if (cleanLoan > 0) {
          showNotice(
            `Charter signed aboard ${evaluated.player.ship.customName} — ${launchCredits.toLocaleString()} cr ready (${breakdown.minDailyPayment.toLocaleString()} cr/d midnight mortgage).`,
            'good'
          );
        } else {
          showNotice(
            `Launched aboard ${evaluated.player.ship.customName} with ${launchCredits.toLocaleString()} cr (${formatSlotLabel(config.targetSlotId)}).`,
            'info'
          );
        }
      }
    );
  };

  const handleContinueSlot = (slotId: SaveSlotId) => {
    const loaded = loadSaveFromSlot(slotId);
    if (!loaded) return;
    runTransition(
      'Loading Voyage Data',
      `${formatSlotLabel(slotId)} · ${loaded.player.captainName}`,
      () => {
        skipNextAutoSaveRef.current = true;
        setActiveSlotId(slotId);
        setGalaxy(loaded.galaxy);
        setPlayer(loaded.player);
        setSelectedSystemId(loaded.player.currentSystemId);
        setTravelAnim(null);
        setPendingEncounter(null);
        setShowPlayerInfo(false);
        setPlayerInfoTab('VESSEL');
        setShowSaveSlots(false);
        setShowGuide(false);
        setShowSystemMenu(false);
        setLandingSubTab('OVERVIEW');
        setPausedRoutePath([]);
        setDrawerMode(null);
        setNotice(null);
        setSessionKey((k) => k + 1);
        setScreen('PLAYING');
        setSlotSummaries(listSlotSummaries());
      }
    );
  };

  const handleExitToTitle = useCallback(
    (saveFirst: boolean) => {
      const currentPlayer = playerRef.current;
      const currentGalaxy = galaxyRef.current;
      runTransition(
        saveFirst ? 'Saving & Returning to Title' : 'Returning to Start Menu',
        saveFirst
          ? `Archiving ${formatSlotLabel(activeSlotId)} flight recorder`
          : 'Closing active sector telemetry',
        () => {
          if (noticeTimeoutRef.current) {
            window.clearTimeout(noticeTimeoutRef.current);
            noticeTimeoutRef.current = null;
          }
          setNotice(null);
          if (saveFirst && currentPlayer && currentGalaxy) {
            saveGameToSlot(activeSlotId, currentPlayer, currentGalaxy);
          }
          setTravelAnim(null);
          setPendingEncounter(null);
          setShowGuide(false);
          setShowSaveSlots(false);
          setShowSystemMenu(false);
          setShowPlayerInfo(false);
          setPlayerInfoTab('VESSEL');
          setDrawerMode(null);
          setLandingSubTab('OVERVIEW');
          setPausedRoutePath([]);
          setSlotSummaries(listSlotSummaries());
          setScreen('TITLE_MENU');
        },
        380
      );
    },
    [activeSlotId, runTransition]
  );

  const handleDeleteSlot = (slotId: SaveSlotId) => {
    const updated = deleteSaveSlot(slotId);
    setSlotSummaries(updated);
    showNotice(`Deleted ${formatSlotLabel(slotId)}.`, 'info');
  };

  const handleQuickSave = () => {
    if (!player || !galaxy) return;
    const saved = saveGameToSlot(activeSlotId, player, galaxy);
    if (saved.ok && saved.summary) {
      setSlotSummaries((prev) => ({
        ...prev,
        [activeSlotId]: saved.summary,
      }));
      showNotice(`Game quick-saved to ${formatSlotLabel(activeSlotId)}.`, 'good');
    } else {
      showNotice('Failed to quick-save game.', 'warn');
    }
  };

  const handleSaveCopyToSlot = (targetSlotId: SaveSlotId) => {
    if (!player || !galaxy) return;
    const saved = saveGameToSlot(targetSlotId, player, galaxy);
    setLastActiveSlotId(activeSlotId);
    if (saved.ok && saved.summary) {
      const summary = saved.summary;
      setSlotSummaries((prev) => ({
        ...prev,
        [targetSlotId]: summary,
      }));
      showNotice(`Saved copy of voyage to ${formatSlotLabel(targetSlotId)}.`, 'good');
    } else if (saved.error) {
      showNotice(saved.error, 'warn');
    }
  };

  const completeHop = useCallback(
    (
      fromId: string,
      toId: string,
      remainingPath: string[],
      currentGalaxy: GalaxyState,
      currentPlayer: PlayerState
    ) => {
      const fromSys = currentGalaxy.systems[fromId];
      const toSys = currentGalaxy.systems[toId];
      const stats = getShipStats(currentPlayer.ship, currentPlayer.activeContracts);
      const jump = getJumpCost(fromSys, toSys, stats.effectiveJumpEfficiency);

      const visitedList = currentPlayer.visitedSystemIds ?? Object.keys(currentPlayer.intelCache);
      const wasVisitedBefore = visitedList.includes(toId);
      const nextVisitedList = wasVisitedBefore ? visitedList : [...visitedList, toId];

      const movedPlayer: PlayerState = {
        ...currentPlayer,
        currentSystemId: toId,
        visitedSystemIds: nextVisitedList,
        systemsVisited: nextVisitedList.length,
        transponderJumps: Math.max(0, (currentPlayer.transponderJumps ?? 0) - 1),
        ship: {
          ...currentPlayer.ship,
          fuel: Math.max(0, currentPlayer.ship.fuel - jump.fuelCost),
        },
      };

      const movedGalaxy: GalaxyState = {
        ...currentGalaxy,
        logs: [
          {
            id: `jump_${currentGalaxy.day}_${toId}_${Date.now()}`,
            day: currentGalaxy.day + jump.days,
            type: 'travel',
            message: `Jumped from ${fromSys.name} to ${toSys.name} (${jump.fuelCost} fuel, ${jump.days}d).`,
          },
          ...currentGalaxy.logs,
        ],
      };

      const advanced = advanceEconomyDays(movedGalaxy, movedPlayer, jump.days);
      const mortgageShortfall =
        (advanced.player.mortgage?.missedPayments ?? 0) >
        (currentPlayer.mortgage?.missedPayments ?? 0);

      // Check for procedural mid-transit encounter
      const encounter = generateTravelEncounter(
        advanced.galaxy.systems[toId],
        advanced.player,
        advanced.galaxy.day,
        advanced.galaxy.difficulty,
        fromSys
      );

      if (encounter) {
        setGalaxy(advanced.galaxy);
        setPlayer(advanced.player);
        soundFX.playAlert();
        setTravelAnim(null);
        setPendingEncounter({
          encounter,
          remainingPath,
        });
        return;
      }

      if (remainingPath.length > 1) {
        setGalaxy(advanced.galaxy);
        setPlayer(advanced.player);
        setTravelAnim({
          path: remainingPath,
          currentHopIndex: 0,
          progress: 0,
          finalDestinationId: remainingPath[remainingPath.length - 1],
        });
      } else {
        const destSys = advanced.galaxy.systems[toId] ?? toSys;
        const docked = applyPortDockingSettlement(advanced.galaxy, advanced.player, destSys);
        setGalaxy(docked.galaxy);
        setPlayer(docked.player);
        setTravelAnim(null);
        setSelectedSystemId(toId);
        if (getGameSettings().autoOpenSpaceport) {
          setLandingSubTab('OVERVIEW');
          setDrawerMode('system');
        }
        soundFX.playSuccess();
        const dockTag =
          docked.feeCharged > 0
            ? ` (-${docked.feeCharged.toLocaleString()} cr ${
                docked.isCore ? 'port dock fee' : 'pad fee'
              })`
            : !docked.isCore
            ? ' (Free Frontier pad)'
            : '';
        if (mortgageShortfall) {
          showNotice(
            `Docked at ${destSys.name}${dockTag}. Alert: Mortgage auto-draft shortfall — unpaid interest capitalized.`,
            'warn'
          );
        } else {
          showNotice(`Docked at ${destSys.name}${dockTag}.`, 'info');
        }
      }
    },
    [showNotice]
  );

  // Animate hyperlane hops smoothly

  const travelHopKey = travelAnim
    ? `${travelAnim.path.join('>')}_${travelAnim.currentHopIndex}`
    : null;

  useEffect(() => {
    if (!travelHopKey) return;
    let frameId = 0;
    let lastTime = performance.now();
    let active = true;

    const step = (now: number) => {
      if (!active) return;
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const current = travelAnimRef.current;
      if (!current) return;

      const nextProgress = current.progress + dt * 2.1; // ~0.48s per hop
      if (nextProgress >= 1) {
        const fromId = current.path[current.currentHopIndex];
        const toId = current.path[current.currentHopIndex + 1];
        const rest = current.path.slice(current.currentHopIndex + 1);
        travelAnimRef.current = null;
        setTravelAnim(null);
        if (galaxyRef.current && playerRef.current) {
          completeHop(fromId, toId, rest, galaxyRef.current, playerRef.current);
        }
        return;
      }

      const nextState = { ...current, progress: nextProgress };
      travelAnimRef.current = nextState;
      setTravelAnim(nextState);
      frameId = requestAnimationFrame(step);
    };

    frameId = requestAnimationFrame(step);
    return () => {
      active = false;
      cancelAnimationFrame(frameId);
    };
  }, [travelHopKey, completeHop]);

  const handleJumpToSystem = (route: RoutePlan) => {
    if (!player || !galaxy || travelAnim || pendingEncounter) return;
    if (!route.reachable || route.path.length < 2) return;
    if (player.ship.fuel < route.totalFuel) {
      soundFX.playAlert();
      showNotice('Insufficient reactor fuel for this route.', 'warn');
      return;
    }
    setDrawerMode(null);
    setShowPlayerInfo(false);
    soundFX.playJump();
    setTravelAnim({
      path: route.path,
      currentHopIndex: 0,
      progress: 0,
      finalDestinationId: route.path[route.path.length - 1],
    });
  };

  const handlePlotAndJump = (targetSystemId: string) => {
    if (!player || !galaxy || !shipStats || travelAnim || pendingEncounter) return;
    setSelectedSystemId(targetSystemId);
    setLandingSubTab('OVERVIEW');
    setDrawerMode(null);
    setShowPlayerInfo(false);

    if (targetSystemId === player.currentSystemId) {
      showNotice(`Already docked at ${galaxy.systems[targetSystemId]?.name ?? 'destination'}.`, 'info');
      return;
    }

    const route = findShortestRoute(
      galaxy.systems,
      player.currentSystemId,
      targetSystemId,
      shipStats.effectiveJumpEfficiency
    );
    if (!route.reachable || route.path.length < 2) {
      soundFX.playAlert();
      showNotice('No charted hyperlane route to this destination.', 'warn');
      return;
    }
    if (player.ship.fuel < route.totalFuel) {
      soundFX.playAlert();
      showNotice(
        `Course plotted to ${galaxy.systems[targetSystemId]?.name ?? 'destination'} — need ${route.totalFuel} fuel (${player.ship.fuel} aboard).`,
        'warn'
      );
      return;
    }
    handleJumpToSystem(route);
  };

  const triggerKeyboardJumpRef = useRef<() => void>(() => {});
  triggerKeyboardJumpRef.current = () => {
    if (
      screen !== 'PLAYING' ||
      !player ||
      !galaxy ||
      !shipStats ||
      loadingOverlay ||
      pendingEncounter ||
      travelAnim ||
      showPlayerInfo ||
      showGuide ||
      showSaveSlots ||
      showSystemMenu ||
      drawerMode !== null
    ) {
      return;
    }

    if (!selectedSystemId || selectedSystemId === player.currentSystemId) {
      soundFX.playClick();
      showNotice('Select a destination system on the map, then press J to jump.', 'info');
      return;
    }

    const route = findShortestRoute(
      galaxy.systems,
      player.currentSystemId,
      selectedSystemId,
      shipStats.effectiveJumpEfficiency
    );
    if (!route.reachable || route.path.length < 2) {
      soundFX.playAlert();
      showNotice('No charted hyperlane route to this system.', 'warn');
      return;
    }

    handleJumpToSystem(route);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() !== 'j') return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      e.preventDefault();
      triggerKeyboardJumpRef.current();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Resolve Travel Encounter Choice
  const handleChooseEncounterOption = (option: EncounterOption) => {
    if (!pendingEncounter || !player || !galaxy) return;
    const { encounter, remainingPath } = pendingEncounter;
    const stats = getShipStats(player.ship, player.activeContracts);
    const hullBefore = player.ship.hull;
    const creditsBefore = player.credits;
    const fuelBefore = player.ship.fuel;

    const nextPlayer: PlayerState = {
      ...player,
      ship: {
        ...player.ship,
        cargo: { ...player.ship.cargo },
      },
    };
    const nextGalaxy: GalaxyState = {
      ...galaxy,
      systems: { ...galaxy.systems },
      logs: [...galaxy.logs],
    };

    const sys = nextGalaxy.systems[encounter.systemId];
    let logMsg = '';
    let bannerMsg = '';
    let tone: 'info' | 'good' | 'warn' = 'info';

    let isCombat = false;
    let victory = true;
    let outcomeLabel = 'Encounter Cleared';
    let headline = encounter.title;
    let summary = '';
    let cargoNote: string | undefined;
    let specialNote: string | undefined;

    switch (option.outcomeType) {
      case 'pay':
      case 'bribe': {
        const fee = option.costCredits ?? 0;
        nextPlayer.credits = Math.max(0, nextPlayer.credits - fee);
        if (fee === 0 && option.outcomeType === 'pay') {
          logMsg = `Corsair patrol near ${sys.name} stood down with zero tribute.`;
          bannerMsg = 'Safe passage granted!';
          tone = 'good';
          outcomeLabel = 'Safe Passage';
          headline = 'Corsair Patrol Cleared';
          summary = `Raiders near ${sys.name} cleared the corridor with zero tribute.`;
          soundFX.playSuccess();
        } else {
          logMsg = `Paid ${fee.toLocaleString()} cr during ${encounter.title} near ${sys.name}.`;
          bannerMsg = `Cleared encounter (-${fee.toLocaleString()} cr).`;
          outcomeLabel = option.outcomeType === 'bribe' ? 'Transit Expedited' : 'Tribute Paid';
          headline = `Cleared ${encounter.title}`;
          summary = `Transferred ${fee.toLocaleString()} cr to resolve the contact peacefully with zero hull damage.`;
          soundFX.playTrade();
        }
        break;
      }
      case 'comply': {
        const stims = nextPlayer.ship.cargo['neural_stims']?.quantity ?? 0;
        const isBreached = Boolean(encounter.stealthBreached);
        const hasTransponder = !isBreached && (nextPlayer.transponderJumps ?? 0) > 0;
        const isExplicitSpoof = option.id === 'spoof_transponder';
        const hasJammer = !isBreached && stats.stealthActive && stats.stealthMode === 'jammer';
        if (stims > 0 && hasJammer) {
          logMsg = `Subspace Scanner Jammer scrambled ${stims}t Restricted Stims during customs inspection at ${sys.name}.`;
          bannerMsg = 'Scanner Jammer spoofed customs scan!';
          tone = 'good';
          outcomeLabel = 'Jammer Spoofed Scan';
          headline = 'Manifest Cleared via ECM Spoofing';
          summary = `Your engaged Subspace Scanner Jammer scrambled cargo telemetry near ${sys.name}, passing inspection without alerting customs.`;
          soundFX.playSuccess();
        } else if ((stims > 0 && hasTransponder) || (isExplicitSpoof && hasTransponder)) {
          logMsg =
            stims > 0
              ? `Forged sector transponder masked ${stims}t Restricted Stims during customs inspection at ${sys.name}.`
              : `Forged sector transponder cleared customs inspection at ${sys.name}.`;
          bannerMsg = 'Spoofed transponder cleared customs!';
          tone = 'good';
          outcomeLabel = 'Transponder Spoofed';
          headline = 'Manifest Cleared via Spoofed ID';
          summary =
            stims > 0
              ? `Your forged sector transponder broadcast clean cargo telemetry near ${sys.name}, masking ${stims}t Restricted Stims and passing inspection cleanly.`
              : `Your forged sector transponder broadcast priority clearance codes near ${sys.name}, waving your hull straight through customs.`;
          specialNote = `Forged transponder active (${nextPlayer.transponderJumps} jump${
            (nextPlayer.transponderJumps ?? 0) === 1 ? '' : 's'
          } remaining).`;
          soundFX.playSuccess();
        } else if (stims > 0) {
          delete nextPlayer.ship.cargo['neural_stims'];
          const fine = Math.min(nextPlayer.credits, stims * 220 + (isBreached ? 520 : 300));
          nextPlayer.credits -= fine;
          logMsg = `Customs seized ${stims}t Restricted Stims${
            isBreached ? ' after breaching active stealth' : ''
          } and fined ${fine} cr.`;
          bannerMsg = `Contraband seized! Fined ${fine.toLocaleString()} cr.`;
          tone = 'warn';
          victory = false;
          outcomeLabel = isBreached ? 'Stealth Breached & Contraband Seized' : 'Contraband Seized';
          headline = 'Customs Inspection Violation';
          summary = `Customs patrol confiscated restricted cargo${
            isBreached ? ' after piercing your active stealth field' : ''
          } and assessed a ${fine.toLocaleString()} cr penalty.`;
          cargoNote = `Confiscated ${stims}t Restricted Stims from cargo hold.`;
          soundFX.playAlert();
        } else if (isBreached) {
          const fine = Math.min(nextPlayer.credits, 420);
          nextPlayer.credits -= fine;
          logMsg = `Authority patrol cited ${nextPlayer.ship.customName} ${fine} cr for active stealth evasion near ${sys.name}.`;
          bannerMsg = `Stealth evasion cited (-${fine.toLocaleString()} cr).`;
          tone = 'warn';
          victory = false;
          outcomeLabel = 'Stealth Citation Assessed';
          headline = 'Unlicensed Cloaking / ECM Violation';
          summary = `Your cargo hold was clear of contraband, but sector patrols logged an unauthorized stealth emission sweep near ${sys.name} and issued a ${fine.toLocaleString()} cr citation.`;
          soundFX.playAlert();
        } else {
          logMsg = `Passed sector customs inspection at ${sys.name} without incident.`;
          bannerMsg = 'Manifest cleared by customs.';
          tone = 'good';
          outcomeLabel = 'Manifest Cleared';
          headline = 'Inspection Passed';
          summary = `Sector customs verified your manifest near ${sys.name} with zero discrepancies.`;
          soundFX.playSuccess();
        }
        break;
      }
      case 'jettison': {
        const stims = nextPlayer.ship.cargo['neural_stims']?.quantity ?? 0;
        if (stims > 0) {
          delete nextPlayer.ship.cargo['neural_stims'];
          logMsg = `Jettisoned ${stims}t Restricted Stims into deep space to evade customs confiscation near ${sys.name}.`;
          bannerMsg = 'Contraband jettisoned. Search evaded.';
          tone = 'info';
          outcomeLabel = 'Contraband Jettisoned';
          headline = 'Inspection Clean';
          summary = `Dumped illegal cargo prior to scan lock, avoiding customs fines.`;
          cargoNote = `Jettisoned ${stims}t Restricted Stims into deep space.`;
          soundFX.playClick();
        } else {
          logMsg = `No contraband found to jettison near ${sys.name}.`;
          bannerMsg = 'Manifest clean.';
          tone = 'info';
          outcomeLabel = 'Manifest Clean';
          headline = 'No Contraband Aboard';
          summary = `Cargo hold verified clear of restricted goods near ${sys.name}.`;
          soundFX.playClick();
        }
        break;
      }
      case 'flee': {
        isCombat = encounter.kind === 'pirate' || Boolean(encounter.isBlockade);
        const escapeChance = Math.min(0.88, 0.35 + stats.enginePower * 0.06);
        if (Math.random() <= escapeChance) {
          logMsg = `Outran interceptors near ${sys.name} with zero hull damage.`;
          bannerMsg = 'Evasive burn succeeded!';
          tone = 'good';
          victory = true;
          outcomeLabel = 'Evaded Pursuit';
          headline = 'Clean Break Achieved';
          summary = `${nextPlayer.ship.customName}'s engines (Power ${stats.enginePower}) outpaced pursuing interceptors near ${sys.name}.`;
          soundFX.playSuccess();
        } else {
          const dmg = Math.max(12, Math.round(28 - stats.firepower * 1.2));
          nextPlayer.ship.hull = Math.max(0, nextPlayer.ship.hull - dmg);
          logMsg = `Took ${dmg} hull damage while breaking away near ${sys.name}.`;
          bannerMsg = `Hull hit during escape (-${dmg} Hull).`;
          tone = 'warn';
          victory = false;
          outcomeLabel = nextPlayer.ship.hull <= 0 ? 'Vessel Destroyed' : 'Escaped Under Fire';
          headline =
            nextPlayer.ship.hull <= 0
              ? 'Catastrophic Hull Breach During Escape'
              : 'Pursuit Break Took Weapons Fire';
          summary =
            nextPlayer.ship.hull <= 0
              ? `Enemy salvo overwhelmed your aft plating as ${nextPlayer.ship.customName} attempted to break lock.`
              : `Took ${dmg} hull damage from parting salvoes before clearing weapons range near ${sys.name}.`;
          soundFX.playAlert();
        }
        break;
      }
      case 'fight': {
        const combatSession = createCombatSession(
          encounter,
          sys,
          player,
          galaxy.difficulty
        );
        soundFX.playAlert();
        setPendingEncounter({
          ...pendingEncounter,
          combat: combatSession,
        });
        return;
      }
      case 'salvage': {
        const crFound = 280 + Math.floor(Math.random() * 440);
        const fuelFound = 12 + Math.floor(Math.random() * 14);
        nextPlayer.credits += crFound;
        nextPlayer.ship.fuel = Math.min(
          stats.maxFuel,
          nextPlayer.ship.fuel + fuelFound
        );
        const hitDebris = Math.random() < 0.28;
        if (hitDebris) {
          nextPlayer.ship.hull = Math.max(1, nextPlayer.ship.hull - 8);
          bannerMsg = `Salvaged ${crFound} cr & ${fuelFound} fuel (-8 Hull from debris).`;
          summary = `Recovered usable credits and refined reactor fuel from the hulk, though shifting wreckage clipped your hull.`;
        } else {
          bannerMsg = `Salvaged ${crFound} cr and ${fuelFound} fuel cells.`;
          summary = `Drone teams extracted intact credit chits and fuel canisters cleanly from the derelict freighter.`;
        }
        logMsg = `Salvaged drifting freighter near ${sys.name} (+${crFound} cr, +${fuelFound} fuel).`;
        tone = 'good';
        outcomeLabel = 'Salvage Recovered';
        headline = `Derelict Freighter Stripped`;
        soundFX.playSuccess();
        break;
      }
      case 'aid': {
        const reward = 360 + Math.floor(Math.random() * 240);
        nextPlayer.ship.fuel = Math.max(0, nextPlayer.ship.fuel - 10);
        nextPlayer.credits += reward;
        logMsg = `Aided distressed skiff near ${sys.name} (+${reward} cr).`;
        bannerMsg = `Skiff stabilized! +${reward} cr reward.`;
        tone = 'good';
        outcomeLabel = 'Distress Assist Complete';
        headline = `Mining Skiff Stabilized`;
        summary = `Transferred 10 units of emergency fuel to restart their reactor. The crew wired a gratitude stipend.`;
        soundFX.playSuccess();
        break;
      }
      case 'ignore':
      default:
        logMsg = `Continued past sector contact near ${sys.name}.`;
        bannerMsg = `Arrived at ${sys.name}.`;
        soundFX.playClick();
        break;
    }

    nextGalaxy.logs.unshift({
      id: `enc_res_${Date.now()}`,
      day: nextGalaxy.day,
      type: 'combat',
      message: logMsg,
    });

    setPlayer(nextPlayer);
    setGalaxy(nextGalaxy);
    showNotice(bannerMsg, tone);

    // If simply maintaining course / ignoring a passive contact, resume immediately
    if (option.outcomeType === 'ignore') {
      const fromPortFlag = Boolean(pendingEncounter.fromPort);
      setPendingEncounter(null);
      if (remainingPath.length > 1) {
        setGalaxy(nextGalaxy);
        setPlayer(nextPlayer);
        setTravelAnim({
          path: remainingPath,
          currentHopIndex: 0,
          progress: 0,
          finalDestinationId: remainingPath[remainingPath.length - 1],
        });
      } else {
        if (!fromPortFlag && sys) {
          const docked = applyPortDockingSettlement(nextGalaxy, nextPlayer, sys);
          setGalaxy(docked.galaxy);
          setPlayer(docked.player);
          if (docked.feeCharged > 0) {
            showNotice(
              `Docked at ${sys.name} (-${docked.feeCharged.toLocaleString()} cr ${
                docked.isCore ? 'port dock fee' : 'pad fee'
              }).`,
              'info'
            );
          }
        } else {
          setGalaxy(nextGalaxy);
          setPlayer(nextPlayer);
        }
        setSelectedSystemId(nextPlayer.currentSystemId);
        if (getGameSettings().autoOpenSpaceport) {
          setLandingSubTab('OVERVIEW');
          setDrawerMode('system');
        }
      }
      return;
    }

    const resultSummary: EncounterResultSummary = {
      isCombat,
      victory,
      outcomeLabel,
      headline,
      summary,
      systemName: sys.name,
      shipName: nextPlayer.ship.customName,
      shipClassName: stats.shipClassName,
      hullBefore,
      hullAfter: nextPlayer.ship.hull,
      maxHull: stats.maxHull,
      creditsDelta: nextPlayer.credits - creditsBefore,
      creditsAfter: nextPlayer.credits,
      fuelDelta: nextPlayer.ship.fuel - fuelBefore,
      cargoNote,
      specialNote,
      tone,
    };

    setPendingEncounter({
      ...pendingEncounter,
      result: resultSummary,
    });
  };

  const handleCombatAction = (
    action: CombatActionType,
    targetSubsystem?: CombatSubsystem
  ) => {
    if (!pendingEncounter?.combat || !player || !galaxy) return;
    const currentCombat = pendingEncounter.combat;
    const nextCombat = executeCombatTurn(currentCombat, action, targetSubsystem);

    if (nextCombat.status === 'ongoing') {
      soundFX.playClick();
      setPendingEncounter({
        ...pendingEncounter,
        combat: nextCombat,
      });
      return;
    }

    const sys = galaxy.systems[nextCombat.systemId];
    const creditsBefore = player.credits;
    const hullDelta = Math.max(0, currentCombat.hullBefore - nextCombat.player.hull);

    const nextPlayer: PlayerState = {
      ...player,
      ship: {
        ...player.ship,
        hull: nextCombat.player.hull,
      },
    };
    const nextGalaxy: GalaxyState = {
      ...galaxy,
      systems: { ...galaxy.systems },
      logs: [...galaxy.logs],
    };

    let specialNote: string | undefined;
    let logMsg = '';
    let bannerMsg = '';
    let tone: 'info' | 'good' | 'warn' = 'info';

    if (nextCombat.status === 'victory') {
      nextPlayer.credits += nextCombat.bountyCredits;
      const prevCareer = nextPlayer.careerStats ?? DEFAULT_CAREER_STATS;
      nextPlayer.careerStats = {
        ...prevCareer,
        piratesDefeated: prevCareer.piratesDefeated + 1,
        blockadesBroken: nextCombat.isBlockade
          ? prevCareer.blockadesBroken + 1
          : prevCareer.blockadesBroken,
      };

      let warrantMarked = false;
      nextPlayer.activeContracts = nextPlayer.activeContracts.map((c) => {
        if (c.status !== 'Active' || c.targetNeutralized) return c;
        const matchesDirect = nextCombat.bountyContractId && c.id === nextCombat.bountyContractId;
        const matchesBlockade =
          nextCombat.isBlockade && c.bountyKind === 'blockade' && c.destinationSystemId === sys.id;
        if (matchesDirect || matchesBlockade) {
          warrantMarked = true;
          return { ...c, targetNeutralized: true };
        }
        return c;
      });
      tone = 'good';

      if (nextCombat.isBlockade) {
        nextGalaxy.systems[sys.id] = {
          ...sys,
          activeEvent: null,
        };
        specialNote = warrantMarked
          ? `Pirate Blockade lifted — ${sys.name} markets reopened & Republic Blockade Warrant confirmed ready to claim!`
          : `Pirate Blockade lifted — ${sys.name} Commodity Exchange and Fabrication Bays are now reopened.`;
        logMsg = `Defeated Pirate Blockade at ${sys.name} in ${nextCombat.turn} turns (+${nextCombat.bountyCredits.toLocaleString()} cr salvage, -${hullDelta} Hull).`;
        bannerMsg = warrantMarked
          ? `Blockade broken! +${nextCombat.bountyCredits.toLocaleString()} cr salvage · Warrant ready to claim!`
          : `Blockade broken! +${nextCombat.bountyCredits.toLocaleString()} cr bounty.`;
      } else if (nextCombat.enemyKind === 'bounty') {
        specialNote = warrantMarked
          ? `Galactic Republic Warrant confirmed: ${nextCombat.enemy.name} neutralized! Open your Dossier or Contracts Board to claim the bounty.`
          : undefined;
        logMsg = `Executed Republic warrant on ${nextCombat.enemy.name} near ${sys.name} (+${nextCombat.bountyCredits.toLocaleString()} cr salvage, -${hullDelta} Hull).`;
        bannerMsg = warrantMarked
          ? `Target neutralized! Claim Republic Bounty (+${nextCombat.bountyCredits.toLocaleString()} cr salvage).`
          : `Target neutralized! +${nextCombat.bountyCredits.toLocaleString()} cr salvage.`;
      } else if (nextCombat.enemyKind === 'patrol') {
        logMsg = `Repelled sector patrol near ${sys.name} (+${nextCombat.bountyCredits.toLocaleString()} cr salvage, -${hullDelta} Hull).`;
        bannerMsg = `Patrol repelled (+${nextCombat.bountyCredits.toLocaleString()} cr salvage).`;
      } else {
        logMsg = `Neutralized ${nextCombat.enemy.name} near ${sys.name} (+${nextCombat.bountyCredits.toLocaleString()} cr bounty, -${hullDelta} Hull).`;
        bannerMsg = `Raider neutralized! +${nextCombat.bountyCredits.toLocaleString()} cr bounty.`;
      }
      soundFX.playSuccess();
    } else if (nextCombat.status === 'disengaged') {
      tone = 'info';
      logMsg = `Disengaged from ${nextCombat.enemy.name} near ${sys.name} (-${hullDelta} Hull).`;
      bannerMsg = `Disengaged from combat (-${hullDelta} Hull).`;
      soundFX.playClick();
    } else {
      tone = 'warn';
      logMsg = `${nextPlayer.ship.customName} was destroyed by ${nextCombat.enemy.name} near ${sys.name}.`;
      bannerMsg = 'Critical hull breach — vessel lost!';
      soundFX.playAlert();
    }

    nextGalaxy.logs.unshift({
      id: `cmb_res_${Date.now()}`,
      day: nextGalaxy.day,
      type: 'combat',
      message: logMsg,
    });

    const summary = buildCombatOutcomeSummary(
      nextCombat,
      sys,
      creditsBefore,
      nextPlayer.credits,
      specialNote
    );

    setPlayer(nextPlayer);
    setGalaxy(nextGalaxy);
    showNotice(bannerMsg, tone);
    setPendingEncounter({
      ...pendingEncounter,
      combat: undefined,
      result: summary,
    });
  };

  const handleContinueAfterEncounter = () => {
    if (!pendingEncounter || !player || !galaxy) return;
    const { remainingPath, fromPort } = pendingEncounter;
    setPendingEncounter(null);

    if (player.ship.hull <= 0) {
      setScreen('GAME_OVER');
      return;
    }

    if (remainingPath.length > 1) {
      setTravelAnim({
        path: remainingPath,
        currentHopIndex: 0,
        progress: 0,
        finalDestinationId: remainingPath[remainingPath.length - 1],
      });
    } else {
      const destSys = galaxy.systems[player.currentSystemId];
      if (!fromPort && destSys) {
        const docked = applyPortDockingSettlement(galaxy, player, destSys);
        setGalaxy(docked.galaxy);
        setPlayer(docked.player);
        if (docked.feeCharged > 0) {
          showNotice(
            `Docked at ${destSys.name} (-${docked.feeCharged.toLocaleString()} cr ${
              docked.isCore ? 'port dock fee' : 'pad fee'
            }).`,
            'info'
          );
        }
      }
      setSelectedSystemId(player.currentSystemId);
      if (fromPort || getGameSettings().autoOpenSpaceport) {
        setLandingSubTab('OVERVIEW');
        setDrawerMode('system');
      }
    }
  };

  // Market Buy Commodity
  const handleBuyCommodity = (commodityId: string, quantity: number) => {
    if (!player || !galaxy || !shipStats || quantity <= 0) return;
    const sys = galaxy.systems[player.currentSystemId];
    const def = COMMODITY_MAP[commodityId];
    if (!def) return;
    if (def.legal && sys.activeEvent?.type === 'Pirate Blockade') {
      soundFX.playAlert();
      showNotice('Market is shut down due to an active Pirate Blockade.', 'warn');
      return;
    }
    const entry = sys.market[commodityId];
    const unitPrice = entry?.price ?? def.basePrice;
    const availableStock = entry ? entry.stock : 99;
    const freeSpace = shipStats.cargoCapacity - shipStats.cargoUsed;
    const qty = Math.min(
      quantity,
      availableStock,
      freeSpace,
      Math.floor(player.credits / unitPrice)
    );
    if (qty <= 0) return;

    const totalCost = qty * unitPrice;
    const prevHold = player.ship.cargo[commodityId];
    const newQty = (prevHold?.quantity ?? 0) + qty;
    const newAvgCost =
      ((prevHold?.quantity ?? 0) * (prevHold?.avgCost ?? 0) + totalCost) / newQty;

    let updatedSys = sys;
    let nextCacheEntry = player.intelCache[sys.id];

    if (entry) {
      // Liquidity-scaled price impact: Core hubs absorb volume smoothly; Fringe rocks swing hard
      const sysAdmin = getPortAdministration(sys);
      const isCore = sysAdmin === 'Core Republic';
      const nextStock = entry.stock - qty;
      const impactBoost =
        (qty / Math.max(isCore ? 55 : 18, entry.targetStock)) * (isCore ? 0.16 : 0.34);
      const nextImpact = Math.min(isCore ? 0.25 : 0.55, entry.playerPriceImpact + impactBoost);
      const profile = getEconomyProfile(
        sys.economy,
        sys.techLevel,
        def.category,
        def.id,
        sysAdmin
      );
      const evtMult =
        sys.activeEvent && sys.activeEvent.affectedClasses.includes(def.category)
          ? sys.activeEvent.priceMultiplier
          : 1;
      const nextPrice = computeMarketPrice(
        def.basePrice,
        nextStock,
        entry.targetStock,
        profile.priceBias,
        nextImpact,
        evtMult,
        sysAdmin
      );

      const updatedHistory = [...entry.priceHistory];
      if (updatedHistory.length > 0) {
        updatedHistory[updatedHistory.length - 1] = nextPrice;
      }

      updatedSys = {
        ...sys,
        market: {
          ...sys.market,
          [commodityId]: {
            ...entry,
            stock: nextStock,
            previousPrice: entry.price,
            price: nextPrice,
            priceHistory: updatedHistory,
            playerPriceImpact: nextImpact,
          },
        },
      };

      nextCacheEntry = {
        ...player.intelCache[sys.id],
        systemId: sys.id,
        day: galaxy.day,
        prices: {
          ...(player.intelCache[sys.id]?.prices ?? {}),
          [commodityId]: nextPrice,
        },
        stocks: {
          ...(player.intelCache[sys.id]?.stocks ?? {}),
          [commodityId]: nextStock,
        },
      };
    }

    const nextPlayer: PlayerState = {
      ...player,
      credits: player.credits - totalCost,
      tradesCompleted: player.tradesCompleted + 1,
      ship: {
        ...player.ship,
        cargo: {
          ...player.ship.cargo,
          [commodityId]: {
            commodityId,
            quantity: newQty,
            avgCost: newAvgCost,
          },
        },
      },
      intelCache: {
        ...player.intelCache,
        ...(nextCacheEntry ? { [sys.id]: nextCacheEntry } : {}),
      },
    };

    setGalaxy({
      ...galaxy,
      systems: { ...galaxy.systems, [sys.id]: updatedSys },
    });
    setPlayer(nextPlayer);
    soundFX.playTrade();
    showNotice(`Bought ${qty}t ${def.name} for ${totalCost.toLocaleString()} cr.`, 'info');
  };

  // Market Sell Commodity
  const handleSellCommodity = (commodityId: string, quantity: number) => {
    if (!player || !galaxy || quantity <= 0) return;
    const hold = player.ship.cargo[commodityId];
    if (!hold || hold.quantity <= 0) return;

    const sys = galaxy.systems[player.currentSystemId];
    const def = COMMODITY_MAP[commodityId];
    if (!def) return;
    if (def.legal && sys.activeEvent?.type === 'Pirate Blockade') {
      soundFX.playAlert();
      showNotice('Market is shut down due to an active Pirate Blockade.', 'warn');
      return;
    }
    const ledger = getPortLedgerSpecs(sys);
    const entry = sys.market[commodityId];
    const unitPrice = def.legal && entry
      ? entry.price
      : Math.round((entry?.price ?? def.basePrice) * 1.35);
    const qty = Math.min(quantity, hold.quantity);
    const grossRevenue = qty * unitPrice;
    const taxRate = def.legal ? ledger.salesTaxRate : 0;
    const salesTax = Math.round(grossRevenue * taxRate);
    const netRevenue = Math.max(0, grossRevenue - salesTax);
    const profit = Math.round(netRevenue - qty * hold.avgCost);

    const remainingQty = hold.quantity - qty;
    const nextCargo = { ...player.ship.cargo };
    if (remainingQty <= 0) {
      delete nextCargo[commodityId];
    } else {
      nextCargo[commodityId] = { ...hold, quantity: remainingQty };
    }

    let updatedSys = sys;
    let nextCacheEntry = player.intelCache[sys.id];

    if (entry) {
      const sysAdmin = ledger.administration;
      const isCore = ledger.isCore;
      const nextStock = entry.stock + qty;
      const impactDrop =
        (qty / Math.max(isCore ? 55 : 18, entry.targetStock)) * (isCore ? 0.16 : 0.34);
      const nextImpact = Math.max(isCore ? -0.22 : -0.45, entry.playerPriceImpact - impactDrop);
      const profile = getEconomyProfile(
        sys.economy,
        sys.techLevel,
        def.category,
        def.id,
        sysAdmin
      );
      const evtMult =
        sys.activeEvent && sys.activeEvent.affectedClasses.includes(def.category)
          ? sys.activeEvent.priceMultiplier
          : 1;
      const nextPrice = computeMarketPrice(
        def.basePrice,
        nextStock,
        entry.targetStock,
        profile.priceBias,
        nextImpact,
        evtMult,
        sysAdmin
      );

      const updatedHistory = [...entry.priceHistory];
      if (updatedHistory.length > 0) {
        updatedHistory[updatedHistory.length - 1] = nextPrice;
      }

      updatedSys = {
        ...sys,
        market: {
          ...sys.market,
          [commodityId]: {
            ...entry,
            stock: nextStock,
            previousPrice: entry.price,
            price: nextPrice,
            priceHistory: updatedHistory,
            playerPriceImpact: nextImpact,
          },
        },
      };

      nextCacheEntry = {
        ...player.intelCache[sys.id],
        systemId: sys.id,
        day: galaxy.day,
        prices: {
          ...(player.intelCache[sys.id]?.prices ?? {}),
          [commodityId]: nextPrice,
        },
        stocks: {
          ...(player.intelCache[sys.id]?.stocks ?? {}),
          [commodityId]: nextStock,
        },
      };
    }

    const nextPlayer: PlayerState = {
      ...player,
      credits: player.credits + netRevenue,
      netProfit: player.netProfit + profit,
      tradesCompleted: player.tradesCompleted + 1,
      ship: {
        ...player.ship,
        cargo: nextCargo,
      },
      intelCache: {
        ...player.intelCache,
        ...(nextCacheEntry ? { [sys.id]: nextCacheEntry } : {}),
      },
    };

    setGalaxy({
      ...galaxy,
      systems: { ...galaxy.systems, [sys.id]: updatedSys },
    });
    setPlayer(nextPlayer);
    soundFX.playTrade();
    const profitText = profit >= 0 ? `+${profit.toLocaleString()}` : profit.toLocaleString();
    const taxNote =
      salesTax > 0
        ? ` (-${salesTax.toLocaleString()} cr ${Math.round(taxRate * 100)}% tax)`
        : def.legal
        ? ' (0% Frontier tax)'
        : '';
    showNotice(
      `Sold ${qty}t ${def.name} for ${netRevenue.toLocaleString()} cr${taxNote} · ${profitText} cr net.`,
      profit >= 0 ? 'good' : 'info'
    );
  };

  // Starport Warehouse Locker Handlers
  const handleRentWarehouse = (tierNumber: number) => {
    if (!player || !galaxy) return;
    const res = rentWarehouseLocker(player, player.currentSystemId, tierNumber, galaxy.day);
    if (!res.ok) {
      soundFX.playAlert();
      showNotice(res.reason ?? 'Failed to lease warehouse.', 'warn');
      return;
    }
    setPlayer(res.player);
    soundFX.playSuccess();
    showNotice(
      `Leased ${res.tier?.label} at ${
        galaxy.systems[player.currentSystemId]?.name ?? 'starport'
      } (${res.tier?.capacityTons}t capacity).`,
      'good'
    );
  };

  const handleDepositWarehouse = (commodityId: string, quantity: number) => {
    if (!player || !galaxy || quantity <= 0) return;
    const res = depositToWarehouse(player, player.currentSystemId, commodityId, quantity);
    if (!res.ok) {
      soundFX.playAlert();
      showNotice(res.reason ?? 'Failed to deposit cargo.', 'warn');
      return;
    }
    setPlayer(res.player);
    soundFX.playTrade();
    const commName = COMMODITY_MAP[commodityId]?.name ?? commodityId;
    showNotice(`Stored ${res.transferred}t ${commName} in starport warehouse.`, 'info');
  };

  const handleWithdrawWarehouse = (commodityId: string, quantity: number) => {
    if (!player || !galaxy || !shipStats || quantity <= 0) return;
    const res = withdrawFromWarehouse(
      player,
      player.currentSystemId,
      commodityId,
      quantity,
      shipStats
    );
    if (!res.ok) {
      soundFX.playAlert();
      showNotice(res.reason ?? 'Failed to withdraw cargo.', 'warn');
      return;
    }
    setPlayer(res.player);
    soundFX.playTrade();
    const commName = COMMODITY_MAP[commodityId]?.name ?? commodityId;
    showNotice(`Transferred ${res.transferred}t ${commName} to ship cargo hold.`, 'good');
  };

  // Station Manufacturing Handler (uses ship cargo hold + local starport warehouse locker)
  const handleManufacture = (recipe: ManufacturingRecipe, batches: number) => {
    if (!player || !galaxy || !shipStats || batches <= 0) return;
    const sys = galaxy.systems[player.currentSystemId];
    if (sys?.activeEvent?.type === 'Pirate Blockade') {
      soundFX.playAlert();
      showNotice('Fabrication bays are closed during a Pirate Blockade.', 'warn');
      return;
    }
    const totalFee = recipe.processingFee * batches;
    if (player.credits < totalFee) return;

    const nextCargo = { ...player.ship.cargo };
    const localWarehouse = player.warehouses?.[sys.id];
    const nextWarehouseItems = localWarehouse ? { ...localWarehouse.items } : null;
    let totalInputCost = totalFee;
    let holdTonsConsumed = 0;
    let warehouseUsedCount = 0;

    for (const inp of recipe.inputs) {
      const needed = inp.quantity * batches;
      const hold = nextCargo[inp.commodityId];
      const holdQty = hold?.quantity ?? 0;
      const whItem = nextWarehouseItems?.[inp.commodityId];
      const whQty = whItem?.quantity ?? 0;

      if (holdQty + whQty < needed) return;

      const takeFromHold = Math.min(holdQty, needed);
      const takeFromWh = needed - takeFromHold;

      if (takeFromHold > 0 && hold) {
        totalInputCost += hold.avgCost * takeFromHold;
        holdTonsConsumed += takeFromHold;
        const remHold = holdQty - takeFromHold;
        if (remHold <= 0) {
          delete nextCargo[inp.commodityId];
        } else {
          nextCargo[inp.commodityId] = { ...hold, quantity: remHold };
        }
      }

      if (takeFromWh > 0 && nextWarehouseItems && whItem) {
        totalInputCost += whItem.avgCost * takeFromWh;
        warehouseUsedCount += takeFromWh;
        const remWh = whQty - takeFromWh;
        if (remWh <= 0) {
          delete nextWarehouseItems[inp.commodityId];
        } else {
          nextWarehouseItems[inp.commodityId] = { ...whItem, quantity: remWh };
        }
      }
    }

    const outQty = recipe.outputQuantity * batches;
    const freeSpace = Math.max(0, shipStats.cargoCapacity - shipStats.cargoUsed);
    if (outQty - holdTonsConsumed > freeSpace) {
      soundFX.playAlert();
      showNotice('Insufficient ship cargo hold space for manufactured output.', 'warn');
      return;
    }

    const prevOut = nextCargo[recipe.outputId];
    const combinedQty = (prevOut?.quantity ?? 0) + outQty;
    const combinedAvgCost =
      ((prevOut?.quantity ?? 0) * (prevOut?.avgCost ?? 0) + totalInputCost) /
      combinedQty;

    nextCargo[recipe.outputId] = {
      commodityId: recipe.outputId,
      quantity: combinedQty,
      avgCost: combinedAvgCost,
    };

    const nextWarehouses =
      localWarehouse && nextWarehouseItems
        ? {
            ...(player.warehouses ?? {}),
            [sys.id]: {
              ...localWarehouse,
              items: nextWarehouseItems,
            },
          }
        : player.warehouses;

    const prevCareer = player.careerStats ?? DEFAULT_CAREER_STATS;
    setPlayer({
      ...player,
      credits: player.credits - totalFee,
      careerStats: {
        ...prevCareer,
        itemsManufactured: prevCareer.itemsManufactured + batches,
      },
      ship: {
        ...player.ship,
        cargo: nextCargo,
      },
      ...(nextWarehouses ? { warehouses: nextWarehouses } : {}),
    });
    soundFX.playSuccess();
    showNotice(
      `Manufactured ${outQty}t ${recipe.outputName} (${totalFee.toLocaleString()} cr fee${
        warehouseUsedCount > 0 ? `, drew ${warehouseUsedCount}t from locker` : ''
      }).`,
      'good'
    );
  };

  // Shipyard Handlers
  const handleRefuel = (amount: number, cost: number) => {
    if (!player || !shipStats || amount <= 0 || player.credits < cost) return;
    setPlayer({
      ...player,
      credits: player.credits - cost,
      ship: {
        ...player.ship,
        fuel: Math.min(shipStats.maxFuel, player.ship.fuel + amount),
      },
    });
    showNotice(`Refueled +${amount} units.`, 'info');
  };

  const handleRepair = (amount: number, cost: number) => {
    if (!player || !shipStats || amount <= 0 || player.credits < cost) return;
    setPlayer({
      ...player,
      credits: player.credits - cost,
      ship: {
        ...player.ship,
        hull: Math.min(shipStats.maxHull, player.ship.hull + amount),
      },
    });
    showNotice(`Repaired +${amount} Hull integrity.`, 'good');
  };

  const handleQuickRefuel = () => {
    if (!player || !galaxy || !shipStats) return;
    const sys = galaxy.systems[player.currentSystemId];
    if (!sys) return;
    const fuelNeeded = Math.max(0, shipStats.maxFuel - player.ship.fuel);
    if (fuelNeeded <= 0) {
      showNotice('Reactor fuel tanks are already full.', 'info');
      return;
    }
    const unitCost = getFuelUnitCost(sys);
    const affordable = Math.min(fuelNeeded, Math.floor(player.credits / unitCost));
    if (affordable <= 0) {
      soundFX.playAlert();
      showNotice(`Need at least ${unitCost.toLocaleString()} cr per fuel unit.`, 'warn');
      return;
    }
    soundFX.playTrade();
    handleRefuel(affordable, affordable * unitCost);
  };

  const handleQuickRepair = () => {
    if (!player || !galaxy || !shipStats) return;
    const hullDamage = Math.max(0, shipStats.maxHull - player.ship.hull);
    if (hullDamage <= 0) {
      showNotice('Hull integrity is already at 100%.', 'info');
      return;
    }
    const unitCost = REPAIR_COST_PER_POINT;
    const affordable = Math.min(hullDamage, Math.floor(player.credits / unitCost));
    if (affordable <= 0) {
      soundFX.playAlert();
      showNotice(`Need at least ${unitCost.toLocaleString()} cr per hull repair point.`, 'warn');
      return;
    }
    soundFX.playTrade();
    handleRepair(affordable, affordable * unitCost);
  };

  const handleMineCluster = (systemId: string) => {
    if (!player || !galaxy) return;
    const res = extractFromMiningCluster(galaxy, player, systemId);
    if (!res.ok) {
      soundFX.playAlert();
      showNotice(res.reason ?? 'Unable to mine cluster right now.', 'warn');
      return;
    }

    setPlayer(res.player);
    setGalaxy(res.galaxy);
    soundFX.playSuccess();
    const yieldSummary = res.extracted.map((e) => `${e.quantity}t ${e.name}`).join(' + ');
    showNotice(
      `Extracted ${yieldSummary} into hold (next ready Day ${res.nextReadyDay}).`,
      'good'
    );
  };

  const handleBuyUpgrade = (upgradeId: string) => {
    if (!player || !galaxy || !shipStats) return;
    const upg = SHIP_UPGRADES.find((u) => u.id === upgradeId);
    if (!upg) return;
    const effectiveCost = upg.cost;
    if (
      player.ship.upgrades.includes(upgradeId) ||
      player.ship.upgrades.length >= shipStats.upgradeSlots ||
      player.credits < effectiveCost
    ) {
      return;
    }

    const nextShip = {
      ...player.ship,
      upgrades: [...player.ship.upgrades, upgradeId],
      hull: player.ship.hull + (upg.hullBonus ?? 0),
    };

    const updatedPlayer: PlayerState = {
      ...player,
      credits: player.credits - effectiveCost,
      ship: nextShip,
    };

    if (upg.scannerRange || upg.unlocksTradeLedger) {
      const scanned = scanSystemsFromCurrent(galaxy, updatedPlayer);
      setGalaxy(scanned.galaxy);
      setPlayer(scanned.player);
    } else {
      setPlayer(updatedPlayer);
    }
    soundFX.playSuccess();
    showNotice(`Installed ${upg.name}.`, 'good');
  };

  const handleBuyShip = (
    shipClassId: string,
    transferUpgradeIds: string[] = [],
    customName?: string
  ) => {
    if (!player || !galaxy || !shipStats) return;
    const nextCls = SHIP_CLASSES.find((s) => s.id === shipClassId);
    const currCls = SHIP_CLASSES.find((s) => s.id === player.ship.classId);
    if (!nextCls || !currCls || nextCls.id === currCls.id) return;

    const validTransfers = Array.from(new Set(transferUpgradeIds)).filter((id) =>
      player.ship.upgrades.includes(id)
    );
    if (validTransfers.length > nextCls.upgradeSlots) return;

    const tradeIn = Math.round(currCls.baseCost * 0.65);
    const netCost = Math.max(0, nextCls.baseCost - tradeIn);
    const transferFee = validTransfers.length * MODULE_TRANSFER_FEE;
    const totalCost = netCost + transferFee;
    if (player.credits < totalCost || shipStats.cargoUsed > nextCls.cargoCapacity) {
      return;
    }

    const resolvedName =
      customName?.trim() || `MV ${nextCls.name.split(' ')[0]}`;
    const keepsStealth = validTransfers.some(
      (id) => id === 'scanner_jammer' || id === 'phase_cloak'
    );
    const nextShip = {
      classId: nextCls.id,
      customName: resolvedName,
      hull: nextCls.maxHull,
      fuel: nextCls.maxFuel,
      upgrades: validTransfers,
      cargo: player.ship.cargo,
      stealthActive: keepsStealth ? Boolean(player.ship.stealthActive) : false,
    };
    const nextStats = getShipStats(nextShip, player.activeContracts);
    nextShip.hull = nextStats.maxHull;
    nextShip.fuel = nextStats.maxFuel;

    setPlayer({
      ...player,
      credits: player.credits - totalCost,
      ship: nextShip,
    });
    soundFX.playSuccess();
    showNotice(
      validTransfers.length > 0
        ? `Commissioned ${resolvedName} (${nextCls.name}) with ${validTransfers.length} transferred module(s)!`
        : `Commissioned ${resolvedName} (${nextCls.name})!`,
      'good'
    );
  };

  const handleToggleStealth = () => {
    if (!player || !shipStats || !shipStats.hasStealthModule) return;
    const nextActive = !Boolean(player.ship.stealthActive);
    setPlayer({
      ...player,
      ship: {
        ...player.ship,
        stealthActive: nextActive,
      },
    });
    const modeLabel =
      shipStats.stealthMode === 'cloak' ? 'Phase Cloak' : 'Scanner Jammer';
    if (nextActive) {
      soundFX.playSuccess();
      showNotice(
        `${modeLabel} engaged (+${Math.round(shipStats.stealthFuelOverheadPct * 100)}% jump fuel draw).`,
        'info'
      );
    } else {
      soundFX.playClick();
      showNotice(`${modeLabel} switched to standby.`, 'info');
    }
  };

  // Contract & License Handlers
  const handleAcceptContract = (contract: Contract) => {
    if (!player || !galaxy || !shipStats) return;
    const active = player.activeContracts.filter((c) => c.status === 'Active');
    if (active.length >= 4) return;

    const reqLicense: JobLicense =
      contract.licenseRequired ??
      (contract.type === 'Taxi'
        ? 'Transit'
        : contract.type === 'Bounty' ||
          contract.type === 'Pirate Sweep' ||
          contract.type === 'Blockade'
        ? 'Bounty Hunter'
        : 'Freight Hauler');
    const ownedLicenses = player.licenses ?? [];
    if (!ownedLicenses.includes(reqLicense)) {
      soundFX.playAlert();
      showNotice(`Requires ${reqLicense} license to accept this charter.`, 'warn');
      return;
    }

    if (contract.type === 'Taxi' && contract.passengers) {
      const usedBerths = getPassengersUsed(player.activeContracts);
      if (usedBerths + contract.passengers > shipStats.passengerCapacity) {
        soundFX.playAlert();
        showNotice('Not enough open passenger berths for this Transit charter.', 'warn');
        return;
      }
    }

    if (contract.loadMode === 'auto' && contract.quantity) {
      const freeHold = shipStats.cargoCapacity - shipStats.cargoUsed;
      if (freeHold < contract.quantity) {
        soundFX.playAlert();
        showNotice(
          `Need ${contract.quantity}t free hold space for Auto-Load Charter (${freeHold}t available).`,
          'warn'
        );
        return;
      }
    }

    const remaining = (galaxy.availableContracts[player.currentSystemId] ?? []).filter(
      (c) => c.id !== contract.id
    );

    setGalaxy({
      ...galaxy,
      availableContracts: {
        ...galaxy.availableContracts,
        [player.currentSystemId]: remaining,
      },
    });

    setPlayer({
      ...player,
      activeContracts: [
        ...player.activeContracts,
        { ...contract, status: 'Active', acceptedDay: galaxy.day },
      ],
    });
    soundFX.playClick();
    showNotice(`Charter accepted: ${contract.title}`, 'info');
  };

  const handleOpenFlightSchool = (course?: JobLicense) => {
    setFlightSchoolCourse(course ?? null);
    setLandingSubTab('FLIGHT_SCHOOL');
    setDrawerMode('facility');
  };

  const handleEngageSystemBlockade = (explicitContractId?: string) => {
    if (!player || !galaxy) return;
    const sys = galaxy.systems[player.currentSystemId];
    if (!sys || sys.activeEvent?.type !== 'Pirate Blockade') return;

    const matchingContract =
      (explicitContractId
        ? player.activeContracts.find((c) => c.id === explicitContractId && c.status === 'Active')
        : undefined) ??
      player.activeContracts.find(
        (c) =>
          c.status === 'Active' &&
          c.bountyKind === 'blockade' &&
          c.destinationSystemId === sys.id &&
          !c.targetNeutralized
      );

    const encounter = createPirateBlockadeEncounter(
      sys,
      player,
      galaxy.day,
      matchingContract?.id
    );
    setDrawerMode(null);
    setShowPlayerInfo(false);
    soundFX.playAlert();
    setPendingEncounter({
      encounter,
      remainingPath: [],
      fromPort: true,
    });
  };

  const handleEngageBountyTarget = (contractId: string) => {
    if (!player || !galaxy) return;
    const ctr = player.activeContracts.find(
      (c) => c.id === contractId && c.status === 'Active' && !c.targetNeutralized
    );
    if (!ctr) return;
    const sys = galaxy.systems[player.currentSystemId];
    if (!sys || ctr.destinationSystemId !== sys.id) return;

    if (ctr.bountyKind === 'blockade') {
      if (sys.activeEvent?.type === 'Pirate Blockade') {
        handleEngageSystemBlockade(ctr.id);
        return;
      }
      const holdoutEncounter = createPirateBlockadeEncounter(sys, player, galaxy.day, ctr.id);
      setDrawerMode(null);
      setShowPlayerInfo(false);
      soundFX.playAlert();
      setPendingEncounter({
        encounter: holdoutEncounter,
        remainingPath: [],
        fromPort: true,
      });
      return;
    }

    const encounter = createBountyContractEncounter(ctr, sys, player, galaxy.day);
    setDrawerMode(null);
    setShowPlayerInfo(false);
    soundFX.playAlert();
    setPendingEncounter({
      encounter,
      remainingPath: [],
      fromPort: true,
    });
  };

  const handleStartFlightExam = (license: JobLicense, fee: number) => {
    if (!player || !galaxy) return;
    if ((player.licenses ?? []).includes(license)) return;
    if (player.credits < fee) return;

    setPlayer({
      ...player,
      credits: player.credits - fee,
      flightSchoolAttempts: {
        ...(player.flightSchoolAttempts ?? {}),
        [license]: true,
      },
    });
    soundFX.playClick();
  };

  const handleGrantCertifiedLicense = (license: JobLicense) => {
    if (!player || !galaxy) return;
    const owned = player.licenses ?? [];
    if (owned.includes(license)) return;
    const def = JOB_LICENSES.find((l) => l.id === license);
    if (!def) return;

    setPlayer({
      ...player,
      licenses: [...owned, license],
      flightSchoolAttempts: {
        ...(player.flightSchoolAttempts ?? {}),
        [license]: true,
      },
    });
    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `lic_${Date.now()}`,
          day: galaxy.day,
          type: 'contract',
          message: `Passed GTD Flight Exam and earned ${def.name}!`,
        },
        ...galaxy.logs.slice(0, 59),
      ],
    });
    soundFX.playSuccess();
    showNotice(`Certified ${def.name}!`, 'good');
  };

  const handleBuyLicense = (license: JobLicense) => {
    if (!player || !galaxy) return;
    const owned = player.licenses ?? [];
    if (owned.includes(license)) return;
    const def = JOB_LICENSES.find((l) => l.id === license);
    if (!def) return;
    const fee = def.fee;
    if (player.credits < fee) return;

    setPlayer({
      ...player,
      credits: player.credits - fee,
      licenses: [...owned, license],
    });
    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `lic_${Date.now()}`,
          day: galaxy.day,
          type: 'contract',
          message: `Certified ${def.name} at GTD Flight School for ${fee.toLocaleString()} cr.`,
        },
        ...galaxy.logs.slice(0, 59),
      ],
    });
    soundFX.playSuccess();
    showNotice(`Certified ${def.name}!`, 'good');
  };

  const handleCompleteContract = (contractId: string) => {
    if (!player || !galaxy) return;
    const ctr = player.activeContracts.find((c) => c.id === contractId);
    if (!ctr || ctr.status !== 'Active') return;
    if (ctr.bountyKind) {
      if (!ctr.targetNeutralized) return;
    } else if (ctr.destinationSystemId !== player.currentSystemId) {
      return;
    }

    const nextCargo = { ...player.ship.cargo };
    if (ctr.commodityId && ctr.quantity && ctr.loadMode !== 'auto') {
      const hold = nextCargo[ctr.commodityId];
      if (!hold || hold.quantity < ctr.quantity) return;
      const rem = hold.quantity - ctr.quantity;
      if (rem <= 0) delete nextCargo[ctr.commodityId];
      else nextCargo[ctr.commodityId] = { ...hold, quantity: rem };
    }

    const prevCareer = player.careerStats ?? DEFAULT_CAREER_STATS;
    setPlayer({
      ...player,
      credits: player.credits + ctr.rewardCredits,
      netProfit: player.netProfit + ctr.rewardCredits,
      careerStats: {
        ...prevCareer,
        contractsCompleted: prevCareer.contractsCompleted + 1,
      },
      ship: {
        ...player.ship,
        cargo: nextCargo,
      },
      activeContracts: player.activeContracts.map((c) =>
        c.id === contractId ? { ...c, status: 'Completed' } : c
      ),
    });

    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `ctr_done_${Date.now()}`,
          day: galaxy.day,
          type: 'contract',
          message: `Completed ${ctr.title} (+${ctr.rewardCredits.toLocaleString()} cr).`,
        },
        ...galaxy.logs,
      ],
    });

    soundFX.playSuccess();
    showNotice(
      `Charter completed! Earned ${ctr.rewardCredits.toLocaleString()} cr.`,
      'good'
    );
  };

  const handleJettisonCargo = (commodityId: string, quantity?: number) => {
    if (!player) return;
    const def = COMMODITY_MAP[commodityId];
    const hold = player.ship.cargo[commodityId];
    if (!hold || hold.quantity <= 0) return;

    const dropQty =
      typeof quantity === 'number' && quantity > 0
        ? Math.min(quantity, hold.quantity)
        : hold.quantity;
    const remaining = hold.quantity - dropQty;
    const nextCargo = { ...player.ship.cargo };
    if (remaining <= 0) {
      delete nextCargo[commodityId];
    } else {
      nextCargo[commodityId] = { ...hold, quantity: remaining };
    }
    setPlayer({
      ...player,
      ship: {
        ...player.ship,
        cargo: nextCargo,
      },
    });
    soundFX.playClick();
    showNotice(`Jettisoned ${dropQty}t ${def?.name ?? commodityId} from cargo hold.`, 'info');
  };

  const handleCasinoDelta = (deltaCredits: number, summary: string) => {
    setPlayer((prev) =>
      prev
        ? {
            ...prev,
            credits: Math.max(0, prev.credits + deltaCredits),
            casinoNetProfit: (prev.casinoNetProfit ?? 0) + deltaCredits,
          }
        : prev
    );
    if (Math.abs(deltaCredits) >= 500) {
      setGalaxy((prev) =>
        prev
          ? {
              ...prev,
              logs: [
                {
                  id: `cas_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  day: prev.day,
                  type: 'trade',
                  message: summary,
                },
                ...prev.logs.slice(0, 59),
              ],
            }
          : prev
      );
    }
  };

  const handleTakeLoan = (amount: number, repayment: number) => {
    if (!player || !galaxy) return;
    const currentDebt = player.debt ?? 0;
    const nextDebt = currentDebt + repayment;
    setPlayer({
      ...player,
      credits: player.credits + amount,
      debt: nextDebt,
    });
    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `loan_${Date.now()}`,
          day: galaxy.day,
          type: 'trade',
          message: `Took loan of ${amount.toLocaleString()} cr (Debt: ${nextDebt.toLocaleString()} cr).`,
        },
        ...galaxy.logs.slice(0, 59),
      ],
    });
    showNotice(`Loan approved! Received +${amount.toLocaleString()} cr.`, 'good');
  };

  const handleRepayDebt = (amount: number) => {
    if (!player || !galaxy) return;
    const currentDebt = player.debt ?? 0;
    const pay = Math.min(amount, currentDebt, player.credits);
    if (pay <= 0) return;
    const nextDebt = currentDebt - pay;
    setPlayer({
      ...player,
      credits: player.credits - pay,
      debt: nextDebt,
    });
    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `repay_${Date.now()}`,
          day: galaxy.day,
          type: 'trade',
          message: `Repaid ${pay.toLocaleString()} cr toward station debt.`,
        },
        ...galaxy.logs.slice(0, 59),
      ],
    });
    showNotice(`Repaid ${pay.toLocaleString()} cr toward debt.`, 'good');
  };

  const handlePayMortgagePrincipal = (amount: number) => {
    if (!player || !galaxy) return;
    const res = applyMortgagePrincipalPayment(player, amount);
    if (!res.ok) return;
    setPlayer(res.player);
    const interestDrop = Math.max(0, res.prevDailyInterest - res.nextDailyInterest);
    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `mtg_pay_${Date.now()}`,
          day: galaxy.day,
          type: 'trade',
          message: res.paidOff
            ? `Paid final ${res.paid.toLocaleString()} cr principal — Republic Bank Charter Mortgage settled in full!`
            : `Paid ${res.paid.toLocaleString()} cr toward Mortgage principal (Bal: ${res.remainingPrincipal.toLocaleString()} cr · Tomorrow's interest: ${res.nextDailyInterest.toLocaleString()} cr/day).`,
        },
        ...galaxy.logs.slice(0, 59),
      ],
    });
    showNotice(
      res.paidOff
        ? 'Republic Bank Charter Mortgage paid off in full!'
        : `Paid ${res.paid.toLocaleString()} cr principal — tomorrow's interest dropped -${interestDrop.toLocaleString()} cr/day.`,
      'good'
    );
  };

  const handleBankDeposit = (amount: number) => {
    if (!player || !galaxy) return;
    const deposit = Math.min(Math.max(0, Math.floor(amount)), player.credits);
    if (deposit <= 0) return;
    const nextBalance = (player.bankBalance ?? 0) + deposit;
    setPlayer({
      ...player,
      credits: player.credits - deposit,
      bankBalance: nextBalance,
    });
    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `dep_${Date.now()}`,
          day: galaxy.day,
          type: 'trade',
          message: `Deposited ${deposit.toLocaleString()} cr into Savings Vault (Balance: ${nextBalance.toLocaleString()} cr).`,
        },
        ...galaxy.logs.slice(0, 59),
      ],
    });
    showNotice(`Deposited ${deposit.toLocaleString()} cr to Savings Vault.`, 'good');
  };

  const handleBankWithdraw = (amount: number) => {
    if (!player || !galaxy) return;
    const currentBank = player.bankBalance ?? 0;
    const withdraw = Math.min(Math.max(0, Math.floor(amount)), currentBank);
    if (withdraw <= 0) return;
    const nextBalance = currentBank - withdraw;
    setPlayer({
      ...player,
      credits: player.credits + withdraw,
      bankBalance: nextBalance,
    });
    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `wdr_${Date.now()}`,
          day: galaxy.day,
          type: 'trade',
          message: `Withdrew ${withdraw.toLocaleString()} cr from Savings Vault (Balance: ${nextBalance.toLocaleString()} cr).`,
        },
        ...galaxy.logs.slice(0, 59),
      ],
    });
    showNotice(`Withdrew ${withdraw.toLocaleString()} cr to wallet.`, 'info');
  };

  const handleTakeSyndicateLoan = (amount: number, repayment: number) => {
    if (!player || !galaxy) return;
    const nextDebt = (player.syndicateDebt ?? 0) + repayment;
    setPlayer({
      ...player,
      credits: player.credits + amount,
      syndicateDebt: nextDebt,
    });
    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `syn_loan_${Date.now()}`,
          day: galaxy.day,
          type: 'trade',
          message: `Borrowed ${amount.toLocaleString()} cr from Syndicate Credit Desk (Tab: ${nextDebt.toLocaleString()} cr).`,
        },
        ...galaxy.logs.slice(0, 59),
      ],
    });
    soundFX.playTrade();
    showNotice(`Syndicate credit disbursed (+${amount.toLocaleString()} cr).`, 'good');
  };

  const handleRepaySyndicateDebt = (amount: number) => {
    if (!player || !galaxy) return;
    const currentDebt = player.syndicateDebt ?? 0;
    const pay = Math.min(amount, currentDebt, player.credits);
    if (pay <= 0) return;
    const nextDebt = currentDebt - pay;
    setPlayer({
      ...player,
      credits: player.credits - pay,
      syndicateDebt: nextDebt,
    });
    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `syn_repay_${Date.now()}`,
          day: galaxy.day,
          type: 'trade',
          message: `Paid ${pay.toLocaleString()} cr toward Syndicate credit tab.`,
        },
        ...galaxy.logs.slice(0, 59),
      ],
    });
    soundFX.playTrade();
    showNotice(`Paid ${pay.toLocaleString()} cr toward Syndicate tab.`, 'good');
  };

  const handleBuyTransponder = (cost: number) => {
    if (!player || !galaxy || player.credits < cost) return;
    const nextJumps = (player.transponderJumps ?? 0) + 5;
    setPlayer({
      ...player,
      credits: player.credits - cost,
      transponderJumps: nextJumps,
    });
    setGalaxy({
      ...galaxy,
      logs: [
        {
          id: `transponder_${Date.now()}`,
          day: galaxy.day,
          type: 'trade',
          message: `Installed Forged Sector Transponder (+5 customs-spoofed jumps).`,
        },
        ...galaxy.logs.slice(0, 59),
      ],
    });
    soundFX.playSuccess();
    showNotice(`Forged Transponder active (${nextJumps} jumps protected).`, 'good');
  };

  const currentSystem =
    player && galaxy ? galaxy.systems[player.currentSystemId] : null;

  return (
    <>
      <StarfieldBackground />

      {screen === 'TITLE_MENU' ? (
        <div className="relative z-10 h-screen w-screen overflow-hidden">
          <TitleScreen
            slotSummaries={slotSummaries}
            mostRecentSlotId={mostRecentSlotId}
            onStartNewGame={handleStartNewGame}
            onContinueSlot={handleContinueSlot}
            onDeleteSlot={handleDeleteSlot}
            onRefreshSlots={() => setSlotSummaries(listSlotSummaries())}
          />
        </div>
      ) : screen === 'GAME_OVER' && player && galaxy ? (
        <div className="relative z-10 h-screen w-screen overflow-hidden bg-transparent text-cyan-50 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-[#040810]/95 backdrop-blur-md border border-cyan-500/35 rounded-[14px] p-6 space-y-5 shadow-[0_0_32px_rgba(6,182,212,0.18)]">
            <div className="border-b border-cyan-500/25 pb-4">
              <div className="text-xs text-rose-400 font-medium">
                Vessel Lost · {formatSlotLabel(activeSlotId)}
              </div>
              <h1
                className="text-2xl font-bold text-cyan-50 mt-1"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Voyage Ended
              </h1>
            </div>
            <p className="text-sm text-cyan-100/65 leading-relaxed">
              {player.ship.customName} suffered catastrophic hull failure on Day{' '}
              {galaxy.day}. Your guild ledger remains archived.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4">
              <div>
                <div className="text-cyan-100/50 font-sans">Final Credits</div>
                <div className="text-amber-400 font-semibold mt-0.5">
                  {player.credits.toLocaleString()} cr
                </div>
              </div>
              <div>
                <div className="text-cyan-100/50 font-sans">Net Profit</div>
                <div className="text-cyan-50 font-semibold mt-0.5">
                  {player.netProfit.toLocaleString()} cr
                </div>
              </div>
              <div>
                <div className="text-cyan-100/50 font-sans">Systems Indexed</div>
                <div className="text-cyan-50 font-semibold mt-0.5">
                  {player.systemsVisited}
                </div>
              </div>
              <div>
                <div className="text-cyan-100/50 font-sans">Trades Logged</div>
                <div className="text-cyan-50 font-semibold mt-0.5">
                  {player.tradesCompleted}
                </div>
              </div>
              <div className="col-span-2 pt-2 border-t border-cyan-500/20 flex items-center justify-between">
                <span className="text-cyan-100/50 font-sans">Career Milestones</span>
                <span className="text-emerald-400 font-semibold">
                  {Object.keys(player.unlockedMilestones ?? {}).length} / {TOTAL_MILESTONES}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                runTransition(
                  'Returning to Start Menu',
                  'Clearing lost vessel archive',
                  () => {
                    const updated = deleteSaveSlot(activeSlotId);
                    setSlotSummaries(updated);
                    setDrawerMode(null);
                    setPendingEncounter(null);
                    setTravelAnim(null);
                    setScreen('TITLE_MENU');
                  },
                  380
                );
              }}
              className="w-full px-4 py-2.5 text-sm font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors"
            >
              Return to Start Menu
            </button>
          </div>
        </div>
      ) : player && galaxy && shipStats && currentSystem ? (
        <div className="relative z-10 h-screen w-screen flex flex-col bg-transparent text-zinc-100 overflow-hidden">
          {!pendingEncounter && drawerMode !== 'market' && drawerMode !== 'facility' && (
            <PlayerStatusBar
              player={player}
              shipStats={shipStats}
              currentSystem={currentSystem}
              day={galaxy.day}
              ticker={
                <BottomWireTicker
                  galaxy={galaxy}
                  player={player}
                  placement="top"
                  onSelectSystem={(sysId) => {
                    setSelectedSystemId(sysId);
                  }}
                />
              }
              onOpenPlayerInfo={() => {
                setPlayerInfoTab('VESSEL');
                setShowPlayerInfo((prev) => !prev);
              }}
            />
          )}

          <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            <GalaxyMapCanvas
              key={sessionKey}
              galaxy={galaxy}
              player={player}
              shipStats={shipStats}
              selectedSystemId={selectedSystemId}
              onSelectSystem={setSelectedSystemId}
              travelAnim={travelAnim}
            />

            {/* Centered Command Dock (Menu Left · System Middle · Blank Right) */}
            {!pendingEncounter && drawerMode !== 'market' && drawerMode !== 'facility' && (
              <div className="pointer-events-none absolute inset-x-0 bottom-2 z-30 flex flex-col items-center px-3 sm:px-6">
                <nav
                  aria-label="Command Dock"
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-2 py-1.5 rounded-[14px] bg-[#040810]/92 backdrop-blur-[10px] border border-cyan-500/35 shadow-[0_0_24px_rgba(6,182,212,0.18),inset_0_0_14px_rgba(6,182,212,0.06)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setShowSystemMenu(true);
                    }}
                    aria-pressed={showSystemMenu}
                    className={`inline-flex items-center justify-center gap-2 min-w-[88px] h-[30px] px-3.5 py-1.5 rounded-[10px] border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      showSystemMenu
                        ? 'bg-cyan-500/20 border-cyan-400/70 text-amber-300 shadow-[0_0_14px_rgba(34,211,238,0.22)]'
                        : 'bg-[#070E18]/85 border-cyan-500/25 text-cyan-100/85 hover:border-cyan-400/50 hover:text-cyan-50 hover:bg-cyan-950/50'
                    }`}
                  >
                    <Menu className="w-3.5 h-3.5 text-amber-400" />
                    <span>Menu</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(travelAnim)}
                    onClick={() => {
                      soundFX.playClick();
                      setLandingSubTab('OVERVIEW');
                      setDrawerMode((prev) =>
                        prev === 'system' || prev === 'facility' ? null : 'system'
                      );
                    }}
                    aria-pressed={drawerMode === 'system' || drawerMode === 'facility'}
                    className={`inline-flex items-center justify-center gap-2 min-w-[104px] h-[30px] px-4 py-1.5 rounded-[10px] border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                      drawerMode === 'system' || drawerMode === 'facility'
                        ? 'bg-cyan-500/20 border-cyan-400/70 text-amber-300 shadow-[0_0_14px_rgba(34,211,238,0.22)]'
                        : 'bg-[#070E18]/85 border-cyan-500/25 text-cyan-100/85 hover:border-cyan-400/50 hover:text-cyan-50 hover:bg-cyan-950/50'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5 text-cyan-300" />
                    <span>System</span>
                  </button>

                  <button
                    type="button"
                    disabled
                    aria-label="Unassigned right dock slot"
                    className="min-w-[88px] h-[30px] px-3.5 py-1.5 rounded-[10px] border border-cyan-500/20 bg-[#070E18]/55 cursor-default"
                  >
                    <span className="sr-only">Blank slot</span>
                  </button>
                </nav>
              </div>
            )}

            {drawerMode === 'market' && !pendingEncounter && (
              <MarketPanel
                galaxy={galaxy}
                system={currentSystem}
                player={player}
                shipStats={shipStats}
                initialSubTab={marketInitialSubTab}
                onBuyCommodity={handleBuyCommodity}
                onSellCommodity={handleSellCommodity}
                onManufacture={handleManufacture}
                onTakeSyndicateLoan={handleTakeSyndicateLoan}
                onRepaySyndicateDebt={handleRepaySyndicateDebt}
                onBuyTransponder={handleBuyTransponder}
                onRentWarehouse={handleRentWarehouse}
                onDepositWarehouse={handleDepositWarehouse}
                onWithdrawWarehouse={handleWithdrawWarehouse}
                onPlotSystem={(sysId) => {
                  setSelectedSystemId(sysId);
                  setDrawerMode(null);
                }}
                onOpenShipyard={() => {
                  setLandingSubTab('SHIPYARD');
                  setDrawerMode('facility');
                }}
                onClose={() => setDrawerMode(null)}
              />
            )}

            {drawerMode === 'facility' && !pendingEncounter && (() => {
              const resolvedLandingTab: LandingTab =
                landingSubTab === 'BANK' && !isBankAvailableAtSystem(currentSystem)
                  ? 'OVERVIEW'
                  : landingSubTab;

              if (resolvedLandingTab !== 'OVERVIEW') {
                return (
                  <SpaceportFacilityModal
                    galaxy={galaxy}
                    player={player}
                    shipStats={shipStats}
                    system={currentSystem}
                    activeSubTab={resolvedLandingTab}
                    onBackToSystem={() => {
                      setLandingSubTab('OVERVIEW');
                      setDrawerMode('system');
                    }}
                    onDepart={() => {
                      setLandingSubTab('OVERVIEW');
                      setDrawerMode(null);
                    }}
                    onOpenMarket={() => {
                      setMarketInitialSubTab('exchange');
                      setDrawerMode('market');
                    }}
                    onPlotSystem={(sysId) => {
                      setSelectedSystemId(sysId);
                      setLandingSubTab('OVERVIEW');
                      setDrawerMode(null);
                    }}
                    onPlotAndJump={handlePlotAndJump}
                    onRefuel={handleRefuel}
                    onRepair={handleRepair}
                    onBuyUpgrade={handleBuyUpgrade}
                    onBuyShip={handleBuyShip}
                    onToggleStealth={handleToggleStealth}
                    onAcceptContract={handleAcceptContract}
                    onCompleteContract={handleCompleteContract}
                    onBuyLicense={handleBuyLicense}
                    onStartFlightExam={handleStartFlightExam}
                    onGrantCertifiedLicense={handleGrantCertifiedLicense}
                    initialFlightCourse={flightSchoolCourse}
                    onOpenFlightSchool={handleOpenFlightSchool}
                    onOpenContractsTab={() => {
                      setLandingSubTab('CONTRACTS');
                      setDrawerMode('facility');
                    }}
                    onEngageBountyTarget={handleEngageBountyTarget}
                    onCasinoDelta={handleCasinoDelta}
                    onTakeLoan={handleTakeLoan}
                    onRepayDebt={handleRepayDebt}
                    onPayMortgagePrincipal={handlePayMortgagePrincipal}
                    onBankDeposit={handleBankDeposit}
                    onBankWithdraw={handleBankWithdraw}
                  />
                );
              }

              return null;
            })()}

            {drawerMode === 'system' && !pendingEncounter && (
              <SystemLandingModal
                galaxy={galaxy}
                player={player}
                shipStats={shipStats}
                system={currentSystem}
                remainingPath={pausedRoutePath}
                onStopPlanner={() => setPausedRoutePath([])}
                onContinueJump={() => {
                  if (pausedRoutePath.length < 2) return;
                  const nextPath = pausedRoutePath;
                  setPausedRoutePath([]);
                  setDrawerMode(null);
                  soundFX.playJump();
                  setTravelAnim({
                    path: nextPath,
                    currentHopIndex: 0,
                    progress: 0,
                    finalDestinationId: nextPath[nextPath.length - 1],
                  });
                }}
                onDepart={() => setDrawerMode(null)}
                onOpenMarket={() => {
                  setMarketInitialSubTab('exchange');
                  setDrawerMode('market');
                }}
                onOpenContracts={() => {
                  setLandingSubTab('CONTRACTS');
                  setDrawerMode('facility');
                }}
                onOpenFlightSchool={() => handleOpenFlightSchool()}
                onEngageBlockade={() => handleEngageSystemBlockade()}
                onOpenBank={() => {
                  if (!isBankAvailableAtSystem(currentSystem)) {
                    soundFX.playAlert();
                    showNotice(
                      'Outer Rim Frontier: Too far from Republic territory for a bank branch — dock in central Republic Space.',
                      'warn'
                    );
                    return;
                  }
                  setLandingSubTab('BANK');
                  setDrawerMode('facility');
                }}
                onOpenCasino={() => {
                  setLandingSubTab('CASINO');
                  setDrawerMode('facility');
                }}
                onRefuel={handleQuickRefuel}
                onRepairHull={handleQuickRepair}
                onOpenShipyard={() => {
                  setLandingSubTab('SHIPYARD');
                  setDrawerMode('facility');
                }}
                onOpenBlackMarket={() => {
                  setMarketInitialSubTab('offgrid');
                  setDrawerMode('market');
                }}
                onMineCluster={handleMineCluster}
              />
            )}

            {/* Player & Vessel Dropdown Modal (Anchored downward from top status bar) */}
            {showPlayerInfo && (
              <PlayerInfoModal
                player={player}
                galaxy={galaxy}
                shipStats={shipStats}
                currentSystem={currentSystem}
                initialTab={playerInfoTab}
                onClose={() => setShowPlayerInfo(false)}
                onJettisonCargo={handleJettisonCargo}
                onSelectTitle={(titleId) => {
                  setPlayer({ ...player, activeTitleId: titleId });
                }}
                onCompleteContract={!pendingEncounter && !travelAnim ? handleCompleteContract : undefined}
                onEngageBountyTarget={!pendingEncounter && !travelAnim ? handleEngageBountyTarget : undefined}
                onPlotAndJump={!pendingEncounter && !travelAnim ? handlePlotAndJump : undefined}
                onOpenContracts={
                  !pendingEncounter && !travelAnim
                    ? () => {
                        setLandingSubTab('CONTRACTS');
                        setDrawerMode('facility');
                      }
                    : undefined
                }
                onOpenMarket={
                  !pendingEncounter && !travelAnim
                    ? () => {
                        setMarketInitialSubTab('exchange');
                        setDrawerMode('market');
                      }
                    : undefined
                }
                onOpenManufacturing={
                  !pendingEncounter && !travelAnim
                    ? () => {
                        setMarketInitialSubTab('manufacturing');
                        setDrawerMode('market');
                      }
                    : undefined
                }
                onOpenShipyard={
                  !pendingEncounter && !travelAnim && currentSystem.hasShipyard
                    ? () => {
                        setLandingSubTab('SHIPYARD');
                        setDrawerMode('facility');
                      }
                    : undefined
                }
              />
            )}
          </div>

          {/* Mid-Jump Encounter & Tactical Combat Modal */}
          {pendingEncounter && (
            <EncounterModal
              encounter={pendingEncounter.encounter}
              playerCredits={player.credits}
              playerFuel={player.ship.fuel}
              combatState={pendingEncounter.combat}
              result={pendingEncounter.result}
              hasRemainingHops={pendingEncounter.remainingPath.length > 1}
              onChooseOption={handleChooseEncounterOption}
              onCombatAction={handleCombatAction}
              onContinue={handleContinueAfterEncounter}
            />
          )}

          {/* Centered System Menu Modal */}
          {showSystemMenu && (
            <SystemMenuModal
              activeSlotId={activeSlotId}
              onClose={() => setShowSystemMenu(false)}
              onQuickSave={handleQuickSave}
              onOpenSaveSlots={() => {
                setSlotSummaries(listSlotSummaries());
                setShowSaveSlots(true);
              }}
              onOpenGuide={() => setShowGuide(true)}
              onExitToTitle={() => handleExitToTitle(false)}
              onSaveAndExit={() => handleExitToTitle(true)}
            />
          )}

          {/* In-Game Operations Manual Modal */}
          {showGuide && <OperationsManualModal onClose={() => setShowGuide(false)} />}

          {/* In-Game Save Slots Switcher / Backup Modal */}
          {showSaveSlots && (
            <SaveSlotsModal
              activeSlotId={activeSlotId}
              slotSummaries={slotSummaries}
              onClose={() => setShowSaveSlots(false)}
              onSaveCopyToSlot={handleSaveCopyToSlot}
              onLoadSlot={handleContinueSlot}
              onDeleteSlot={handleDeleteSlot}
              onImportedSlot={(slotId) => {
                setSlotSummaries(listSlotSummaries());
                if (slotId === activeSlotId) {
                  handleContinueSlot(slotId);
                }
              }}
            />
          )}

          {/* Non-intrusive Action Toast */}
          {notice && (
            <div
              role="status"
              className={`fixed bottom-5 right-5 z-[95] py-[14px] px-4 rounded-[12px] border text-xs font-medium shadow-[0_0_20px_rgba(6,182,212,0.18)] backdrop-blur-md transition-opacity ${
                notice.tone === 'good'
                  ? 'bg-[#040810]/95 border-emerald-500/60 text-emerald-300'
                  : notice.tone === 'warn'
                  ? 'bg-[#040810]/95 border-rose-500/60 text-rose-300'
                  : 'bg-[#040810]/95 border-cyan-500/40 text-cyan-100'
              }`}
            >
              {notice.text}
            </div>
          )}
        </div>
      ) : (
        <div className="relative z-10 h-screen w-screen flex items-center justify-center bg-transparent" />
      )}
      <LoadingOverlay
        visible={Boolean(loadingOverlay)}
        title={loadingOverlay?.title ?? ''}
        subtitle={loadingOverlay?.subtitle ?? ''}
      />
    </>
  );
}
