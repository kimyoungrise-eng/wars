import { UNIT_SPECS, UNIT_TYPES, type UnitType } from './units';

export type TournamentFormat = '1v1' | '2v2';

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
  id: string;
  roundIndex: number;
  roundLabel: string;
  /** Short code: R96, R64, R32, R16, QF, SF, F */
  roundShort: string;
  indexInRound: number;
  a: Entrant | null;
  b: Entrant | null;
  /** Match this slot comes from ("Winner of …"), when the entrant is not known yet. */
  aFromId?: string;
  bFromId?: string;
  /** Where the winner goes next. Undefined for the final. */
  nextMatchId?: string;
  nextSide?: 'a' | 'b';
  winner: Entrant | null;
  played: boolean;
}

export interface RoundInfo {
  index: number;
  label: string;
  short: string;
  entrantsIn: number;
  fightCount: number;
}

export interface TournamentState {
  format: TournamentFormat;
  entrants: Entrant[];
  matches: TMatch[];
  rounds: RoundInfo[];
  champion: Entrant | null;
  entrantCount: number;
  bracketSize: number;
}

/** Every warrior in the game, in this format: 113 warriors for 1v1, 57 teams for 2v2 (last team fights solo). */
export const allEntrantCount = (format: TournamentFormat): number =>
  format === '1v1' ? UNIT_TYPES.length : Math.ceil(UNIT_TYPES.length / 2);

export const sizeOptions = (format: TournamentFormat): number[] =>
  format === '1v1' ? [8, 32, allEntrantCount(format)] : [8, 16, allEntrantCount(format)];

export const totalFights = (state: TournamentState): number => state.matches.length;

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

const roundNames = (entrantsIn: number): { label: string; short: string } => {
  if (entrantsIn === 2) return { label: 'The Final', short: 'F' };
  if (entrantsIn === 4) return { label: 'Semi-finals', short: 'SF' };
  if (entrantsIn === 8) return { label: 'Quarter-finals', short: 'QF' };
  return { label: `Round of ${entrantsIn}`, short: `R${entrantsIn}` };
};

type Source = { entrant: Entrant | null; fromId?: string };

/**
 * Build a single-elimination knockout for `entrantCount` entrants
 * (default: EVERY warrior — all fighters for 1v1, all warriors teamed up for 2v2).
 *
 * When the count is not a power of two (e.g. 113 in a 128 bracket), the top
 * `bracketSize - entrantCount` seeds receive a bye into the second round and
 * everyone else fights a first round — the standard tennis-style draw.
 *
 * `userTypes` (0, 1 or 2 warriors) become seed 1 and fight the very first
 * match of the tournament, so "my fighter" never has to wait.
 */
export function createTournament(
  format: TournamentFormat,
  userTypes: UnitType[] = [],
  entrantCount?: number,
): TournamentState {
  const perTeam = format === '1v1' ? 1 : 2;
  const maxEntrants = allEntrantCount(format);
  const N = Math.min(maxEntrants, Math.max(2, Math.floor(entrantCount ?? maxEntrants)));
  const bracketSize = 2 ** Math.ceil(Math.log2(N));
  const byes = bracketSize - N;
  const firstFighters = N - byes;

  const wanted = userTypes.slice(0, perTeam);
  const pool = shuffled(UNIT_TYPES.filter(t => !wanted.includes(t)));
  const entrants: Entrant[] = [];
  const makeEntrant = (types: UnitType[], isUser: boolean): Entrant => {
    const seed = entrants.length + 1;
    return { id: `seed-${seed}`, seed, types, label: entrantLabel(types), isUser };
  };
  if (wanted.length) {
    const team = [...wanted];
    while (team.length < perTeam) team.push(pool.pop()!);
    entrants.push(makeEntrant(team, true));
  }
  while (entrants.length < N) {
    entrants.push(makeEntrant(pool.splice(0, perTeam), false));
  }

  const matches: TMatch[] = [];
  const rounds: RoundInfo[] = [];
  const makeRound = (labelCount: number, sources: Source[]): TMatch[] => {
    const roundIndex = rounds.length;
    const { label, short } = roundNames(labelCount);
    const roundMatches: TMatch[] = [];
    for (let i = 0; i < sources.length; i += 2) {
      const aSrc = sources[i];
      const bSrc = sources[i + 1];
      const match: TMatch = {
        id: `r${roundIndex}m${i / 2 + 1}`,
        roundIndex,
        roundLabel: label,
        roundShort: short,
        indexInRound: i / 2 + 1,
        a: aSrc.entrant,
        b: bSrc.entrant,
        aFromId: aSrc.fromId,
        bFromId: bSrc.fromId,
        winner: null,
        played: false,
      };
      matches.push(match);
      roundMatches.push(match);
    }
    rounds.push({ index: roundIndex, label, short, entrantsIn: labelCount, fightCount: roundMatches.length });
    return roundMatches;
  };

  let roundMatches = makeRound(
    byes > 0 ? N : firstFighters,
    entrants.slice(0, firstFighters).map(e => ({ entrant: e })),
  );

  let sources: Source[];
  if (byes > 0) {
    // Second-round slots: first-round winners interleaved with the bye entrants.
    // (Winner counts and bye counts are usually different, e.g. 49 winners + 15 byes for 113.)
    const byeEntrants = entrants.slice(firstFighters);
    const winnerSources: Source[] = roundMatches.map(m => ({ entrant: null, fromId: m.id }));
    sources = [];
    const slots = Math.max(winnerSources.length, byeEntrants.length);
    for (let i = 0; i < slots; i++) {
      if (winnerSources[i]) sources.push(winnerSources[i]);
      if (byeEntrants[i]) sources.push({ entrant: byeEntrants[i] });
    }
  } else {
    sources = roundMatches.map(m => ({ entrant: null, fromId: m.id }));
  }

  while (sources.length > 1) {
    const currentSources = sources;
    roundMatches = makeRound(currentSources.length, currentSources);
    // Link each feeder match to the exact slot its winner occupies in this round.
    // (Slot positions come from the interleaved source list, which is NOT simply
    // feeder order when bye entrants are mixed in.)
    currentSources.forEach((src, pos) => {
      if (!src.fromId) return;
      const feeder = matches.find(m => m.id === src.fromId)!;
      feeder.nextMatchId = roundMatches[Math.floor(pos / 2)].id;
      feeder.nextSide = pos % 2 === 0 ? 'a' : 'b';
    });
    sources = roundMatches.map(m => ({ entrant: null, fromId: m.id }));
  }

  return { format, entrants, matches, rounds, champion: null, entrantCount: N, bracketSize };
}

