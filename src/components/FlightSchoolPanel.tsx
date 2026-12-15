import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  Crosshair,
  GraduationCap,
  Lock,
  Package,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { JOB_LICENSES, type JobLicenseDef } from '../data/commodities';
import { FlightExamResult, JobLicense, PlayerState, StarSystem } from '../types/game';
import { soundFX } from '../utils/sound';
import { RepublicFlag } from './RepublicFlag';
import { BountyPursuitCanvas } from './flightSchool/BountyPursuitCanvas';
import { FreightHaulCanvas } from './flightSchool/FreightHaulCanvas';
import { TransitShuttleCanvas } from './flightSchool/TransitShuttleCanvas';

interface FlightSchoolPanelProps {
  player: PlayerState;
  currentSystem: StarSystem;
  initialCourse?: JobLicense | null;
  onCertifyLicense: (license: JobLicense) => void;
  onStartFlightExam?: (license: JobLicense, fee: number) => void;
  onGrantCertifiedLicense?: (license: JobLicense) => void;
  onOpenContracts?: () => void;
}

interface CourseCurriculum {
  trackTitle: string;
  examTitle: string;
  protocolNote: string;
  stepLabel: string;
  hasLiveArcadeSim: boolean;
  checklist: string[];
}

const FLIGHT_SCHOOL_RETEST_FEE = 1500;

const CURRICULUM_BY_LICENSE: Record<JobLicense, CourseCurriculum> = {
  'Freight Hauler': {
    trackTitle: 'Commercial Freight Operations',
    examTitle: 'Hazardous Hauling Corridor Run',
    protocolNote:
      'Guide an inertia-heavy rig with a tethered volatile cargo pod through drifting asteroids and solar flare bands to clear Gates G1–G3 in 50s.',
    stepLabel: 'Live Tactical Flight Exam · 50s Hazardous Cargo Run',
    hasLiveArcadeSim: true,
    checklist: [],
  },
  Transit: {
    trackTitle: 'Civilian Orbital & Starport Transit',
    examTitle: 'Rapid Orbital Shuttle Run',
    protocolNote:
      'Shuttle passengers between highlighted orbital pads (Pad A–D), braking gently inside docking zones while weaving past cross-traffic to deliver 4 fares within 45s.',
    stepLabel: 'Live Tactical Flight Exam · 45s Orbital Shuttle Run',
    hasLiveArcadeSim: true,
    checklist: [],
  },
  'Bounty Hunter': {
    trackTitle: 'Galactic Republic Enforcement Wing',
    examTitle: 'Cat & Mouse Fugitive Intercept Sim',
    protocolNote:
      'Keep an evasive outlaw inside your cyan scanner lock ring until reaching 100% Lock-On while dodging shock mines and drifting asteroids.',
    stepLabel: 'Live Tactical Flight Exam · 35s Intercept Simulation',
    hasLiveArcadeSim: true,
    checklist: [],
  },
};

function getCourseIcon(id: JobLicense) {
  if (id === 'Freight Hauler') return <Package className="w-5 h-5 text-amber-400" />;
  if (id === 'Transit') return <Users className="w-5 h-5 text-cyan-400" />;
  return <Crosshair className="w-5 h-5 text-rose-400" />;
}

