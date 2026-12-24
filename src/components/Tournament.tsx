import { Shuffle, Trophy } from 'lucide-react';
import { Portrait } from './Artwork';
import {
  ROUND_LABEL, type Entrant, type TMatch, type TournamentFormat, type TournamentState,
} from '../game/tournament';
import { UNIT_SPECS, UNIT_TYPES, type Team, type UnitType } from '../game/units';

/* ------------------------------------------------------------------ */
/*  Bracket — football-style knockout tree: squares + arrows          */
/*  Fixed 1080x572 canvas (scrolls sideways on small screens) so the  */
/*  connector lines always join the cards exactly.                    */
/* ------------------------------------------------------------------ */

const W = 1080;
const H = 572;
const CARD_W = 212;
const COL_X = { QF: 6, SF: 308, F: 610, CHAMP: 912 } as const;
const CARD_H = 84;
/** Vertical centres of every card, top to bottom (header row takes the first 30px). */
const CENTER_Y: Record<TMatch['id'], number> = {
  qf1: 97, qf2: 232, qf3: 367, qf4: 502, sf1: 164, sf2: 434, final: 299,
};
const CHAMP_Y = 299;

const feederLabel = (matchId: TMatch['id'], side: 'a' | 'b'): string => {
  if (matchId === 'sf1') return side === 'a' ? 'Winner QF1' : 'Winner QF2';
  if (matchId === 'sf2') return side === 'a' ? 'Winner QF3' : 'Winner QF4';
  return side === 'a' ? 'Winner SF1' : 'Winner SF2';
};

function EntrantRow({ entrant, side, match }: { entrant: Entrant | null; side: 'a' | 'b'; match: TMatch }) {
  const team: Team = side === 'a' ? 'blue' : 'red';
  const decided = match.played && !!match.winner;
  const isWinner = decided && match.winner === entrant;
  const isLoser = decided && !isWinner;
  return (
    <div className={`entrant-row ${isWinner ? 'won' : ''} ${isLoser ? 'lost' : ''}`}>
      <span className="entrant-pics">
        {entrant
          ? entrant.types.map((t, i) => <span className="entrant-pic" key={`${t}-${i}`}><Portrait type={t} team={team} /></span>)
          : <span className="entrant-pics-empty">?</span>}
      </span>
      <span className="entrant-name">
        <strong>{entrant ? entrant.label : feederLabel(match.id, side)}</strong>
        {entrant && <small>Seed {entrant.seed}</small>}
      </span>
      {entrant?.isUser && <span className="you-chip">YOU</span>}
      {isWinner && <span className="win-chip">WIN</span>}
    </div>
  );
}

function MatchCard({ match, active }: { match: TMatch; active: boolean }) {
  const x = match.round === 'QF' ? COL_X.QF : match.round === 'SF' ? COL_X.SF : COL_X.F;
  return (
    <div
      className={`match-card ${active ? 'is-next' : ''} ${match.played ? 'is-done' : ''}`}
      style={{ left: x, top: CENTER_Y[match.id] - CARD_H / 2, width: CARD_W }}
      aria-label={`${ROUND_LABEL[match.round]} ${match.index}: ${match.a?.label ?? feederLabel(match.id, 'a')} versus ${match.b?.label ?? feederLabel(match.id, 'b')}`}
    >
      <div className="match-card-head">
        <span>{match.round}{match.index}</span>
        <span>{match.played ? 'Finished' : match.a && match.b ? 'Ready to fight' : 'Waiting…'}</span>
      </div>
      <EntrantRow entrant={match.a} side="a" match={match} />
      <EntrantRow entrant={match.b} side="b" match={match} />
    </div>
  );
}

interface BracketProps {
  state: TournamentState;
  /** Id of the next match to be played — it gets a pulsing gold ring. */
  nextId?: string | null;
}

export function Bracket({ state, nextId }: BracketProps) {
  const byId = (id: TMatch['id']) => state.matches.find(m => m.id === id)!;
  const line = (from: TMatch['id'], toY: number, midX: number, toX: number, active: boolean, key: string) => {
    const y1 = CENTER_Y[from];
    const x1 = (from.startsWith('qf') ? COL_X.QF : from.startsWith('sf') ? COL_X.SF : COL_X.F) + CARD_W;
    return (
      <path
        key={key}
        d={`M${x1} ${y1} H${midX} V${toY} H${toX}`}
        className={`bracket-line ${active ? 'active' : ''}`}
        markerEnd={active ? 'url(#arrow-gold)' : 'url(#arrow-dim)'}
      />
    );
  };
  const champ = state.champion;
  return (
    <div className="bracket-scroll">
      <div className="bracket-canvas" style={{ width: W, height: H }}>
        <div className="bracket-cols" aria-hidden="true">
          <span style={{ left: COL_X.QF }}>Quarter-finals</span>
          <span style={{ left: COL_X.SF }}>Semi-finals</span>
          <span style={{ left: COL_X.F }}>The Final</span>
          <span style={{ left: COL_X.CHAMP }}>Champion</span>
        </div>
        <svg className="bracket-lines" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <defs>
            <marker id="arrow-dim" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#8fa8c8" />
            </marker>
            <marker id="arrow-gold" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#ffc233" />
            </marker>
          </defs>
          {line('qf1', CENTER_Y.sf1, 263, COL_X.SF - 2, byId('qf1').played, 'qf1-sf1')}
          {line('qf2', CENTER_Y.sf1, 263, COL_X.SF - 2, byId('qf2').played, 'qf2-sf1')}
          {line('qf3', CENTER_Y.sf2, 263, COL_X.SF - 2, byId('qf3').played, 'qf3-sf2')}
          {line('qf4', CENTER_Y.sf2, 263, COL_X.SF - 2, byId('qf4').played, 'qf4-sf2')}
          {line('sf1', CENTER_Y.final, 565, COL_X.F - 2, byId('sf1').played, 'sf1-f')}
          {line('sf2', CENTER_Y.final, 565, COL_X.F - 2, byId('sf2').played, 'sf2-f')}
          {line('final', CHAMP_Y, 867, COL_X.CHAMP - 2, byId('final').played, 'f-champ')}
        </svg>

        {state.matches.map(m => <MatchCard key={m.id} match={m} active={m.id === nextId} />)}

        <div
          className={`champion-card ${champ ? 'crowned' : ''}`}
          style={{ left: COL_X.CHAMP, top: CHAMP_Y - 64, width: W - COL_X.CHAMP - 6 }}
          aria-label={champ ? `Champion: ${champ.label}` : 'Champion to be decided'}
        >
          <Trophy size={26} fill="currentColor" />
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
                ? picks[0] ? `You backed: ${UNIT_SPECS[picks[0]].name} — win your matches to lift the trophy. Or press Play on your match and fight it yourself!` : 'Tap a warrior below.'
                : `You backed: ${picks.map(p => UNIT_SPECS[p].name).join(' + ') || '—'} (${picks.length}/${perTeam} picked)`
              : 'No favourite — sit back and let all 7 fights play themselves.'}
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