/** Return a new state with `matchId` decided for `side` ('a' | 'b') and the winner advanced. */
export function recordWinner(state: TournamentState, matchId: string, side: 'a' | 'b'): TournamentState {
  const matches = state.matches.map(m => ({ ...m }));
  const match = matches.find(m => m.id === matchId);
  if (!match || match.played || !match.a || !match.b) return state;
  const winner = side === 'a' ? match.a : match.b;
  match.winner = winner;
  match.played = true;

  let champion = state.champion;
  if (match.nextMatchId && match.nextSide) {
    const target = matches.find(m => m.id === match.nextMatchId)!;
    target[match.nextSide] = winner;
  } else {
    champion = winner;
  }
  return { ...state, matches, champion };
}

/** The next match that has both fighters and has not been played, in bracket order. */
export function nextMatch(state: TournamentState): TMatch | null {
  return state.matches.find(m => !m.played && m.a && m.b) ?? null;
}

/** All matches that are ready to fight right now (any round, any order). */
export const readyMatches = (state: TournamentState): TMatch[] =>
  state.matches.filter(m => !m.played && m.a && m.b);

/** The user's next ready match, if their fighter is still alive and has an opponent. */
export function userNextMatch(state: TournamentState): TMatch | null {
  if (!state.entrants.some(e => e.isUser)) return null;
  return state.matches.find(m => !m.played && m.a && m.b && (m.a.isUser || m.b.isUser)) ?? null;
}

/** The chain of matches the user's fighter will play in each round (its road to the trophy). */
export function userChain(state: TournamentState): TMatch[] {
  const first = state.matches.find(m => m.a?.isUser || m.b?.isUser);
  if (!first) return [];
  const chain = [first];
  let current = first;
  while (current.nextMatchId) {
    const next = state.matches.find(m => m.id === current.nextMatchId);
    if (!next) break;
    chain.push(next);
    current = next;
  }
  return chain;
}

/** 1-based fight number in bracket order (1 … totalFights). */
export const matchNumber = (state: TournamentState, matchId: string): number =>
  state.matches.findIndex(m => m.id === matchId) + 1;

export const playedCount = (state: TournamentState): number =>
  state.matches.filter(m => m.played).length;

/** First round (lowest index) that still has an unplayed match. */
export const currentRoundIndex = (state: TournamentState): number => {
  const m = state.matches.find(x => !x.played);
  return m ? m.roundIndex : state.rounds.length - 1;
};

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

/** Instantly decide every ready match in the earliest unfinished round — and only that round. */
export function simulateRound(state: TournamentState): TournamentState {
  const earliest = state.matches.find(m => !m.played);
  if (!earliest) return state;
  const targetRound = earliest.roundIndex;
  let current = state;
  for (;;) {
    const ready = current.matches.find(m => !m.played && m.roundIndex === targetRound && m.a && m.b);
    if (!ready || !ready.a || !ready.b) break;
    current = recordWinner(current, ready.id, simulateWinner(ready.a, ready.b) === ready.a ? 'a' : 'b');
  }
  return current;
}