export const FlightSchoolPanel: React.FC<FlightSchoolPanelProps> = ({
  player,
  currentSystem,
  initialCourse = null,
  onCertifyLicense,
  onStartFlightExam,
  onGrantCertifiedLicense,
  onOpenContracts,
}) => {
  const ownedLicenses = player.licenses ?? [];
  const attempts = player.flightSchoolAttempts ?? {};

  const [selectedCourse, setSelectedCourse] = useState<JobLicense | null>(initialCourse);
  const [checks, setChecks] = useState<boolean[]>([false, false, false]);
  const [examPhase, setExamPhase] = useState<'BRIEFING' | 'RUNNING' | 'RESULT'>('BRIEFING');
  const [examRunKey, setExamRunKey] = useState(0);
  const [examResult, setExamResult] = useState<FlightExamResult | null>(null);
  const [justCertified, setJustCertified] = useState<JobLicense | null>(null);

  useEffect(() => {
    if (initialCourse && !(player.licenses ?? []).includes(initialCourse)) {
      setSelectedCourse(initialCourse);
      setChecks([false, false, false]);
      setExamPhase('BRIEFING');
      setExamResult(null);
      setJustCertified(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCourse]);

  const activeDef: JobLicenseDef | undefined = selectedCourse
    ? JOB_LICENSES.find((l) => l.id === selectedCourse)
    : undefined;
  const activeCurriculum = selectedCourse ? CURRICULUM_BY_LICENSE[selectedCourse] : undefined;

  const getCourseFee = (lic: JobLicenseDef): { fee: number; isRetest: boolean } => {
    const curriculum = CURRICULUM_BY_LICENSE[lic.id];
    if (curriculum.hasLiveArcadeSim && attempts[lic.id]) {
      return { fee: FLIGHT_SCHOOL_RETEST_FEE, isRetest: true };
    }
    return { fee: lic.fee, isRetest: false };
  };

  const handleOpenCourse = (lic: JobLicenseDef) => {
    soundFX.playClick();
    setSelectedCourse(lic.id);
    setChecks([false, false, false]);
    setExamPhase('BRIEFING');
    setExamResult(null);
    setJustCertified(null);
  };

  const handleToggleCheck = (idx: number) => {
    soundFX.playClick();
    setChecks((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  const handleCompleteCheckRide = () => {
    if (!activeDef) return;
    if (ownedLicenses.includes(activeDef.id)) return;
    if (player.credits < activeDef.fee) {
      soundFX.playAlert();
      return;
    }
    onCertifyLicense(activeDef.id);
    setJustCertified(activeDef.id);
    setSelectedCourse(null);
  };

  const handleLaunchArcadeExam = () => {
    if (!activeDef) return;
    if (ownedLicenses.includes(activeDef.id)) return;
    const { fee } = getCourseFee(activeDef);
    if (player.credits < fee) {
      soundFX.playAlert();
      return;
    }
    onStartFlightExam?.(activeDef.id, fee);
    setExamResult(null);
    setExamRunKey((k) => k + 1);
    setExamPhase('RUNNING');
  };

  const handleArcadeComplete = (result: FlightExamResult) => {
    if (!activeDef) return;
    setExamResult(result);
    setExamPhase('RESULT');
    if (result.passed) {
      if (onGrantCertifiedLicense) {
        onGrantCertifiedLicense(activeDef.id);
      } else {
        onCertifyLicense(activeDef.id);
      }
      setJustCertified(activeDef.id);
    }
  };

  const allChecked = checks.every(Boolean);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-y-auto bg-transparent p-4 lg:p-6">
      <div className="max-w-[1160px] w-full mx-auto flex-1 flex flex-col gap-5">
        {/* Academy Header */}
        <div className="shrink-0 border-b border-cyan-500/25 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs text-cyan-300/80 flex items-center gap-2">
              <RepublicFlag size="xs" />
              <span>Galactic Transit Department · {currentSystem.name} Academy Terminal</span>
            </div>
            <h1
              className="text-2xl font-bold text-zinc-50 flex items-center gap-2.5"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <GraduationCap className="w-6 h-6 text-cyan-400" />
              <span>GTD Flight School &amp; Licensing</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="px-3 py-1.5 rounded-lg bg-[#080E18] border border-cyan-500/35 text-cyan-200 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Basic Pilot&apos;s License: Active</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-[#070E18] border border-cyan-500/30 font-mono tabular-nums text-amber-400 font-semibold">
              {player.credits.toLocaleString()} cr
            </div>
          </div>
        </div>

        {/* Graduation Banner */}
        {justCertified && examPhase !== 'RESULT' && (
          <div className="rounded-[12px] bg-emerald-950/35 border border-emerald-400/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Award className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-emerald-300">
                  Certification Granted: {JOB_LICENSES.find((l) => l.id === justCertified)?.name}
                </div>
                <p className="text-xs text-zinc-300 mt-0.5">
                  Your transponder has been updated across the Galactic Republic registry. Official charters for this career track are now unlocked at every starport.
                </p>
              </div>
            </div>
            {onOpenContracts && (
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onOpenContracts();
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                <span>Open Contracts Board</span>
              </button>
            )}
          </div>
        )}

        {/* Active Course Terminal OR 3-Track Catalog */}
        {activeDef && activeCurriculum ? (
          activeCurriculum.hasLiveArcadeSim ? (
            <div className="rounded-[12px] bg-[#080D16]/95 border border-cyan-500/40 p-5 sm:p-6 space-y-5 shadow-[0_0_24px_rgba(6,182,212,0.12)]">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cyan-500/20 pb-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-[10px] bg-[#0E1624] border border-cyan-500/35 shrink-0">
                    {getCourseIcon(activeDef.id)}
                  </div>
                  <div>
                    <div className="text-[11px] font-mono text-cyan-300 uppercase tracking-wider">
                      {activeCurriculum.stepLabel}
                    </div>
                    <h2
                      className="text-xl font-bold text-zinc-50 mt-0.5"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {activeDef.name} — {activeCurriculum.examTitle}
                    </h2>
                    <p className="text-xs text-zinc-300 mt-1 max-w-2xl leading-relaxed">
                      {activeCurriculum.protocolNote}
                    </p>
                  </div>
                </div>

                {examPhase !== 'RUNNING' && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setSelectedCourse(null);
                      setExamPhase('BRIEFING');
                      setExamResult(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#070E18] border border-cyan-500/30 text-cyan-100 hover:bg-[#081322] hover:border-cyan-400/55 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>All Tracks</span>
                  </button>
                )}
              </div>

              {examPhase === 'RUNNING' && (
                <div className="flex flex-col items-center py-1">
                  {activeDef.id === 'Transit' ? (
                    <TransitShuttleCanvas
                      key={`transit_exam_${examRunKey}`}
                      onComplete={handleArcadeComplete}
                    />
                  ) : activeDef.id === 'Freight Hauler' ? (
                    <FreightHaulCanvas
                      key={`freight_exam_${examRunKey}`}
                      onComplete={handleArcadeComplete}
                    />
                  ) : (
                    <BountyPursuitCanvas
                      key={`bounty_exam_${examRunKey}`}
                      onComplete={handleArcadeComplete}
                    />
                  )}
                </div>
              )}

              {examPhase === 'RESULT' && examResult && (
                <div className="space-y-4">
                  <div
                    className={`rounded-[12px] p-4 border flex items-start gap-3 ${
                      examResult.passed
                        ? 'bg-emerald-950/35 border-emerald-400/60'
                        : 'bg-rose-950/35 border-rose-500/60'
                    }`}
                  >
                    {examResult.passed ? (
                      <Award className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <div
                        className={`text-base font-bold ${
                          examResult.passed ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {examResult.passed
                          ? `Passed! ${activeDef.name} Certified`
                          : activeDef.id === 'Transit'
                          ? 'Shuttle Qualification Failed'
                          : activeDef.id === 'Freight Hauler'
                          ? 'Hazardous Haul Qualification Failed'
                          : 'Intercept Qualification Failed'}
                      </div>
                      <p className="text-xs text-zinc-200 leading-relaxed">{examResult.summary}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
                    {activeDef.id === 'Transit' ? (
                      <div className="rounded-[10px] bg-[#070E18] border border-cyan-500/25 p-3">
                        <div className="text-zinc-400 font-sans">Fares Delivered</div>
                        <div className="text-base font-bold text-emerald-400 mt-0.5">
                          {examResult.faresCompleted ?? 0}/{examResult.targetFares ?? 4}
                        </div>
                      </div>
                    ) : activeDef.id === 'Freight Hauler' ? (
                      <div className="rounded-[10px] bg-[#070E18] border border-cyan-500/25 p-3">
                        <div className="text-zinc-400 font-sans">Gates Cleared</div>
                        <div className="text-base font-bold text-amber-400 mt-0.5">
                          {examResult.gatesCleared ?? 0}/{examResult.targetGates ?? 3}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-[10px] bg-[#070E18] border border-cyan-500/25 p-3">
                        <div className="text-zinc-400 font-sans">Peak Lock-On</div>
                        <div className="text-base font-bold text-amber-400 mt-0.5">
                          {examResult.peakLockPct ?? 0}%
                        </div>
                      </div>
                    )}
                    <div className="rounded-[10px] bg-[#070E18] border border-cyan-500/25 p-3">
                      <div className="text-zinc-400 font-sans">Elapsed Time</div>
                      <div className="text-base font-bold text-cyan-300 mt-0.5">
                        {examResult.timeElapsed}s
                      </div>
                    </div>
                    <div className="rounded-[10px] bg-[#070E18] border border-cyan-500/25 p-3">
                      <div className="text-zinc-400 font-sans">Hull Integrity</div>
                      <div className="text-base font-bold text-zinc-100 mt-0.5">
                        {examResult.hullRemaining}/{examResult.maxHull}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-cyan-500/20">
                    {examResult.passed ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            soundFX.playClick();
                            setSelectedCourse(null);
                            setExamPhase('BRIEFING');
                            setExamResult(null);
                          }}
                          className="px-4 py-2 text-xs font-medium rounded-lg bg-[#070E18] border border-cyan-500/30 text-cyan-100 hover:bg-[#081322] hover:border-cyan-400/55 transition-colors cursor-pointer"
                        >
                          Return to Academy Tracks
                        </button>
                        {onOpenContracts && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFX.playClick();
                              onOpenContracts();
                            }}
                            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                          >
                            <span>Open Contracts &amp; Warrants Board</span>
                          </button>
                        )}
                      </>
                    ) : (
                      (() => {
                        const { fee } = getCourseFee(activeDef);
                        const canRetry = player.credits >= fee;
                        return (
                          <button
                            type="button"
                            disabled={!canRetry}
                            onClick={handleLaunchArcadeExam}
                            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:border disabled:border-cyan-500/20 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>
                              {canRetry
                                ? `Retry ${
                                    activeDef.id === 'Transit'
                                      ? 'Shuttle'
                                      : activeDef.id === 'Freight Hauler'
                                      ? 'Haul'
                                      : 'Pursuit'
                                  } Exam (${fee.toLocaleString()} cr Re-Test Fee)`
                                : `Need ${fee.toLocaleString()} cr for Re-Test`}
                            </span>
                          </button>
                        );
                      })()
                    )}
                  </div>
                </div>
              )}

              {examPhase === 'BRIEFING' && (
                (() => {
                  const { fee, isRetest } = getCourseFee(activeDef);
                  const canAfford = player.credits >= fee;
                  return (
                    <div className="space-y-4">
                      {activeDef.id === 'Transit' ? (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                          <div className="rounded-[10px] bg-[#0E1624]/80 border border-cyan-500/25 p-3.5 space-y-1">
                            <div className="font-semibold text-cyan-200">1. Hail &amp; Board Passengers</div>
                            <p className="text-zinc-400 leading-relaxed">
                              Steer with <span className="font-mono text-zinc-200">WASD / Arrows</span> or cursor drag to highlighted pads (<span className="font-mono text-zinc-200">Pad A–D</span>) and hold <span className="font-mono text-amber-300">Space</span> or ease thrust to dock cleanly.
                            </p>
                          </div>
                          <div className="rounded-[10px] bg-[#0E1624]/80 border border-cyan-500/25 p-3.5 space-y-1">
                            <div className="font-semibold text-emerald-300">2. Deliver 4 Fares in 45s</div>
                            <p className="text-zinc-400 leading-relaxed">
                              Once boarded, race to the emerald destination pad to complete the dispatch. Grab green Overdrive cells for quick thruster bursts.
                            </p>
                          </div>
                          <div className="rounded-[10px] bg-[#0E1624]/80 border border-cyan-500/25 p-3.5 space-y-1">
                            <div className="font-semibold text-rose-300">3. Dodge Concourse Traffic</div>
                            <p className="text-zinc-400 leading-relaxed">
                              Weave between orbital lane shuttles and service tugs. Your shuttle holds <span className="font-mono text-zinc-200">3 Hull Integrity</span> before automatic fail.
                            </p>
                          </div>
                        </div>
                      ) : activeDef.id === 'Freight Hauler' ? (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                          <div className="rounded-[10px] bg-[#0E1624]/80 border border-cyan-500/25 p-3.5 space-y-1">
                            <div className="font-semibold text-amber-300">1. Heavy Rig &amp; Cargo Pod</div>
                            <p className="text-zinc-400 leading-relaxed">
                              Pilot with <span className="font-mono text-zinc-200">WASD / Arrows</span> (hold <span className="font-mono text-amber-300">Space</span> to retro-brake) or drag cursor. Mind the trailing volatile cargo pod&apos;s inertia!
                            </p>
                          </div>
                          <div className="rounded-[10px] bg-[#0E1624]/80 border border-cyan-500/25 p-3.5 space-y-1">
                            <div className="font-semibold text-emerald-300">2. Clear Gates G1–G3</div>
                            <p className="text-zinc-400 leading-relaxed">
                              Thread mid-corridor asteroids to reach each emerald Delivery Gate within <span className="font-mono text-zinc-200">50s</span>. Green Stabilizer Buoys grant Torque Boost.
                            </p>
                          </div>
                          <div className="rounded-[10px] bg-[#0E1624]/80 border border-cyan-500/25 p-3.5 space-y-1">
                            <div className="font-semibold text-rose-300">3. Outlast Solar Flares</div>
                            <p className="text-zinc-400 leading-relaxed">
                              Evade pulsing amber <span className="font-mono text-amber-300">Solar Flare</span> bands before they erupt. Both hull &amp; tethered pod share <span className="font-mono text-zinc-200">3 Hull Integrity</span>.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                          <div className="rounded-[10px] bg-[#0E1624]/80 border border-cyan-500/25 p-3.5 space-y-1">
                            <div className="font-semibold text-cyan-200">1. Cat &amp; Mouse Pursuit</div>
                            <p className="text-zinc-400 leading-relaxed">
                              Steer with <span className="font-mono text-zinc-200">WASD / Arrows</span> or cursor drag to close inside the cyan scanner ring around the fleeing outlaw.
                            </p>
                          </div>
                          <div className="rounded-[10px] bg-[#0E1624]/80 border border-cyan-500/25 p-3.5 space-y-1">
                            <div className="font-semibold text-amber-300">2. Reach 100% Lock-On</div>
                            <p className="text-zinc-400 leading-relaxed">
                              Hold pursuit range for ~4 seconds total within the <span className="font-mono text-zinc-200">35s</span> window. Grab green Overclock diamonds for +12% lock &amp; speed boost.
                            </p>
                          </div>
                          <div className="rounded-[10px] bg-[#0E1624]/80 border border-cyan-500/25 p-3.5 space-y-1">
                            <div className="font-semibold text-rose-300">3. Avoid Mines &amp; Rocks</div>
                            <p className="text-zinc-400 leading-relaxed">
                              Your interceptor carries <span className="font-mono text-zinc-200">3 Hull Integrity</span>. Dodge outlaw shock mines and drifting asteroids to stay qualified.
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="pt-2 border-t border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-zinc-300">
                          {isRetest ? 'Re-Test Fee: ' : 'Academy Tuition: '}
                          <span className="font-mono font-semibold text-amber-400">
                            {fee.toLocaleString()} cr
                          </span>
                          {isRetest ? (
                            <span className="text-emerald-300 ml-2">(Discounted Simulator Re-Test)</span>
                          ) : (
                            <span className="text-zinc-400 ml-2">
                              (Re-tests discounted to 1,500 cr if needed)
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={handleLaunchArcadeExam}
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-cyan-400 text-zinc-950 hover:bg-cyan-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:border disabled:border-cyan-500/20 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          {activeDef.id === 'Transit' ? (
                            <Users className="w-4 h-4" />
                          ) : activeDef.id === 'Freight Hauler' ? (
                            <Package className="w-4 h-4" />
                          ) : (
                            <Crosshair className="w-4 h-4" />
                          )}
                          <span>
                            {canAfford
                              ? `Pay ${fee.toLocaleString()} cr & Launch ${
                                  activeDef.id === 'Transit'
                                    ? 'Shuttle'
                                    : activeDef.id === 'Freight Hauler'
                                    ? 'Haul'
                                    : 'Pursuit'
                                } Exam`
                              : `Insufficient Credits (${fee.toLocaleString()} cr needed)`}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          ) : (
            <div className="rounded-[12px] bg-[#080D16]/95 border border-cyan-500/40 p-5 sm:p-6 space-y-5 shadow-[0_0_24px_rgba(6,182,212,0.12)]">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cyan-500/20 pb-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-[10px] bg-[#0E1624] border border-cyan-500/35 shrink-0">
                    {getCourseIcon(activeDef.id)}
                  </div>
                  <div>
                    <div className="text-[11px] font-mono text-cyan-300 uppercase tracking-wider">
                      {activeCurriculum.stepLabel}
                    </div>
                    <h2
                      className="text-xl font-bold text-zinc-50 mt-0.5"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {activeDef.name} — {activeCurriculum.examTitle}
                    </h2>
                    <p className="text-xs text-zinc-300 mt-1 max-w-2xl leading-relaxed">
                      {activeCurriculum.protocolNote}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setSelectedCourse(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#070E18] border border-cyan-500/30 text-cyan-100 hover:bg-[#081322] hover:border-cyan-400/55 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>All Tracks</span>
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-cyan-200 flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-cyan-400" />
                  <span>GTD Practical Check-Ride Verification ({checks.filter(Boolean).length}/3)</span>
                </div>

                <div className="space-y-2">
                  {activeCurriculum.checklist.map((item, idx) => {
                    const checked = checks[idx];
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => handleToggleCheck(idx)}
                        className={`w-full text-left px-4 py-3 rounded-[10px] border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          checked
                            ? 'bg-cyan-950/45 border-cyan-400/70 text-cyan-100'
                            : 'bg-[#070E18] border-cyan-500/25 text-zinc-300 hover:border-cyan-400/50'
                        }`}
                      >
                        <span className="text-xs font-medium">{item}</span>
                        <span
                          className={`text-[11px] font-mono px-2 py-0.5 rounded border shrink-0 ${
                            checked
                              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                              : 'bg-[#040810] border-cyan-500/25 text-zinc-500'
                          }`}
                        >
                          {checked ? 'VERIFIED' : 'CONFIRM'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-zinc-400">
                  Tuition Fee:{' '}
                  <span className="font-mono font-semibold text-amber-400">
                    {activeDef.fee.toLocaleString()} cr
                  </span>{' '}
                  · Charged upon final certification issuance
                </div>

                <button
                  type="button"
                  disabled={!allChecked || player.credits < activeDef.fee}
                  onClick={handleCompleteCheckRide}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-cyan-400 text-zinc-950 hover:bg-cyan-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:border disabled:border-cyan-500/20 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {player.credits < activeDef.fee
                      ? `Insufficient Credits (${activeDef.fee.toLocaleString()} cr needed)`
                      : !allChecked
                      ? 'Confirm All Check-Ride Steps Above'
                      : `Pay ${activeDef.fee.toLocaleString()} cr & Certify License`}
                  </span>
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="rounded-[10px] bg-[#080E18]/85 border border-cyan-500/25 px-4 py-3 text-xs text-zinc-300 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>
                Your <span className="text-cyan-300 font-medium">Basic Pilot&apos;s License</span> clears you for open Commodity Exchanges, mining belts, manufacturing, and shipyards. Complete any specialization course below to unlock Republic &amp; Guild contract boards.
              </span>
              <span className="font-mono text-[11px] text-cyan-300 shrink-0">
                {ownedLicenses.length} / 3 Licenses Certified
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {JOB_LICENSES.map((lic) => {
                const isCertified = ownedLicenses.includes(lic.id);
                const curriculum = CURRICULUM_BY_LICENSE[lic.id];
                const { fee, isRetest } = getCourseFee(lic);
                const canAfford = player.credits >= fee;

                return (
                  <div
                    key={lic.id}
                    className={`rounded-[12px] p-5 border flex flex-col justify-between gap-4 transition-colors ${
                      isCertified
                        ? 'bg-[#081312]/90 border-emerald-500/60'
                        : 'bg-[#080E18]/90 border-cyan-500/30'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="p-2 rounded-[10px] bg-[#0E1624] border border-cyan-500/30">
                          {getCourseIcon(lic.id)}
                        </div>
                        {isCertified ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/50 text-[11px] font-semibold text-emerald-300">
                            <BadgeCheck className="w-3.5 h-3.5" />
                            <span>Certified</span>
                          </span>
                        ) : (
                          <div className="text-right">
                            <span className="text-xs font-mono font-semibold text-amber-400 tabular-nums">
                              {fee.toLocaleString()} cr
                            </span>
                            {isRetest && (
                              <div className="text-[10px] font-mono text-emerald-300">
                                Re-Test Rate
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="text-[11px] font-mono text-cyan-300/80 uppercase tracking-wide">
                          {curriculum.trackTitle}
                        </div>
                        <h3 className="text-base font-bold text-zinc-100 mt-0.5">
                          {lic.name}
                        </h3>
                        <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                          {lic.summary}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-cyan-500/15 space-y-1">
                        <div className="text-[11px] font-medium text-cyan-200 flex items-center justify-between gap-2">
                          <span>Exam: {curriculum.examTitle}</span>
                          {curriculum.hasLiveArcadeSim && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-300">
                              LIVE SIM
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-400 leading-snug">
                          {curriculum.protocolNote}
                        </div>
                      </div>
                    </div>

                    {isCertified ? (
                      <div className="px-3 py-2 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-center text-xs font-semibold text-emerald-300">
                        License Active on Vessel Transponder
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => handleOpenCourse(lic)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-cyan-400 text-zinc-950 hover:bg-cyan-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:border disabled:border-cyan-500/20 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        {!canAfford && <Lock className="w-3.5 h-3.5" />}
                        <span>
                          {canAfford
                            ? curriculum.hasLiveArcadeSim
                              ? `Enroll & Take Exam (${fee.toLocaleString()} cr)`
                              : `Enroll & Begin Check-Ride (${fee.toLocaleString()} cr)`
                            : `Need ${fee.toLocaleString()} cr Tuition`}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
