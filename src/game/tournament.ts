import { UNIT_SPECS, UNIT_TYPES, type UnitType } from './units';

export type TournamentFormat = '1v1' | '2v2';
export type RoundId = 'QF' | 'SF' | 'F';

export interface Entrant {
  /** Stable id within one tournament, e.g. "seed-3" */
  id: string;
  seed: number;
  /** 1 warrior for 1v1, 2 warriors for 2v2 */
  types: UnitType[];
  label: string;
  isUser: boolean;
}

export interface TMatch {
  id: 'qf1' | 'qf2' | 'qf3' | 'qf4' | 'sf1' | 'sf2' | 'final';
  round: RoundId;
  index: number;
  a: Entrant | null;
  b: Entrant | null;
  winner: Entrant | null;
  played: boolean;
}

export interface TournamentState {
  format: TournamentFormat;
  entrants: Entrant[];
  matches: TMatch[];
  champion: Entrant | null;
}

export const ROUND_LABEL: Record<RoundId, string> = {
  QF: 'Quarter-final',
  SF: 'Semi-final',
  F: 'FINAL',
};

const shuffled = <T,>(list: readonly T[]): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

export const entrantLabel = (types: UnitType[]): string =>
  types.map(t => UNIT_SPECS[t].name).join(' + ');

/** Rough fighting power, used only to weight instant simulations. */
export const entrantPower = (e: Entrant): number =>
  e.types.reduce((sum, t) => {
    const s = UNIT_SPECS[t];
    return sum + s.hp + (s.mountHp ?? 0) + (s.strength ?? 0) * 0.6;
  }, 0);

/** Pick a winner instantly, weighted by power (stronger units win more sims). */
export const simulateWinner = (a: Entrant, b: Entrant): Entrant => {
  const pa = Math.max(1, entrantPower(a));
  const pb = Math.max(1, entrantPower(b));
  return Math.random() * (pa + pb) < pa ? a : b;
};

const emptyMatch = (id: TMatch['id'], round: RoundId, index: number): TMatch => ({
  id, round, index, a: null, b: null, winner: null, played: false,
});

/**
 * Build an 8-entrant single-elimination knockout (QF x4, SF x2, Final x1 = 7 matches).
 * `userTypes` (0, 1 or 2 warriors) become seed 1 when provided, so "my fighter"
 * always plays the first quarter-final. Everyone else is a random distinct warrior/team.
 */
export function createTournament(format: TournamentFormat, userTypes: UnitType[] = []): TournamentState {
  const perTeam = format === '1v1' ? 1 : 2;
  const wanted = userTypes.slice(0, perTeam);
  const pool = shuffled(UNIT_TYPES.filter(t => !wanted.includes(t)));
  const entrants: Entrant[] = [];

  const makeEntrant = (types: UnitType[], isUser: boolean): Entrant => {
    const seed = entrants.length + 1;
    return { id: `seed-${seed}`, seed, types, label: entrantLabel(types), isUser };
  };

  if (wanted.length) {
    // Pad a half-picked 2v2 team with one random partner so a team is always complete.
    const team = [...wanted];
    while (team.length < perTeam) team.push(pool.pop()!);
    entrants.push(makeEntrant(team, true));
  }
  while (entrants.length < 8) {
    entrants.push(makeEntrant(pool.splice(0, perTeam), false));
  }

  const [s1, s2, s3, s4, s5, s6, s7, s8] = entrants;
  const qf = (id: TMatch['id'], index: number, a: Entrant, b: Entrant): TMatch =>
    ({ ...emptyMatch(id, 'QF', index), a, b });
  const matches: TMatch[] = [
    qf('qf1', 1, s1, s2),
    qf('qf2', 2, s3, s4),
    qf('qf3', 3, s5, s6),
    qf('qf4', 4, s7, s8),
    emptyMatch('sf1', 'SF', 1),
    emptyMatch('sf2', 'SF', 2),
    emptyMatch('final', 'F', 1),
  ];
  return { format, entrants, matches, champion: null };
}

const feedsInto: Record<TMatch['id'], { match: TMatch['id']; side: 'a' | 'b' } | null> = {
  qf1: { match: 'sf1', side: 'a' },
  qf2: { match: 'sf1', side: 'b' },
  qf3: { match: 'sf2', side: 'a' },
  qf4: { match: 'sf2', side: 'b' },
  sf1: { match: 'final', side: 'a' },
  sf2: { match: 'final', side: 'b' },
  final: null,
};

/** Return a new state with `matchId` decided for `side` ('a' | 'b') and the winner advanced. */
export function recordWinner(state: TournamentState, matchId: TMatch['id'], side: 'a' | 'b'): TournamentState {
  const matches = state.matches.map(m => ({ ...m }));
  const match = matches.find(m => m.id === matchId);
  if (!match || match.played || !match.a || !match.b) return state;
  const winner = side === 'a' ? match.a : match.b;
  match.winner = winner;
  match.played = true;

  const next = feedsInto[matchId];
  let champion = state.champion;
  if (next) {
    const target = matches.find(m => m.id === next.match)!;
    target[next.side] = winner;
  } else {
    champion = winner;
  }
  return { ...state, matches, champion };
}

/** The next match that has both fighters and has not been played, in bracket order. */
export function nextMatch(state: TournamentState): TMatch | null {
  return state.matches.find(m => !m.played && m.a && m.b) ?? null;
}

export const matchNumber = (state: TournamentState, matchId: TMatch['id']): number =>
  state.matches.findIndex(m => m.id === matchId) + 1;

export const playedCount = (state: TournamentState): number =>
  state.matches.filter(m => m.played).length;

/** Instantly decide every remaining match. Returns the finished tournament. */
export function simulateAll(state: TournamentState): TournamentState {
  let current = state;
  for (;;) {
    const m = nextMatch(current);
    if (!m || !m.a || !m.b) break;
    current = recordWinner(current, m.id, simulateWinner(m.a, m.b) === m.a ? 'a' : 'b');
  }
  return current;
}
