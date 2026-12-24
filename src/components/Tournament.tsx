import { useState } from 'react';
import { Check, Crown, Gamepad2, MoveRight, Play, Shuffle, Swords, Trophy, X } from 'lucide-react';
import { Portrait } from './Artwork';
import {
  currentRoundIndex, userChain,
  type Entrant, type TMatch, type TournamentFormat, type TournamentState,
} from '../game/tournament';
import { UNIT_SPECS, UNIT_TYPES, type Team, type UnitType } from '../game/units';

/* ------------------------------------------------------------------ */
/*  Shared bits                                                         */
/* ------------------------------------------------------------------ */

const matchById = (state: TournamentState, id?: string): TMatch | null =>
  id ? state.matches.find(m => m.id === id) ?? null : null;

const feederText = (state: TournamentState, fromId?: string): string => {
  const from = matchById(state, fromId);
  return from ? `Winner ${from.roundShort}${from.indexInRound}` : 'Winner of earlier match';
};

function EntrantRow({ entrant, side, match, placeholder, compact = false }: {
  entrant: Entrant | null;
  side: 'a' | 'b';
  match: TMatch;
  placeholder: string;
  compact?: boolean;
}) {
  const team: Team = side === 'a' ? 'blue' : 'red';
  const decided = match.played && !!match.winner;
  const isWinner = decided && match.winner === entrant;
  const isLoser = decided && !isWinner;
  return (
    <div className={`entrant-row ${isWinner ? 'won' : ''} ${isLoser ? 'lost' : ''} ${compact ? 'compact' : ''}`}>
      <span className="entrant-pics">
        {entrant
          ? entrant.types.map((t, i) => <span className="entrant-pic" key={`${t}-${i}`}><Portrait type={t} team={team} /></span>)
          : <span className="entrant-pics-empty">?</span>}
      </span>
      <span className="entrant-name">
        <strong>{entrant ? entrant.label : placeholder}</strong>
        {entrant && !compact && <small>Seed {entrant.seed}</small>}
      </span>
      {entrant?.isUser && <span className="you-chip">YOU</span>}
      {isWinner && <span className="win-chip">WIN</span>}
    </div>
  );
}

interface BracketProps {
  state: TournamentState;
  /** Start a match (watch the AI fight, or play it yourself when asUser is true). */
  onFight: (match: TMatch, asUser: boolean) => void;
}

/* ------------------------------------------------------------------ */
/*  My Road — the user's fighter's journey to the trophy               */
/* ------------------------------------------------------------------ */

export function MyRoad({ state }: { state: TournamentState }) {
  const mine = state.entrants.find(e => e.isUser);
  if (!mine) return null;
  const chain = userChain(state);
  const alive = !chain.some(m => m.played && m.winner !== mine);
  const won = state.champion === mine;
  return (
    <section className="my-road" aria-label="Your road to the trophy">
      <div className="my-road-head">
        <span className="entrant-pics">
          {mine.types.map((t, i) => <span className="entrant-pic" key={`${t}-${i}`}><Portrait type={t} team="blue" /></span>)}
        </span>
        <strong>Your road: {mine.label}</strong>
        <span className="my-road-status">{won ? 'CHAMPION!' : alive ? 'Still alive — every win takes you closer to the trophy' : 'Knocked out — start a new bracket to run it back'}</span>
      </div>
      <ol className="my-road-chain">
        {chain.map((m, i) => {
          const opponentFor = (side: 'a' | 'b') => side === 'a' ? m.b : m.a;
          const mySide: 'a' | 'b' = m.a?.isUser ? 'a' : 'b';
          const opp = opponentFor(mySide);
          const status = !m.played ? (m.a && m.b ? 'ready' : 'waiting') : matchWinnerIsUser(m, mine) ? 'won' : 'lost';
          return (
            <li key={m.id} className="my-road-step-wrap">
              {i > 0 && <MoveRight className="my-road-arrow" aria-hidden="true" />}
              <div className={`my-road-node ${status}`} title={`${m.roundLabel} ${m.indexInRound}`}>
                <small>{m.roundShort}{m.indexInRound} • {m.roundLabel}</small>
                <strong>{opp ? `vs ${opp.label}` : `vs ${feederText(state, mySide === 'a' ? m.bFromId : m.aFromId)}`}</strong>
                <span className="my-road-node-status">
                  {status === 'won' && <><Check size={13} /> Won</>}
                  {status === 'lost' && <><X size={13} /> Out</>}
                  {status === 'ready' && <><Play size={12} fill="currentColor" /> Ready — tap Play!</>}
                  {status === 'waiting' && 'Waiting…'}
                </span>
              </div>
            </li>
          );
        })}
        <li className="my-road-step-wrap">
          <MoveRight className="my-road-arrow" aria-hidden="true" />
          <div className={`my-road-node trophy-node ${won ? 'won' : ''}`}>
            <Trophy size={18} fill="currentColor" />
            <strong>Trophy</strong>
          </div>
        </li>
      </ol>
    </section>
  );
}

