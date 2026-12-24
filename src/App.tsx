import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Camera, Castle, Check, ChevronDown, ChevronUp, CircleHelp, Crosshair, Eye, EyeOff, Flag as FlagIcon,
  Flame, Focus, Gamepad2, Hand, Landmark, Maximize, Minimize, Mouse, MousePointer2, Paintbrush, Pause, PersonStanding, Play,
  RotateCcw, Scan, Settings, Shuffle, SlidersHorizontal, Sparkles, Swords, Trophy,
  UsersRound, Volume2, VolumeX, Wind, X, Zap,
} from 'lucide-react';
import { Game, type Mode, type Stats, type Tool, type View } from './game/Game';
import {
  ARENAS, army, compTotal, isMountZone, MOUNT_ZONE_NAMES, PRESETS, SHOTS, UNIT_SPECS, UNIT_TYPES, WEAPONS, ZONE_NAMES,
  type ArenaId, type Composition, type Gear, type Projectile, type Team, type UnitType,
} from './game/units';
import {
  allEntrantCount, createTournament, matchNumber, nextMatch, playedCount, recordWinner, simulateAll, simulateRound,
  simulateWinner, sizeOptions, totalFights, userNextMatch,
  type Entrant, type TMatch, type TournamentFormat, type TournamentState,
} from './game/tournament';
import type { Clip } from './game/motion';
import { Brand, Flag, Helm, Portrait } from './components/Artwork';
import { ImpactTools, Meter, Roster, UnitPanel, WarriorDetails } from './components/Panels';
import { EntrantPicker, TournamentBracket } from './components/Tournament';

const tabs = [
  { id: 'showcase', label: 'Showcase', icon: <Helm /> },
  { id: 'duel', label: 'Duel', icon: <Swords strokeWidth={2.8} /> },
  { id: 'battle', label: 'Battle', icon: <Castle strokeWidth={2.6} /> },
  { id: 'tournament', label: 'Tournament', icon: <Trophy strokeWidth={2.6} /> },
] as const;
const views = [
  { id: 'overview', label: 'Overview', icon: <Scan /> },
  { id: 'ground', label: 'Low angle', icon: <Camera /> },
  { id: 'follow', label: 'Follow action', icon: <Focus /> },
] as const;
const blueRed: Team[] = ['blue', 'red'];
const times = [.25, .5, 1, 2];
const bloodLevels = [
  { label: 'Off', value: 0 },
  { label: 'Low', value: .4 },
  { label: 'Normal', value: 1 },
  { label: 'High', value: 1.8 },
  { label: 'Extreme', value: 2.6 },
];
const randomPick = (avoid: UnitType) => {
  const list = UNIT_TYPES.filter(t => t !== avoid);
  return list[Math.floor(Math.random() * list.length)];
};
const time = (n: number) => [Math.floor(n / 60), Math.floor(n % 60)].map(x => x.toString().padStart(2, '0')).join(':');
type Dialog = 'settings' | 'details' | 'help' | null;
type Popover = 'camera' | 'preset' | 'tools' | 'arena' | null;

function IconButton({ label, children, click, active = false, extra = '' }: {
  label: string; children: ReactNode; click: () => void; active?: boolean; extra?: string;
}) {
  return <button title={label} type="button" className={`icon-button ${active ? 'active' : ''} ${extra}`} aria-label={label} onClick={click}>{children}</button>;
}

function Switch({ label, checked, toggle }: { label: string; checked: boolean; toggle: () => void }) {
  return <button className="config-switch" aria-checked={checked} role="switch" onClick={toggle}>{label}<span><i /></span></button>;
}