const matchWinnerIsUser = (m: TMatch, mine: Entrant): boolean => m.winner?.id === mine.id;

/* ------------------------------------------------------------------ */
/*  Road view — round by round, big clickable match cards              */
/* ------------------------------------------------------------------ */

function RoadMatchCard({ state, match, isCurrentRound, onFight }: {
  state: TournamentState;
  match: TMatch;
  isCurrentRound: boolean;
  onFight: BracketProps['onFight'];
}) {
  const ready = !match.played && !!match.a && !!match.b;
  const userIn = !!(match.a?.isUser || match.b?.isUser);
  const next = matchById(state, match.nextMatchId);
  const status = match.played
    ? 'Finished'
    : ready ? (userIn ? 'Your match — ready!' : 'Ready to fight')
    : 'Waiting for winners…';
  return (
    <article className={`road-card ${ready && userIn ? 'is-your-match' : ''} ${match.played ? 'is-done' : ''} ${isCurrentRound && ready ? 'is-ready' : ''}`}>
      <div className="match-card-head">
        <span>{match.roundShort}{match.indexInRound}</span>
        <span>{status}</span>
      </div>
      <EntrantRow entrant={match.a} side="a" match={match} placeholder={feederText(state, match.aFromId)} />
      <EntrantRow entrant={match.b} side="b" match={match} placeholder={feederText(state, match.bFromId)} />
      <div className="road-card-foot">
        {match.played && match.winner ? (
          <span className="road-result"><Trophy size={14} fill="currentColor" />{match.winner.label} advances{next ? ` → ${next.roundShort}` : ' → CHAMPION!'}</span>
        ) : ready ? <>
          {userIn
            ? <button type="button" className="raised gold road-fight-btn" onClick={() => onFight(match, true)}><Gamepad2 size={16} />Play your match</button>
            : <button type="button" className="raised road-fight-btn" onClick={() => onFight(match, false)}><Play size={15} fill="currentColor" />Fight</button>}
          {userIn && (
            <button type="button" className="raised road-fight-btn ghost" onClick={() => onFight(match, false)} title="Let the AI fight this one for you">
              <Swords size={15} />Watch AI
            </button>
          )}
        </> : (
          <span className="road-waiting">Winner advances <MoveRight size={14} /></span>
        )}
      </div>
    </article>
  );
}