function Overlay({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog aria-label={title} className="overlay" ref={ref} onCancel={close} onClick={e => { if (e.target === ref.current) close(); }}>
    <div className="panel modal">
      <button type="button" className="bare close" onClick={close} aria-label="Close" autoFocus><X /></button>
      {children}
    </div>
  </dialog>;
}

function CombatHud({ stats, duel }: { stats: Stats; duel: Record<Team, UnitType> }) {
  const isDuel = stats.mode === 'duel';
  return <>
    <div className="combat-hud">
      {blueRed.map(team => <div key={team} className={`team-hud ${team}`}>
        {isDuel ? <div className="fighter-pic"><Portrait type={duel[team]} team={team} /></div> : <Flag team={team} />}
        <div className="team-stats">
          <div className="flex items-center justify-between">
            <strong>{isDuel ? UNIT_SPECS[duel[team]].name : team === 'blue' ? 'Blue army' : 'Red army'}</strong>
            <span>{isDuel ? `${Math.ceil(stats[team].hp)} HP` : `${stats[team].alive} / ${stats[team].total}`}</span>
          </div>
          <Meter kind={team} value={stats[team].hp} max={stats[team].max} />
        </div>
      </div>)}
    </div>
    {!stats.winner && <div className="event-feed" aria-live="polite">
      {stats.events.slice(-3).map(e => <div key={e.id} className={e.team}><FlagIcon size={15} fill="currentColor" />{e.text}</div>)}
    </div>}
  </>;
}

export default function App() {
  const container = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [team, setTeam] = useState<Team>('blue');
  const [hero, setHero] = useState<UnitType>('spearman');
  const [clip, setClip] = useState<Clip>('idle');
  const [tool, setTool] = useState<Tool>('wound');
  const [melee, setMelee] = useState<Gear>('arming');
  const [shot, setShot] = useState<Projectile>('arrow');
  const [mapping, setMapping] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [pop, setPop] = useState<Popover>(null);
  const [hidden, setHidden] = useState(false);
  const [glError, setGlError] = useState(false);
  const [sound, setSound] = useState(true);
  const [shake, setShake] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [blood, setBlood] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [duel, setDuel] = useState({ blue: 'wizard' as UnitType, red: 'minotaur' as UnitType });
  const [formations, setFormations] = useState({ blue: PRESETS[0].blue, red: PRESETS[0].red });
  const [preset, setPreset] = useState(0);
  const [tray, setTray] = useState<'roster' | 'moves' | 'impact'>('roster');
  const [trayTeam, setTrayTeam] = useState<Team>('blue');
  const [notice, setNotice] = useState('');
  const timer = useRef(0);
  // Knockout tournament (1v1 and 2v2) — React-side state driving the duel/battle engine match by match.
  const [inTournament, setInTournament] = useState(false);
  const [tFormat, setTFormat] = useState<TournamentFormat>('1v1');
  const [tSize, setTSize] = useState<number>(() => allEntrantCount('1v1'));
  const [myEnabled, setMyEnabled] = useState(true);
  const [myPicks, setMyPicks] = useState<UnitType[]>(['knight']);
  const [bracket, setBracket] = useState<TournamentState>(() => createTournament('1v1', ['knight'], allEntrantCount('1v1')));
  const [matchPhase, setMatchPhase] = useState<'setup' | 'playing' | 'done' | 'draw' | 'champion'>('setup');
  const [playingMatchId, setPlayingMatchId] = useState<TMatch['id'] | null>(null);
  const [playingMatch, setPlayingMatch] = useState<TMatch | null>(null);
  const [lastResult, setLastResult] = useState<{ winner: Entrant; loser: Entrant; match: TMatch } | null>(null);
  const [autoWatch, setAutoWatch] = useState(false);
  const bracketRef = useRef(bracket);
  const playingRef = useRef<TMatch | null>(null);
  const recordedRef = useRef<string | null>(null);
  const autoWatchRef = useRef(false);
  const tourneyTimer = useRef(0);
  const mode = stats?.mode ?? 'showcase';
  const running = stats?.running ?? false;
  const winner = stats?.winner;
  const controlled = stats?.controlled ?? null;
  const arenaId: ArenaId = stats?.arena ?? 'meadow';
  const currentArena = ARENAS.find(a => a.id === arenaId) ?? ARENAS[0];
  const setup = mode !== 'showcase' && !running;
  const liveComp = stats?.comp ?? formations;
  const activeBrush = stats?.brush ?? { team: 'blue' as Team, type: 'knight' as UnitType };
  const placementTool = stats?.placementTool ?? 'place';
  const painting = mode === 'battle' && !running && !controlled && placementTool === 'place';
  const empty = !compTotal(liveComp.blue) || !compTotal(liveComp.red);

  useEffect(() => {
    let job = 0;
    const frame = requestAnimationFrame(() => {
      try {
        const g = new Game(container.current!);
        g.screenShake = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        gameRef.current = g;
        const sync = () => setStats(g.stats());
        g.onChange = sync;
        sync();
        job = window.setInterval(() => {
          if (!document.hidden && (g.running || g.controlled || (g.hero && (g.hero.hp !== g.hero.spec.hp || g.hero.mountHP !== g.hero.mountMaxHP || g.hero.rampaging || g.hero.manual === 'attack' || g.hero.stamina < 100 || g.hero.lastHit)))) sync();
        }, 40);
      } catch (e) {
        console.error(e);
        setGlError(true);
      }
    });
    const onFull = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFull);
    return () => {
      document.removeEventListener('fullscreenchange', onFull);
      cancelAnimationFrame(frame);
      clearInterval(job);
      clearTimeout(timer.current);
      clearTimeout(tourneyTimer.current);
      gameRef.current?.dispose();
      gameRef.current = null;
    };
  }, []);

  const run = useCallback((action: (g: Game) => void) => {
    const g = gameRef.current;
    if (!g) return;
    action(g);
    setStats(g.stats());
  }, []);

  const inform = (text: string) => {
    setNotice(text);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(''), 2160);
  };
  const focusMode = () => {
    setHidden(!hidden);
    setPop(null);
    setDialog(null);
    gameRef.current?.setHUD(hidden);
  };
  const full = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { focusMode(); }
  };
  const mute = () => { run(g => { g.soundOn = !sound; }); setSound(!sound); };

  /* ---- Knockout tournament ---- */
  const compOf = (e: Entrant): Composition => {
    const c = army();
    e.types.forEach(t => { c[t]++; });
    return c;
  };
  const applyBracket = (next: TournamentState) => { bracketRef.current = next; setBracket(next); };
  const stopTournamentTimers = () => { clearTimeout(tourneyTimer.current); };
  const loadMatchPreview = (match: TMatch | null) => {
    if (!match?.a || !match.b) return;
    const { a, b } = match;
    const fmt = bracketRef.current.format;
    run(g => {
      if (g.controlled) g.releaseControl();
      if (fmt === '1v1') g.duel(a.types[0], b.types[0]);
      else g.battle(compOf(a), compOf(b));
    });
  };
  const startTournamentMatch = (match: TMatch, asUser = false) => {
    if (!match.a || !match.b) return;
    const { a, b } = match;
    const fmt = bracketRef.current.format;
    stopTournamentTimers();
    recordedRef.current = null;
    playingRef.current = match;
    setPlayingMatch(match);
    setPlayingMatchId(match.id);
    setLastResult(null);
    setMatchPhase('playing');
    run(g => {
      if (g.controlled) g.releaseControl();
      if (fmt === '1v1') g.duel(a.types[0], b.types[0]);
      else g.battle(compOf(a), compOf(b));
      g.start();
      if (asUser) {
        const userTeam: Team | null = a.isUser ? 'blue' : b.isUser ? 'red' : null;
        if (userTeam) {
          const target = g.allies(userTeam).find(s => !s.dead && !s.rampaging);
          if (target) g.controlUnit(target);
        }
      }
    });
  };
  const finishTournamentMatch = (match: TMatch, winner: Entrant) => {
    if (recordedRef.current === match.id) return;
    recordedRef.current = match.id;
    const loser = winner === match.a ? match.b! : match.a!;
    const updated = recordWinner(bracketRef.current, match.id, winner === match.a ? 'a' : 'b');
    applyBracket(updated);
    setLastResult({ winner, loser, match });
    playingRef.current = null;
    setPlayingMatch(null);
    setPlayingMatchId(null);
    if (updated.champion) {
      setMatchPhase('champion');
      autoWatchRef.current = false;
      setAutoWatch(false);
      const champ = updated.champion;
      run(g => { if (g.controlled) g.releaseControl(); g.showcaseUnit(champ.types[0], 'blue'); });
      return;
    }
    setMatchPhase('done');
    const nxt = nextMatch(updated);
    if (nxt) loadMatchPreview(nxt);
    if (autoWatchRef.current && nxt) {
      tourneyTimer.current = window.setTimeout(() => startTournamentMatch(nxt), 1700);
    }
  };
  const newTournament = (format: TournamentFormat = tFormat, picks: UnitType[] = myPicks, enabled: boolean = myEnabled, size: number = tSize) => {
    stopTournamentTimers();
    const state = createTournament(format, enabled ? picks : [], size);
    applyBracket(state);
    setLastResult(null);
    playingRef.current = null;
    recordedRef.current = null;
    setPlayingMatch(null);
    setPlayingMatchId(null);
    autoWatchRef.current = false;
    setAutoWatch(false);
    setMatchPhase('setup');
    loadMatchPreview(nextMatch(state));
  };
  const reseedIfFresh = (format: TournamentFormat, picks: UnitType[], enabled: boolean, size: number = tSize) => {
    if (playedCount(bracketRef.current) > 0) return;
    const state = createTournament(format, enabled ? picks : [], size);
    applyBracket(state);
    setLastResult(null);
    setMatchPhase('setup');
    loadMatchPreview(nextMatch(state));
  };
  const enterTournament = () => {
    stopTournamentTimers();
    setPop(null);
    setDialog(null);
    setMapping(false);
    setNotice('');
    recordedRef.current = null;
    playingRef.current = null;
    setPlayingMatch(null);
    setPlayingMatchId(null);
    autoWatchRef.current = false;
    setAutoWatch(false);
    setInTournament(true);
    const current = bracketRef.current;
    setMatchPhase(current.champion ? 'champion' : 'setup');
    const nxt = nextMatch(current);
    if (nxt) loadMatchPreview(nxt);
    else if (current.champion) run(g => g.showcaseUnit(current.champion!.types[0], 'blue'));
  };
  const exitTournament = () => {
    stopTournamentTimers();
    autoWatchRef.current = false;
    setAutoWatch(false);
    setInTournament(false);
    playingRef.current = null;
    setPlayingMatch(null);
    setPlayingMatchId(null);
    setMatchPhase('setup');
    run(g => {
      if (g.controlled) g.releaseControl();
      g.showcaseUnit(hero, team);
    });
  };
  const leaveMatch = () => {
    stopTournamentTimers();
    autoWatchRef.current = false;
    setAutoWatch(false);
    playingRef.current = null;
    recordedRef.current = null;
    setPlayingMatch(null);
    setPlayingMatchId(null);
    setMatchPhase('setup');
    loadMatchPreview(nextMatch(bracketRef.current));
  };
  const simulateCurrentTournamentMatch = (matchArg?: TMatch) => {
    const match = matchArg ?? playingRef.current ?? nextMatch(bracketRef.current);
    if (!match?.a || !match.b) return;
    recordedRef.current = null;
    finishTournamentMatch(match, simulateWinner(match.a, match.b));
  };
  const simulateAllTournament = () => {
    stopTournamentTimers();
    autoWatchRef.current = false;
    setAutoWatch(false);
    playingRef.current = null;
    const updated = simulateAll(bracketRef.current);
    recordedRef.current = 'final';
    applyBracket(updated);
    setPlayingMatch(null);
    setPlayingMatchId(null);
    setLastResult(null);
    setMatchPhase('champion');
    if (updated.champion) {
      const champ = updated.champion;
      run(g => { if (g.controlled) g.releaseControl(); g.showcaseUnit(champ.types[0], 'blue'); });
    }
  };
  const simulateRoundTournament = () => {
    stopTournamentTimers();
    autoWatchRef.current = false;
    setAutoWatch(false);
    playingRef.current = null;
    recordedRef.current = null;
    const updated = simulateRound(bracketRef.current);
    applyBracket(updated);
    setPlayingMatch(null);
    setPlayingMatchId(null);
    setLastResult(null);
    if (updated.champion) {
      recordedRef.current = 'final';
      setMatchPhase('champion');
      const champ = updated.champion;
      run(g => { if (g.controlled) g.releaseControl(); g.showcaseUnit(champ.types[0], 'blue'); });
    } else {
      setMatchPhase('done');
      loadMatchPreview(nextMatch(updated));
    }
  };
  const toggleAutoWatch = () => {
    const on = !autoWatch;
    autoWatchRef.current = on;
    setAutoWatch(on);
    if (on) {
      changeSpeedRef.current(2);
      if (matchPhase !== 'playing') {
        const match = matchPhase === 'draw'
          ? bracket.matches.find(m => m.id === playingMatchId) ?? null
          : nextMatch(bracketRef.current);
        if (match) startTournamentMatch(match);
      }
    } else {
      stopTournamentTimers();
    }
  };
  const changeTFormat = (format: TournamentFormat) => {
    if (format === tFormat) return;
    setTFormat(format);
    let picks = myPicks;
    if (format === '2v2' && picks.length < 2) {
      const pool = UNIT_TYPES.filter(t => !picks.includes(t));
      picks = [...picks, pool[Math.floor(Math.random() * pool.length)]];
      setMyPicks(picks);
    }
    if (format === '1v1') picks = picks.slice(0, 1);
    const size = allEntrantCount(format);
    setTSize(size);
    newTournament(format, picks, myEnabled, size);
  };
  const changeTSize = (size: number) => {
    if (size === tSize) return;
    setTSize(size);
    newTournament(tFormat, myPicks, myEnabled, size);
  };
  const toggleMyPick = (type: UnitType) => {
    let picks: UnitType[];
    if (tFormat === '1v1') picks = [type];
    else if (myPicks.includes(type)) picks = myPicks.filter(p => p !== type);
    else picks = myPicks.length >= 2 ? [myPicks[1], type] : [...myPicks, type];
    setMyPicks(picks);
    reseedIfFresh(tFormat, picks, myEnabled);
  };
  const randomMyPicks = () => {
    const pool = [...UNIT_TYPES];
    const picks: UnitType[] = [];
    const count = tFormat === '1v1' ? 1 : 2;
    for (let i = 0; i < count; i++) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    setMyPicks(picks);
    reseedIfFresh(tFormat, picks, myEnabled);
  };
  const setMyEnabledAndReseed = (on: boolean) => {
    setMyEnabled(on);
    reseedIfFresh(tFormat, myPicks, on);
  };
  // changeSpeed is defined further below; keep a stable ref so tournament helpers can use it.
  const changeSpeedRef = useRef<(n: number) => void>(() => undefined);

  const pause = () => {
    if (inTournament) {
      if (matchPhase === 'playing') run(g => { if (!g.winner) g.paused = !g.paused; });
      else {
        const match = matchPhase === 'draw'
          ? bracket.matches.find(m => m.id === playingMatchId) ?? null
          : nextMatch(bracketRef.current);
        if (match) startTournamentMatch(match);
      }
      return;
    }
    run(g => {
      if (setup && (mode !== 'battle' || !empty)) g.start();
      else if (!setup && !g.winner) g.paused = !g.paused;
    });
  };
  const reset = (again = false) => {
    setPop(null);
    setClip('idle');
    setNotice('');
    run(g => g.reset(again));
  };
  const switchMode = (next: Mode, duelists = duel) => {
    stopTournamentTimers();
    autoWatchRef.current = false;
    setAutoWatch(false);
    setInTournament(false);
    playingRef.current = null;
    setPlayingMatch(null);
    setPlayingMatchId(null);
    setMatchPhase('setup');
    setPop(null);
    setDialog(null);
    setClip('idle');
    setNotice('');
    setTray('roster');
    setTrayTeam('blue');
    setMapping(false);
    run(g => {
      if (next === 'showcase') g.showcaseUnit(hero, team);
      if (next === 'duel') g.duel(duelists.blue, duelists.red);
      if (next === 'battle') g.battle(formations.blue, formations.red);
    });
  };
  const choose = (t: UnitType, color = team) => {
    setHero(t);
    setTeam(color);
    setMapping(false);
    setClip('idle');
    setNotice('');
    run(g => g.showcaseUnit(t, color));
  };
  const startDuelWithHero = () => {
    const fighters = { ...duel, [team]: hero };
    setDuel(fighters);
    switchMode('duel', fighters);
  };
  const pickDuel = (next: typeof duel) => {
    setDuel(next);
    run(g => g.duel(next.blue, next.red));
  };
  const deploy = (next: typeof formations, presetId = -1) => {
    setPreset(presetId);
    setFormations(next);
    run(g => g.battle(next.blue, next.red));
    setPop(null);
  };
  const bindMoveKey = (key: 'w' | 'a' | 's' | 'd') => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); gameRef.current?.setVirtualKey(key, true); setStats(gameRef.current?.stats() ?? null); },
    onPointerUp: () => { gameRef.current?.setVirtualKey(key, false); setStats(gameRef.current?.stats() ?? null); },
    onPointerLeave: () => { gameRef.current?.setVirtualKey(key, false); setStats(gameRef.current?.stats() ?? null); },
    onPointerCancel: () => { gameRef.current?.setVirtualKey(key, false); setStats(gameRef.current?.stats() ?? null); },
  });
  const changeTool = (id: Tool) => {
    run(g => { g.tool = id; });
    setTool(id);
    if (!mapping) inform(`${id === 'arrow' ? 'Shoot' : id[0].toUpperCase() + id.slice(1)}: click a body part`);
  };
  const changeWeapon = (selection: Gear | Projectile) => {
    run(g => {
      if (selection in WEAPONS) {
        g.melee = selection as Gear;
        setMelee(g.melee);
        inform(`Impact: ${WEAPONS[g.melee].name}`);
      } else {
        g.shot = selection as Projectile;
        setShot(g.shot);
        inform(`Impact: ${SHOTS[g.shot].name}`);
      }
    });
  };
  const changeSpeed = (n: number) => {
    setSpeed(n);
    run(g => { g.speed = n; });
  };
  changeSpeedRef.current = changeSpeed;
  const changeArena = (id: ArenaId) => {
    setPop(null);
    run(g => g.setArena(id));
    const found = ARENAS.find(a => a.id === id);
    if (found) inform(`Arena: ${found.name}`);
  };
  const toggleControl = () => {
    setPop(null);
    run(g => {
      if (g.controlled) g.releaseControl();
      else g.controlUnit();
    });
  };
  const camera = (v: View) => { setPop(null); run(g => g.setView(v)); };
  const openDialog = (id: Dialog) => { setPop(null); setDialog(id); };
  useEffect(() => { gameRef.current?.suspend(!!dialog); }, [dialog]);

  // Tournament: when the engine declares a winner for the match being played, record it and advance the bracket.
  useEffect(() => {
    if (!inTournament || matchPhase !== 'playing' || !winner || !playingRef.current) return;
    const match = playingRef.current;
    if (winner === 'draw') {
      playingRef.current = null;
      setMatchPhase('draw');
      return;
    }
    finishTournamentMatch(match, winner === 'blue' ? match.a! : match.b!);
  });

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (!dialog && e.code === 'KeyH') { focusMode(); return; }
      // Let Game.ts own other keyboard controls while actively controlling a soldier
      if (gameRef.current?.controlled) return;
      if (inTournament) {
        if (e.code === 'Space' && !dialog) { e.preventDefault(); pause(); return; }
        if (e.key === 'Escape' && !dialog && !pop) {
          if (matchPhase === 'playing' || matchPhase === 'draw') leaveMatch();
          else exitTournament();
          return;
        }
        if (!dialog) return;
      }
      if (e.key === 'Escape') {
        if (dialog) openDialog(null);
        else if (pop) setPop(null);
        else if (hidden) focusMode();
        else if (mapping) setMapping(false);
        else if (running) pause();
      } else if (!dialog) {
        if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))) { e.preventDefault(); pause(); }
        if (e.code === 'KeyR') reset();
        if (e.code === 'KeyC') camera('overview');
        if (e.code === 'KeyM') mute();
        if (e.code === 'KeyP') toggleControl();
      }
    };
    const outside = (e: PointerEvent) => {
      if (!(e.target as Element)?.closest?.('.popover-anchor')) setPop(null);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', outside);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('pointerdown', outside);
    };
  });

  const speedControls = <div className="speed-buttons" role="group" aria-label="Playback speed">
    {times.map(n => <button className={speed === n ? 'gold' : ''} key={n} onClick={() => changeSpeed(n)} aria-pressed={speed === n} title={`${n} times speed`}>{n}x</button>)}
  </div>;
  const cameraButtons = <>
    {views.map(v => <button key={v.id} className="menu-item" onClick={() => camera(v.id)}>{v.icon}{v.label}{stats?.view === v.id && <Check />}</button>)}
    <button className="menu-item" onClick={() => { setPop(null); run(g => g.resetCamera()); }}><RotateCcw />Reset camera</button>
  </>;
  const tNext = nextMatch(bracket);
  const tDrawMatch = matchPhase === 'draw' ? bracket.matches.find(m => m.id === playingMatchId) ?? null : null;
  const tUserMatch = tDrawMatch && (tDrawMatch.a?.isUser || tDrawMatch.b?.isUser) ? tDrawMatch : userNextMatch(bracket);
  const tPrimaryMatch = tDrawMatch ?? tUserMatch ?? tNext;
  const tFightsTotal = totalFights(bracket);
  const tFightsDone = playedCount(bracket);
  const tUserInPrimary = !!(tPrimaryMatch && (tPrimaryMatch.a?.isUser || tPrimaryMatch.b?.isUser));
  const tLastNextLabel = lastResult?.match.nextMatchId
    ? bracket.matches.find(m => m.id === lastResult.match.nextMatchId)?.roundLabel ?? null
    : null;
  const arenaPopover = <div className="panel popover arena-menu">
    <h3 className="panel-heading">Battlegrounds & Forts</h3>
    {ARENAS.map(a => <button key={a.id} className="menu-item arena-item" onClick={() => changeArena(a.id)}>
      <div className="arena-copy">
        <strong>{a.name}</strong>
        <small>{a.subtitle}</small>
      </div>
      {arenaId === a.id && <Check />}
    </button>)}
  </div>;

  return <main className={`game ${mode} ${hidden ? 'no-hud' : ''} ${running ? 'running' : ''} ${setup ? 'setup' : ''} ${painting ? 'painting' : ''} ${controlled ? 'controlling' : ''} ${stats ? 'ready' : ''}`} data-tray={tray} data-team={trayTeam}>
    <div ref={container} className="stage absolute inset-0" />
    <div className="vignette pointer-events-none absolute inset-0" />
    {glError && <div className="error-screen"><Brand /><h2>3D graphics unavailable</h2><p>Enable WebGL and hardware acceleration, then reload the game.</p><button className="raised gold" onClick={() => location.reload()}>Try again</button></div>}
    {!glError && !hidden && <div className="hud pointer-events-none absolute inset-0">
      <header className="game-header">
        <Brand />
        <nav className="modes shell" aria-label="Game modes">
          {tabs.map(tab => <button key={tab.id} className={(inTournament ? 'tournament' : mode) === tab.id ? 'gold' : ''} aria-pressed={(inTournament ? 'tournament' : mode) === tab.id}
            onClick={() => {
              if (tab.id === 'tournament') { if (!inTournament) enterTournament(); }
              else if (inTournament || mode !== tab.id) switchMode(tab.id);
            }}>{tab.icon}{tab.label}</button>)}
        </nav>
        <div className="utility flex items-center">
          <IconButton click={focusMode} label="Hide UI (H)"><EyeOff /></IconButton>
          <IconButton click={mute} label={sound ? 'Mute sound' : 'Enable sound'}>{sound ? <Volume2 /> : <VolumeX />}</IconButton>
          <IconButton label="Settings" click={() => openDialog('settings')}><Settings /></IconButton>
          <IconButton label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} click={full}>{fullscreen ? <Minimize /> : <Maximize />}</IconButton>
        </div>
      </header>

      {mode === 'showcase' && !controlled && !inTournament && <div className="side-panels" key="showcase">
        <Roster mode={mode} team={team} selected={hero} onSelect={t => choose(t)} onTeam={t => choose(hero, t)} />
        <UnitPanel stats={stats?.hero ?? null} unit={hero} clip={clip} tool={tool} mapping={mapping} setMap={setMapping} melee={melee} shot={shot} changeWeapon={changeWeapon}
          play={id => { setClip(id); run(g => g.playClip(id)); }} hit={z => run(g => g.target(z))}
          selectTool={changeTool} volley={() => run(g => g.arrowVolley())} inspect={() => openDialog('details')} reset={() => reset()} control={toggleControl} />
        <div className="phone-tabs">
          <button onClick={() => setTray('roster')} className={tray === 'roster' ? 'gold' : ''}><UsersRound />Warriors</button>
          <button onClick={() => { setTray('moves'); setMapping(false); }} className={tray === 'moves' ? 'gold' : ''}><PersonStanding />Actions</button>
          <button onClick={() => setTray('impact')} className={tray === 'impact' ? 'gold' : ''}><Crosshair />Impact</button>
          <button className="phone-reset" aria-label="Control warrior" onClick={toggleControl}><Gamepad2 /></button>
        </div>
      </div>}

      {setup && !inTournament && <div key={mode} className="side-panels">
        {mode === 'duel' && <span aria-hidden="true" className="versus">VS</span>}
        {blueRed.map(t => mode === 'duel' ? <Roster key={t} mode={mode} team={t} selected={duel[t]} onSelect={type => pickDuel({ ...duel, [t]: type })}
          shuffle={() => pickDuel({ ...duel, [t]: randomPick(duel[t]) })} /> :
          <Roster
            key={t}
            mode={mode}
            team={t}
            selected={activeBrush.type}
            army={liveComp[t]}
            brush={activeBrush}
            onSelect={type => { setPreset(-1); run(g => g.setBrush(t, type)); }}
            onAdd={type => { setPreset(-1); run(g => g.quickAddUnit(t, type)); }}
            onRemove={type => { setPreset(-1); run(g => g.removeOneUnit(t, type)); }}
            onClear={() => { setPreset(-1); run(g => g.clearTeam(t)); }}
          />)}
        <div className="phone-tabs team-tabs">
          {blueRed.map(t => <button key={t} className={trayTeam === t ? 'gold' : ''} onClick={() => setTrayTeam(t)}><Flag team={t} />{t}{mode === 'battle' ? ` (${compTotal(liveComp[t])})` : `: ${UNIT_SPECS[duel[t]].name}`}</button>)}
        </div>
      </div>}

      {setup && !inTournament && <div className="launch-area">
        {mode === 'battle' && <div className="stage-hint battle-brush-hint">
          {empty ? <span>Select a warrior, then click &amp; drag on the battlefield to place both armies</span> : placementTool === 'place' ? <>
            <span className={`brush-pill ${activeBrush.team}`}><Paintbrush size={13} />{activeBrush.team === 'blue' ? 'Blue' : 'Red'} {UNIT_SPECS[activeBrush.type].name}</span>
            <span>Click &amp; drag to arrange troops</span><b /><span>Right-click erase</span><b /><span>Right-drag rotate</span>
          </> : <>
            <span>Camera rotate mode — Drag to orbit</span><b /><span>Click Paint to place troops</span>
          </>}
        </div>}
        <div className="launch-buttons">
          <div className="popover-anchor">
            {pop === 'arena' && arenaPopover}
            <button className="shell preset-button" aria-expanded={pop === 'arena'} onClick={() => setPop(pop === 'arena' ? null : 'arena')} title="Switch battleground or fort">
              <Landmark size={18} /><span>{currentArena.name}</span><ChevronUp size={16} />
            </button>
          </div>
          {mode === 'battle' && (
            <button
              className={`shell preset-button paint-toggle ${placementTool === 'place' ? 'gold' : ''}`}
              onClick={() => run(g => g.setPlacementTool(placementTool === 'place' ? 'orbit' : 'place'))}
              title={placementTool === 'place' ? 'Painting troops (left-drag places). Click to switch to Orbit camera.' : 'Orbit camera mode. Click to paint troops on the battlefield.'}
            >
              {placementTool === 'place' ? <><Paintbrush size={18} /><span>Paint</span></> : <><Hand size={18} /><span>Rotate</span></>}
            </button>
          )}
          {mode === 'battle' ? <div className="popover-anchor">
            {pop === 'preset' && <div className="panel popover presets">
              <h3 className="panel-heading">Battle presets</h3>
              {PRESETS.map((item, i) => <button key={item.name} className="menu-item" onClick={() => deploy({ blue: item.blue, red: item.red }, i)}>
                {item.name}<span>{compTotal(item.blue)} vs {compTotal(item.red)}</span>{preset === i && <Check />}
              </button>)}
            </div>}
            <button className="shell preset-button" aria-expanded={pop === 'preset'} onClick={() => setPop(pop === 'preset' ? null : 'preset')}>
              <SlidersHorizontal size={18} /><span>{PRESETS[preset]?.name ?? 'Custom armies'}</span><ChevronUp size={16} />
            </button>
          </div> : <IconButton label="Random matchup" click={() => pickDuel({ blue: randomPick(duel.blue), red: randomPick(duel.red) })}><Shuffle /></IconButton>}
          <button className="launch gold" disabled={mode === 'battle' && empty} onClick={() => { setPop(null); run(g => g.start()); }}><Swords />Start {mode === 'duel' ? 'duel' : 'battle'}</button>
          <button className="shell preset-button play-launch" disabled={mode === 'battle' && empty} onClick={toggleControl} title="Start and directly control a warrior">
            <Gamepad2 size={20} /><span>Play</span>
          </button>
        </div>
      </div>}

      {running && stats && !inTournament && <CombatHud stats={stats} duel={duel} />}

      {stats && stats.popups.length > 0 && (
        <div className="combat-popups" aria-hidden="true">
          {stats.popups.map(p => (
            <span
              key={p.id}
              className={`dmg-pop kind-${p.kind}`}
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                opacity: p.progress > .65 ? Math.max(0, 1 - (p.progress - .65) / .35) : 1,
              }}
            >
              {p.text}
            </span>
          ))}
        </div>
      )}

      {controlled && !winner && <>
        <div
          className={`wuwa-crosshair ${controlled.feedback ? `fb-${controlled.feedback}` : ''} ${controlled.aimZone ? `aim-${controlled.aimZone}` : ''} ${controlled.zoomAim ? 'zoomed' : ''} ${controlled.lockedTargetName ? 'locked' : ''}`}
          aria-hidden="true"
        >
          <i className="ch-tick t-top" />
          <i className="ch-tick t-right" />
          <i className="ch-tick t-bottom" />
          <i className="ch-tick t-left" />
          <i className="ch-dot" />
          <i className="ch-ring" />
          {(controlled.feedback === 'hit' || controlled.feedback === 'headshot') && <i className="ch-hit" />}
          {controlled.aimZone === 'head' && <span className="ch-tag">HEAD</span>}
        </div>
        {controlled.feedback && controlled.feedback !== 'hit' && (
          <div key={controlled.feedback} className={`wuwa-callout fb-${controlled.feedback}`} aria-live="polite">
            {controlled.feedback === 'headshot' ? 'HEADSHOT!' : controlled.feedback === 'dodge' ? 'PERFECT DODGE!' : controlled.feedback === 'parry' ? 'PARRY!' : controlled.feedback === 'rampage' ? 'BEAST RAMPAGING!' : 'RESONANCE BURST!'}
          </div>
        )}
        {controlled.squad.length > 1 && (
          <div className="wuwa-squad" aria-label="Squad swap">
            {controlled.squad.map(member => (
              <button
                key={member.id}
                type="button"
                className={`squad-slot ${member.active ? 'active' : ''}`}
                onClick={() => run(g => g.selectSquadSlot(member.slot - 1))}
                title={`Switch to ${member.name} (${member.slot})`}
              >
                <span className="slot-key">{member.slot}</span>
                <div className="slot-pic"><Portrait type={member.type} team={controlled.team} /></div>
                <div className="slot-info">
                  <strong>{member.name}</strong>
                  <i className="slot-hp"><i style={{ width: `${Math.round(member.hpPct * 100)}%` }} /></i>
                </div>
              </button>
            ))}
          </div>
        )}
        <div className="control-area">
          <div className="stage-hint control-hints">
            <span>{controlled.pointerLocked ? 'Manual Aim Active' : 'Move Mouse to Aim · Click for 360°'}</span>
            <b /><span>F Zoom</span>
            <b /><span>WASD Move</span>
            <b /><span>LMB Attack</span>
            <b /><span>RMB / Shift Dodge</span>
            <b /><span>E Skill</span>
            <b /><span>R Burst</span>
            <b /><span>H Hide UI</span>
            <b /><span>Esc Exit</span>
          </div>
          <div className="panel control-hud">
            <div className="control-unit">
              <div className="fighter-pic"><Portrait type={controlled.type} team={controlled.team} /></div>
              <div className="control-meta">
                <div className="flex items-center gap-2">
                  <strong>{controlled.name}</strong>
                  <span className={`team-tag ${controlled.team}`}>{controlled.team}</span>
                </div>
                <small>{controlled.lockedTargetName ? `Locked: ${controlled.lockedTargetName}` : WEAPONS[controlled.gear].name}</small>
              </div>
            </div>
            <div className="control-meters">
              <Meter value={controlled.hp} max={controlled.maxHp} label={controlled.hasRiderMount ? 'Rider' : undefined} />
              {controlled.hasRiderMount && !controlled.mountDead && controlled.mountMaxHp > 0 && (
                <Meter value={controlled.mountHp} max={controlled.mountMaxHp} kind="mount" label={controlled.mountLabel} />
              )}
              <Meter value={controlled.dead ? 0 : controlled.stamina} max={100} kind="energy" />
            </div>
            <div className="wasd-pad" aria-label="Movement keys">
              <button type="button" className={`wasd-key up ${controlled.moveKeys.w ? 'gold' : ''}`} {...bindMoveKey('w')} title="Move Forward (W / Up)">W</button>
              <button type="button" className={`wasd-key left ${controlled.moveKeys.a ? 'gold' : ''}`} {...bindMoveKey('a')} title="Move Left (A / Left)">A</button>
              <button type="button" className={`wasd-key down ${controlled.moveKeys.s ? 'gold' : ''}`} {...bindMoveKey('s')} title="Move Back (S / Down)">S</button>
              <button type="button" className={`wasd-key right ${controlled.moveKeys.d ? 'gold' : ''}`} {...bindMoveKey('d')} title="Move Right (D / Right)">D</button>
            </div>
            <div className="wuwa-skills">
              <button
                type="button"
                className="raised wuwa-btn gold"
                onClick={() => run(g => g.triggerControlAction('attack', true))}
                title="3-Hit Combo Attack / Auto-Fire (Left-Click or Hold)"
              >
                <kbd>LMB</kbd>
                <Swords size={17} />
                <span className="combo-pips">
                  {[0, 1, 2].map(i => <i key={i} className={controlled.comboStep > i ? 'lit' : ''} />)}
                </span>
              </button>
              <button
                type="button"
                className={`raised wuwa-btn ${controlled.perfectCounter ? 'gold' : ''}`}
                disabled={controlled.dodgeCooldown > .05}
                onClick={() => run(g => g.triggerControlAction('dodge', true))}
                title="Dodge Dash + i-Frames / Hold to Sprint (Right-Click or Shift)"
              >
                <kbd>RMB</kbd>
                <Wind size={17} />
                <span>{controlled.perfectCounter ? 'Counter' : 'Dodge'}</span>
              </button>
              <button
                type="button"
                className={`raised wuwa-btn skill-btn ${controlled.skillCooldown <= 0 ? 'ready' : ''}`}
                disabled={controlled.skillCooldown > 0}
                onClick={() => run(g => g.triggerControlAction('skill', true))}
                title="Resonance Skill: Power Cleave / Triple Barrage (E)"
              >
                <kbd>E</kbd>
                <Zap size={17} />
                <span>{controlled.skillCooldown > 0 ? `${controlled.skillCooldown.toFixed(1)}s` : 'Skill'}</span>
              </button>
              <button
                type="button"
                className={`raised wuwa-btn ult-btn ${controlled.ultCharge >= 100 ? 'gold ready' : ''}`}
                disabled={controlled.ultCharge < 100}
                onClick={() => run(g => g.triggerControlAction('ult', true))}
                title="Resonance Burst: 360° Shockwave Nova + Heal (R)"
              >
                <kbd>R</kbd>
                {controlled.ultCharge >= 100 ? <Sparkles size={17} /> : <Flame size={17} />}
                <span>{controlled.ultCharge >= 100 ? 'BURST' : `${Math.floor(controlled.ultCharge)}%`}</span>
              </button>
              <button
                type="button"
                className={`raised wuwa-btn ${controlled.lockedTargetName ? 'gold' : ''}`}
                onClick={() => run(g => g.triggerControlAction('lock', true))}
                title="Toggle Target Lock-On (Middle-Click or Q)"
              >
                <kbd>Q</kbd>
                <Focus size={17} />
                <span>Lock</span>
              </button>
              <button
                type="button"
                className="raised exit-control"
                onClick={toggleControl}
                title="Exit Play Mode (Esc)"
              >
                <X size={16} /><span>Exit</span>
              </button>
            </div>
          </div>
        </div>
      </>}

      {!setup && !controlled && !inTournament && <div className="bottom-area">
        {mode === 'showcase' && <div className="stage-hint hints">
          {stats?.hero?.lastHit && !stats.hero.dead && <span className="hit-phone">{stats.hero.lastHit.zone === 'shield' ? 'Shield' : isMountZone(stats.hero.lastHit.zone) ? MOUNT_ZONE_NAMES[stats.hero.lastHit.zone] : ZONE_NAMES[stats.hero.lastHit.zone]}: -{Math.ceil(stats.hero.lastHit.lost)} {stats.hero.lastHit.zone === 'shield' ? 'durability' : 'HP'}</span>}
          {notice ? <span key={notice} className="feedback">{notice}</span> : <>
            <span><Mouse />Drag to rotate</span><b /><span><MoveVertical />Scroll to zoom</span><b /><span><MousePointer2 />Click to {tool === 'arrow' ? 'shoot' : tool}</span>
          </>}
        </div>}
        <div className="transport shell">
          <button className="pause-button" title={stats?.paused ? 'Resume (Space)' : 'Pause (Space)'} aria-label={stats?.paused ? 'Resume' : 'Pause'} onClick={pause} disabled={!!winner}>
            {stats?.paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
          </button>
          {speedControls}
          <i className="divider" />
          <button className="control-btn gold" title="Control a soldier directly (P)" aria-label="Control soldier" onClick={toggleControl} disabled={!!winner}>
            <Gamepad2 /><span>Play</span>
          </button>
          <i className="divider" />
          {running && <>
            <button className="reset-fight" title="Back to setup" aria-label="Back to setup" onClick={() => reset()}><RotateCcw /></button>
            <div className="popover-anchor">
              {pop === 'tools' && <div className="panel popover tool-pop"><h3 className="panel-heading">Click a fighter to apply</h3><ImpactTools tool={tool} shot={shot} onTool={id => { changeTool(id); setPop(null); }} /></div>}
              <button title="Impact tools" aria-label="Impact tools" onClick={() => setPop(pop === 'tools' ? null : 'tools')}><Crosshair /></button>
            </div>
            <i className="divider" />
          </>}
          <div className="popover-anchor">
            {pop === 'arena' && arenaPopover}
            <button className="camera-button" onClick={() => setPop(pop === 'arena' ? null : 'arena')} aria-expanded={pop === 'arena'} aria-label="Battleground" title="Switch battleground or fort">
              <Landmark /><span>{currentArena.name}</span><ChevronDown size={15} />
            </button>
          </div>
          <div className="popover-anchor camera-wrap">
            {pop === 'camera' && <div className="panel popover camera-menu">{cameraButtons}</div>}
            <button className="camera-button" onClick={() => setPop(pop === 'camera' ? null : 'camera')} aria-expanded={pop === 'camera'} aria-label="Camera" title="Camera angles">
              <Camera /><span>Camera</span><ChevronDown size={15} />
            </button>
          </div>
          <i className="divider" />
          <button className="hide-ui" aria-label="Hide UI" title="Hide UI (H)" onClick={focusMode}><EyeOff /></button>
        </div>
      </div>}

      {stats?.paused && !winner && !inTournament && <div className="paused-label">
        <Pause fill="currentColor" /> Paused
        {running && <span>{time(stats.duration)} &middot; {stats.counter.hits} impacts{stats.counter.fired > 0 && <> &middot; {stats.counter.fired} shots</>}</span>}
      </div>}
      {winner && stats && !inTournament && <div className="result">
        <div className="winner-info">
          <Trophy fill="#ffc335" />
          <h2 className={winner}>{winner === 'draw' ? 'Draw' : `${winner === 'blue' ? 'Blue' : 'Red'} wins!`}</h2>
          <p>{time(stats.duration)} <i /> {stats.counter.hits} impacts
            {stats.counter.fired > 0 && <> <i /> {stats.counter.fired} shots <i /> {stats.counter.blocked} blocked</>}</p>
        </div>
        <div className="win-actions">
          <button className="shell" onClick={() => reset()}><SlidersHorizontal />Edit {mode === 'duel' ? 'duel' : 'armies'}</button>
          <button className="launch gold" onClick={() => reset(true)}><RotateCcw />Rematch</button>
          {mode !== 'showcase' && (
            <button className="shell play-again-btn" onClick={() => run(g => { g.reset(true); g.controlUnit(); })}>
              <Gamepad2 />Play again
            </button>
          )}
        </div>
      </div>}

      {inTournament && matchPhase === 'playing' && playingMatch?.a && playingMatch.b && stats && <>
        <div className="tourney-hud" aria-live="polite">
          <div className="tourney-side blue">
            {playingMatch.a.types.map((t, i) => <span className="fighter-pic" key={`${t}-${i}`}><Portrait type={t} team="blue" /></span>)}
            <div className="tourney-side-info">
              <strong>{playingMatch.a.label}</strong>
              <small>{stats.blue.alive}/{stats.blue.total} alive{playingMatch.a.isUser ? ' • YOU' : ''}</small>
            </div>
          </div>
          <div className="tourney-mid">
            {playingMatch.roundLabel} {playingMatch.roundShort === 'F' ? '' : playingMatch.indexInRound}
            <small>Fight {matchNumber(bracket, playingMatch.id)} of {tFightsTotal} • {tFormat === '1v1' ? '1 vs 1' : '2 vs 2'} • Fight to the death!</small>
          </div>
          <div className="tourney-side red">
            {playingMatch.b.types.map((t, i) => <span className="fighter-pic" key={`${t}-${i}`}><Portrait type={t} team="red" /></span>)}
            <div className="tourney-side-info">
              <strong>{playingMatch.b.label}</strong>
              <small>{stats.red.alive}/{stats.red.total} alive{playingMatch.b.isUser ? ' • YOU' : ''}</small>
            </div>
          </div>
        </div>
        {!controlled && <div className="tourney-bar shell">
          <button className="raised" onClick={pause} title={stats.paused ? 'Resume (Space)' : 'Pause (Space)'}>
            {stats.paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}<span>{stats.paused ? 'Resume' : 'Pause'}</span>
          </button>
          {speedControls}
          <span className="tourney-bar-progress" aria-label={`${tFightsDone} of ${tFightsTotal} fights decided`}>
            <span className="tourney-progress-track"><span className="tourney-progress-fill" style={{ display: 'block', width: `${Math.round((tFightsDone / Math.max(1, tFightsTotal)) * 100)}%` }} /></span>
            <span className="tourney-bar-label">{tFightsDone}/{tFightsTotal}</span>
          </span>
          <button className="raised" onClick={() => simulateCurrentTournamentMatch()} title="Skip this fight and decide it instantly">
            <Zap size={16} /><span>Simulate result</span>
          </button>
          <button className="raised" onClick={leaveMatch} title="Stop this fight and go back to the bracket (no result recorded)">
            <X size={16} /><span>Leave match</span>
          </button>
          {autoWatch && <span className="you-chip">AUTO-PLAY ON</span>}
        </div>}
      </>}

      {inTournament && matchPhase !== 'playing' && <div className="tourney-screen">
        <div className="panel tourney-panel">
          <div className="tourney-head">
            <div className="tourney-title"><Trophy fill="currentColor" />KNOCKOUT TOURNAMENT</div>
            <div className="tourney-format inset" role="group" aria-label="Tournament format">
              <button className={tFormat === '1v1' ? 'gold' : ''} aria-pressed={tFormat === '1v1'} onClick={() => changeTFormat('1v1')}>1 vs 1</button>
              <button className={tFormat === '2v2' ? 'gold' : ''} aria-pressed={tFormat === '2v2'} onClick={() => changeTFormat('2v2')}>2 vs 2 Teams</button>
            </div>
            <div className="tourney-size-toggle inset" role="group" aria-label="Tournament size — how many warriors">
              {sizeOptions(tFormat).map(n => (
                <button key={n} className={tSize === n ? 'gold' : ''} aria-pressed={tSize === n} onClick={() => changeTSize(n)}
                  title={n === allEntrantCount(tFormat) ? 'Every warrior in the game fights!' : `${n} ${tFormat === '1v1' ? 'warriors' : 'teams'}`}>
                  {n === allEntrantCount(tFormat) ? `ALL ${n}` : n}
                </button>
              ))}
            </div>
          </div>
          <p className="tourney-sub">
            {tSize === allEntrantCount(tFormat)
              ? `ALL ${bracket.entrantCount} ${tFormat === '1v1' ? 'warriors' : 'teams of 2'} — the whole roster! `
              : `${bracket.entrantCount} ${tFormat === '1v1' ? 'fighters' : 'teams of 2'} enter — `}
            every fight is to the death, the loser is out, the winner climbs: {bracket.rounds.map(r => r.short).join(' → ')} → Champion.
            Tap <b>Play your match</b> on any of your cards to fight it yourself, or press <b>Auto-play</b> and let them all play itself.
          </p>
          <div className="tourney-progressline">
            <span>{tFightsDone} / {tFightsTotal} fights decided</span>
            <div className="tourney-progress-track" role="progressbar" aria-valuenow={tFightsDone} aria-valuemax={tFightsTotal} aria-label="Tournament progress">
              <div className="tourney-progress-fill" style={{ width: `${Math.round((tFightsDone / Math.max(1, tFightsTotal)) * 100)}%` }} />
            </div>
            <span>{bracket.champion ? `Champion: ${bracket.champion.label}` : `${bracket.entrantCount} in • ${bracket.entrantCount - tFightsDone} still alive`}</span>
          </div>

          <EntrantPicker
            format={tFormat}
            picks={myPicks}
            enabled={myEnabled}
            onEnabled={setMyEnabledAndReseed}
            onToggle={toggleMyPick}
            onRandom={randomMyPicks}
          />

          {matchPhase === 'draw' && <div className="tourney-result-banner draw">
            <Swords size={20} /><span>Draw — both sides fell in {tDrawMatch ? `${tDrawMatch.roundLabel} ${tDrawMatch.roundShort === 'F' ? '' : tDrawMatch.indexInRound}` : 'that match'}! Fight it again to decide who advances.</span>
          </div>}
          {lastResult && matchPhase === 'done' && <div className="tourney-result-banner">
            <Trophy size={20} /><span>{lastResult.winner.label} beats {lastResult.loser.label} — {lastResult.winner.isUser ? 'you advance' : 'advances'}{tLastNextLabel ? ` to ${tLastNextLabel}!` : '!'}</span>
          </div>}

          <TournamentBracket state={bracket} onFight={(m, asUser) => startTournamentMatch(m, asUser)} />

          {matchPhase === 'champion' && bracket.champion ? <div className="tourney-actions">
            <div className="tourney-next">
              <div className="tourney-vs">
                <Trophy size={20} fill="currentColor" />
                <strong>{bracket.champion.label} {bracket.champion.isUser ? '— YOUR CHAMPION! You lifted the trophy!' : 'wins the tournament!'}</strong>
              </div>
              <small>{tFightsTotal} fights, 1 survivor. Run it back with a new bracket, or change your fighter above before the first fight.</small>
            </div>
            <button className="raised" onClick={() => newTournament()}><RotateCcw size={17} />New tournament</button>
            <button className="raised" onClick={simulateAllTournament}><Sparkles size={17} />Simulate again</button>
            <button className="raised" onClick={exitTournament}><X size={16} />Exit</button>
          </div> : <div className="tourney-actions">
            <div className="tourney-next">
              {tPrimaryMatch?.a && tPrimaryMatch.b ? <>
                <div className="tourney-vs">
                  <strong>{tPrimaryMatch.a.label}</strong><span className="vs">VS</span><strong>{tPrimaryMatch.b.label}</strong>
                  {tUserInPrimary && <span className="you-chip">YOUR MATCH</span>}
                </div>
                <small>
                  {matchPhase === 'draw' ? 'Replay the drawn match — ' : tUserMatch && tNext && tUserMatch.id !== tNext.id ? 'Your next match — tap Play and jump straight in! ' : ''}
                  {tPrimaryMatch.roundLabel} {tPrimaryMatch.roundShort === 'F' ? '' : tPrimaryMatch.indexInRound} • Fight {matchNumber(bracket, tPrimaryMatch.id)} of {tFightsTotal} •{' '}
                  {tFormat === '1v1' ? '1 vs 1' : '2 vs 2'} • Loser is out of the tournament!
                  {tNext && tUserMatch && tNext.id !== tUserMatch.id && tNext.a && tNext.b ? ` • Next in bracket order: ${tNext.a.label} vs ${tNext.b.label}` : ''}
                </small>
              </> : <div className="tourney-vs"><strong>{myEnabled ? 'Your fighter is out of the tournament — new bracket?' : 'Every fight decided!'}</strong></div>}
            </div>
            {tPrimaryMatch && <>
              <button className="launch gold" onClick={() => startTournamentMatch(tPrimaryMatch, tUserInPrimary)}
                title={tUserInPrimary ? 'Play this match yourself — WASD move, mouse aim, LMB attack, RMB dodge, E skill, R burst' : undefined}>
                {tUserInPrimary ? <><Gamepad2 />Play my match</> : <><Swords />{matchPhase === 'draw' ? 'Fight again' : `Fight ${tPrimaryMatch.roundShort}${tPrimaryMatch.roundShort === 'F' ? '' : tPrimaryMatch.indexInRound}`}</>}
              </button>
              {tUserInPrimary && (
                <button className="raised" onClick={() => startTournamentMatch(tPrimaryMatch, false)} title="Let the AI fight this one for you">
                  <Swords size={17} />Watch AI fight
                </button>
              )}
              {tNext && tPrimaryMatch.id !== tNext.id && (
                <button className="raised" onClick={() => startTournamentMatch(tNext)} title="Fight the next match in bracket order">
                  <Swords size={17} />Fight next match
                </button>
              )}
              <button className={`raised ${autoWatch ? 'gold' : ''}`} aria-pressed={autoWatch} onClick={toggleAutoWatch}
                title="Let them play itself: every match starts automatically one after another (at 2x speed)">
                <Play size={16} fill="currentColor" />{autoWatch ? 'Auto-play ON — stop' : 'Auto-play all matches'}
              </button>
              <button className="raised" onClick={() => simulateCurrentTournamentMatch(tPrimaryMatch)} title="Decide this match instantly without watching the fight">
                <Zap size={16} />Simulate match
              </button>
              <button className="raised" onClick={simulateRoundTournament} title="Instantly decide the rest of the current round">
                <Zap size={16} />Simulate round
              </button>
              <button className="raised" onClick={simulateAllTournament} title="Instantly decide every remaining match">
                <Sparkles size={16} />Simulate all
              </button>
            </>}
            <button className="raised" onClick={() => newTournament()} title="Same fighter, brand new random bracket">
              <RotateCcw size={16} />New bracket
            </button>
            <button className="raised" onClick={exitTournament}><X size={16} />Exit</button>
            <label className="tourney-arena-label">Arena
              <select
                className="tourney-arena-select"
                value={arenaId}
                aria-label="Tournament arena"
                onChange={e => changeArena(e.target.value as ArenaId)}
              >
                {ARENAS.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
          </div>}
        </div>
      </div>}
    </div>}
    {!glError && hidden && <IconButton label="Show UI" click={focusMode} extra="restore"><Eye /></IconButton>}

    {dialog && <Overlay title={dialog === 'settings' ? 'Settings' : dialog === 'details' ? 'Warrior details' : 'Controls'} close={() => openDialog(null)}>
      {dialog === 'details' ? <WarriorDetails type={hero} team={team} stats={stats?.hero ?? null} duel={startDuelWithHero} /> : dialog === 'settings' ? <>
        <h2>Settings</h2>
        <Switch label="Sound effects" checked={sound} toggle={mute} />
        <Switch label="Impact shake" checked={shake} toggle={() => { run(g => { g.screenShake = !shake; }); setShake(!shake); }} />
        <h3 className="panel-heading">Blood realism</h3>
        <div className="settings-row settings-five inset">
          {bloodLevels.map(({ label, value }) => <button key={label} aria-pressed={blood === value} className={blood === value ? 'gold' : ''}
            onClick={() => { run(g => { g.goreMul = value; }); setBlood(value); }}>{label}</button>)}
        </div>
        <h3 className="panel-heading">Playback speed</h3>
        {speedControls}
        <button className="raised wide-action" onClick={() => openDialog('help')}><CircleHelp />How to play</button>
      </> : <>
        <h2>How to play</h2>
        <div className="help-copy">
          <p><b>100% Manual Aim &amp; Action Controls</b> Click Play (or press P) in any mode! Move your mouse freely over the shoulder to aim straight at enemy heads, torsos, or legs (click the battlefield for 360° look, hold F for precision zoom ADS). Left-Click shoots or chains 3-hit combos with head-cleaving high strikes, Right-Click or Shift Dodge Dashes with Perfect Dodge slow-mo, Space jumps, E fires your Skill, R unleashes Resonance Burst, Q toggles optional Lock-On, 1/2/3 swaps squadmates, and Alt frees the cursor.</p>
          <p><b>Paint Armies on the Battlefield</b> In Battle mode, pick any warrior from Blue or Red, then click or hold-and-drag across the ground to arrange troops in custom formations. Right-click to erase, right-drag to rotate the camera, or toggle Rotate.</p>
          <p><b>50 Warriors, Dragons &amp; Siege</b> Command Dragons, Demons, Zombies, Valkyries, Kings, Generals, Farmers, Mongol Khans, Pirates, Pharaohs, Paladins, Grim Reapers, Giants, Cyborgs, Wizards, Elephants, and Siege Engines.</p>
          <p><b>Knockout Tournament</b> ALL 113 warriors (or 57 teams in 2v2) in one giant single-elimination bracket — Round of 113 → Round of 64 → … → Quarter-finals → Semi-finals → The Final. Pick your fighter, then tap <b>Play your match</b> on his card to control him yourself, <b>Auto-play</b> to watch every fight play itself, or jump straight to your match anytime. Smaller cups (8 / 32) are in the size buttons.</p>
          <p><b>Battlegrounds &amp; Forts</b> Switch between 6 arenas including Stone Fortress, Desert Citadel, Frozen Keep, Obsidian Fort, and Warfront Bunker anytime.</p>
        </div>
        <dl className="shortcuts">{[['P', 'Play warrior'], ['Mouse', 'Manual aim'], ['F', 'Zoom ADS'], ['LMB', 'Attack / Shoot'], ['RMB / Shift', 'Dodge & sprint'], ['Space', 'Jump'], ['E', 'Skill'], ['R', 'Burst'], ['Q', 'Lock-On'], ['Esc', 'Exit']].map(([key, label]) => <div key={key}><dt>{key}</dt><dd>{label}</dd></div>)}</dl>
        <button className="raised wide-action" onClick={() => openDialog('settings')}><Settings />Settings</button>
      </>}
    </Overlay>}
  </main>;
}

function MoveVertical() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m7 7 5-5 5 5M7 17l5 5 5-5M12 3v18" /></svg>;
}