function RoadView({ state, onFight }: BracketProps) {
  const currentRound = currentRoundIndex(state);
  const [pickedRound, setPickedRound] = useState<number | null>(null);
  const selectedRound = pickedRound !== null && pickedRound < state.rounds.length ? pickedRound : currentRound;
  const round = state.rounds[selectedRound];
  const roundMatches = state.matches.filter(m => m.roundIndex === selectedRound);
  const roundPlayed = roundMatches.filter(m => m.played).length;
  const hasByes = selectedRound === 0 && state.bracketSize > state.entrantCount;
  const byeCount = state.bracketSize - state.entrantCount;

  return (
    <div className="road-view">
      <div className="round-pills" role="tablist" aria-label="Tournament rounds">
        {state.rounds.map(r => {
          const total = state.rounds[r.index].fightCount;
          const done = state.matches.filter(m => m.roundIndex === r.index && m.played).length;
          const complete = done === total;
          return (
            <button
              key={r.index}
              type="button"
              role="tab"
              aria-selected={selectedRound === r.index}
              className={`round-pill ${selectedRound === r.index ? 'active' : ''} ${complete ? 'complete' : ''} ${r.index === currentRound && !complete ? 'current' : ''}`}
              onClick={() => setPickedRound(r.index)}
            >
              <span>{r.label}</span>
              <small>{complete ? <><Check size={12} /> Done</> : `${done}/${total} fights`}</small>
            </button>
          );
        })}
      </div>
      <p className="road-round-note">
        <strong>{round.label}</strong> — {roundPlayed} of {round.fightCount} fights decided
        {hasByes && ` • Top ${byeCount} seeds skip this round (bye), everyone else fights now`}
        {pickedRound !== null && pickedRound !== currentRound && (
          <> • <button type="button" className="bare inline-link" onClick={() => setPickedRound(null)}>Jump to current round</button></>
        )}
      </p>
      <div className="road-grid">
        {roundMatches.map(m => (
          <RoadMatchCard key={m.id} state={state} match={m} isCurrentRound={m.roundIndex === currentRound} onFight={onFight} />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Full tree — the full football bracket (squares + arrows),          */
/*  generated for any size, scrollable. Click a ready card to play it. */
/* ------------------------------------------------------------------ */

function TreeView({ state, onFight }: BracketProps) {
  const rounds = state.rounds;
  const maxFights = Math.max(...rounds.map(r => r.fightCount), 1);
  const rowH = maxFights > 16 ? 84 : maxFights > 4 ? 98 : 116;
  const cardW = 208;
  const colGap = 66;
  const headerH = 38;
  const bodyH = maxFights * rowH;
  const champW = 168;
  const colCount = rounds.length + 1;
  const W = 12 + colCount * cardW + (colCount - 1) * colGap;
  const H = headerH + bodyH + 10;

  const posOf = (m: TMatch) => {
    const count = rounds[m.roundIndex].fightCount;
    return {
      x: 6 + m.roundIndex * (cardW + colGap),
      y: headerH + ((m.indexInRound - 0.5) / count) * bodyH - (rowH - 10) / 2,
      cy: headerH + ((m.indexInRound - 0.5) / count) * bodyH,
    };
  };
  const champX = 6 + rounds.length * (cardW + colGap);
  const champCy = headerH + bodyH / 2;

  const champ = state.champion;
  return (
    <div className="tree-scroll">
      <div className="tree-canvas" style={{ width: W, height: H }}>
        <div className="bracket-cols" aria-hidden="true">
          {rounds.map(r => (
            <span key={r.index} style={{ left: 6 + r.index * (cardW + colGap) }}>{r.label}</span>
          ))}
          <span style={{ left: champX }}>Champion</span>
        </div>
        <svg className="bracket-lines" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <defs>
            <marker id="t-arrow-dim" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#8fa8c8" />
            </marker>
            <marker id="t-arrow-gold" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#ffc233" />
            </marker>
          </defs>
          {state.matches.map(m => {
            const from = posOf(m);
            const to = m.nextMatchId
              ? posOf(state.matches.find(x => x.id === m.nextMatchId)!)
              : { x: champX, cy: champCy };
            const midX = from.x + cardW + Math.round(colGap / 2);
            return (
              <path
                key={m.id}
                d={`M${from.x + cardW} ${from.cy} H${midX} V${to.cy} H${to.x - 2}`}
                className={`bracket-line ${m.played ? 'active' : ''}`}
                markerEnd={m.played ? 'url(#t-arrow-gold)' : 'url(#t-arrow-dim)'}
              />
            );
          })}
        </svg>

        {state.matches.map(m => {
          const p = posOf(m);
          const ready = !m.played && !!m.a && !!m.b;
          const userIn = !!(m.a?.isUser || m.b?.isUser);
          const cardH = rowH - 10;
          return (
            <div
              key={m.id}
              className={`match-card tree-card ${m.played ? 'is-done' : ''} ${ready ? 'is-ready' : ''} ${ready && userIn ? 'is-your-match' : ''} ${ready ? 'clickable' : ''}`}
              style={{ left: p.x, top: p.y, width: cardW, height: cardH }}
              onClick={ready ? () => onFight(m, userIn) : undefined}
              title={ready ? (userIn ? 'Click to PLAY your match!' : 'Click to watch this fight') : `${m.roundLabel} ${m.indexInRound}`}
              aria-label={`${m.roundLabel} match ${m.indexInRound}${ready ? ' — click to play' : ''}`}
              role={ready ? 'button' : undefined}
              tabIndex={ready ? 0 : undefined}
              onKeyDown={ready ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onFight(m, userIn); } } : undefined}
            >
              <div className="match-card-head">
                <span>{m.roundShort}{m.indexInRound}{userIn && ready ? ' • YOUR MATCH' : ''}</span>
                <span>{m.played ? 'Done' : ready ? (userIn ? '▶ Play!' : 'Ready') : 'Waiting…'}</span>
              </div>
              <EntrantRow entrant={m.a} side="a" match={m} placeholder={feederText(state, m.aFromId)} compact />
              <EntrantRow entrant={m.b} side="b" match={m} placeholder={feederText(state, m.bFromId)} compact />
            </div>
          );
        })}

        <div
          className={`champion-card tree-champion ${champ ? 'crowned' : ''}`}
          style={{ left: champX, top: champCy - 64, width: champW }}
          aria-label={champ ? `Champion: ${champ.label}` : 'Champion to be decided'}
        >
          <Trophy size={24} fill="currentColor" />
          <span className="champion-title">{champ ? 'CHAMPION' : 'Trophy awaits…'}</span>
          {champ ? <>
            <span className="champion-pics">
              {champ.types.map((t, i) => <span className="champion-pic" key={`${t}-${i}`}><Portrait type={t} team="blue" /></span>)}
            </span>
            <strong>{champ.label}</strong>
            {champ.isUser && <span className="you-chip big">YOU DID IT!</span>}
          </> : <span className="champion-pics-empty">?</span>}
        </div>
      </div>
      <p className="tree-hint">Full bracket — scroll to explore. Click any gold-ready match card to fight it{state.entrants.some(e => e.isUser) ? ', and your match cards play as your warrior!' : '.'}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Bracket switcher (Road / Full Tree)                                 */
/* ------------------------------------------------------------------ */

export function TournamentBracket({ state, onFight }: BracketProps) {
  const [view, setView] = useState<'road' | 'tree'>('road');
  return (
    <div className="bracket-wrap">
      <div className="bracket-view-head">
        <MyRoad state={state} />
        <div className="bracket-view-toggle inset" role="group" aria-label="Bracket view">
          <button type="button" className={view === 'road' ? 'gold' : ''} aria-pressed={view === 'road'} onClick={() => setView('road')}>
            <Swords size={15} /> Road to the Final
          </button>
          <button type="button" className={view === 'tree' ? 'gold' : ''} aria-pressed={view === 'tree'} onClick={() => setView('tree')}>
            <Crown size={15} /> Full Bracket Tree
          </button>
        </div>
      </div>
      {view === 'road' ? <RoadView state={state} onFight={onFight} /> : <TreeView state={state} onFight={onFight} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  "Pick your fighter" strip                                           */
/* ------------------------------------------------------------------ */

interface EntrantPickerProps {
  format: TournamentFormat;
  picks: UnitType[];
  enabled: boolean;
  onEnabled: (on: boolean) => void;
  onToggle: (type: UnitType) => void;
  onRandom: () => void;
}

export function EntrantPicker({ format, picks, enabled, onEnabled, onToggle, onRandom }: EntrantPickerProps) {
  const perTeam = format === '1v1' ? 1 : 2;
  return (
    <section className="entrant-picker" aria-label="Pick your fighter">
      <div className="entrant-picker-head">
        <div>
          <strong>{format === '1v1' ? 'Pick your fighter' : 'Pick your 2 fighters'}</strong>
          <small>
            {enabled
              ? perTeam === 1
                ? picks[0] ? `You backed: ${UNIT_SPECS[picks[0]].name} — he fights the very first match. Tap "Play your match" on his card to control him yourself!` : 'Tap a warrior below.'
                : `You backed: ${picks.map(p => UNIT_SPECS[p].name).join(' + ') || '—'} (${picks.length}/${perTeam} picked)`
              : 'No favourite — sit back and let every fight play itself.'}
          </small>
        </div>
        <button
          type="button"
          className={`raised small-toggle ${enabled ? 'gold' : ''}`}
          aria-pressed={enabled}
          onClick={() => onEnabled(!enabled)}
        >
          {enabled ? '★ My fighter ON' : 'Just watching'}
        </button>
        {enabled && (
          <button type="button" className="raised" onClick={onRandom} title="Random fighter">
            <Shuffle size={16} /> Random
          </button>
        )}
      </div>
      {enabled && (
        <div className="entrant-strip" role="group" aria-label="Warriors">
          {UNIT_TYPES.map(t => {
            const order = picks.indexOf(t);
            return (
              <button
                key={t}
                type="button"
                className={`entrant-option ${order >= 0 ? 'picked' : ''}`}
                aria-pressed={order >= 0}
                title={`${UNIT_SPECS[t].name} — ${UNIT_SPECS[t].role}`}
                aria-label={UNIT_SPECS[t].name}
                onClick={() => onToggle(t)}
              >
                <Portrait type={t} team="blue" />
                <span>{UNIT_SPECS[t].name}</span>
                {order >= 0 && <i className="pick-badge">{order + 1}</i>}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
