import { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, Crosshair, Gamepad2, Info, Minus, MoveRight, Paintbrush, Plus, RotateCcw, Shield, Shuffle, Trash2 } from 'lucide-react';
import type { Mode, Stats, Tool } from '../game/Game';
import type { Clip } from '../game/motion';
import {
  compTotal, isBeastMount, isMountZone, MAX_ARMY, MOUNT_ZONE_NAMES, SHOTS, UNIT_CATEGORIES, UNIT_SPECS, UNIT_TYPES, WEAPONS, ZONE_NAMES,
  type Composition, type Gear, type MountZone, type Projectile, type Team, type UnitCategory, type UnitSpec, type UnitType, type Zone,
} from '../game/units';
import { Flag, PoseArt, Portrait, ToolArt, VitalIcon } from './Artwork';

const clips: [Clip, string][] = [
  ['idle', 'Idle'], ['walk', 'Walk'], ['run', 'Run'], ['attack', 'Attack'],
  ['block', 'Guard'], ['hit', 'Hit'], ['cheer', 'Cheer'], ['die', 'Death'],
];
export const tools: [Tool, string][] = [['wound', 'Wound'], ['sever', 'Sever'], ['kick', 'Kick'], ['arrow', 'Arrow']];
const bodyOrder: Zone[] = ['head', 'torso', 'armR', 'armL', 'foreR', 'foreL', 'legR', 'legL', 'shinR', 'shinL', 'waist'];
const mountOrderFor = (mount?: UnitSpec['mount']): MountZone[] => {
  if (mount === 'dragon') return ['mountHead', 'mountBody', 'mountWingL', 'mountWingR', 'mountTail', 'mountLegFL', 'mountLegFR', 'mountLegBL', 'mountLegBR'];
  if (mount === 'elephant') return ['mountHead', 'mountTrunk', 'mountBody', 'mountLegFL', 'mountLegFR', 'mountLegBL', 'mountLegBR'];
  if (mount === 'horse') return ['mountHead', 'mountBody', 'mountLegFL', 'mountLegFR', 'mountLegBL', 'mountLegBR'];
  if (mount === 'bear' || mount === 'lion' || mount === 'sabertooth' || mount === 'wolf') return ['mountHead', 'mountBody', 'mountTail', 'mountLegFL', 'mountLegFR', 'mountLegBL', 'mountLegBR'];
  return [];
};

export function TeamSwitch({ team, select }: { team: Team; select: (t: Team) => void }) {
  return <div className="team-switch inset" role="group" aria-label="Warrior team">
    {(['blue', 'red'] as const).map(t => <button key={t} aria-label={`${t} team`} title={`Switch to ${t}`} aria-pressed={team === t} className={t} onClick={() => select(t)}>
      <Flag team={t} />
    </button>)}
  </div>;
}

interface RosterProps {
  mode: Mode;
  team: Team;
  selected: UnitType;
  onSelect: (type: UnitType) => void;
  onTeam?: (team: Team) => void;
  shuffle?: () => void;
  army?: Composition;
  brush?: { team: Team; type: UnitType };
  onAdd?: (type: UnitType) => void;
  onRemove?: (type: UnitType) => void;
  onClear?: () => void;
}

export function Roster({ mode, team, onSelect, onTeam, shuffle, selected, army, brush, onAdd, onRemove, onClear }: RosterProps) {
  const [category, setCategory] = useState<UnitCategory>('all');
  const total = army ? compTotal(army) : 0;
  const label = team === 'blue' ? 'Blue' : 'Red';
  const full = total >= MAX_ARMY;
  const visible = category === 'all' ? UNIT_TYPES : UNIT_TYPES.filter(t => UNIT_SPECS[t].category === category);
  return <section aria-label={mode === 'showcase' ? 'Warriors' : `${label} roster`} className={`panel roster ${team}-roster ${mode}-roster`}>
    <div className="panel-title">
      <h2>{mode === 'showcase' ? 'Warriors' : <><Flag team={team} /> {army ? `${label} army` : label}</>}</h2>
      {onTeam && <TeamSwitch team={team} select={onTeam} />}
      {shuffle && <button className="bare" onClick={shuffle} title="Random warrior" aria-label={`Random ${team} warrior`}><Shuffle size={20} /></button>}
      {army && <div className="flex items-center gap-2">
        <span className="army-total">{total}<small>/{MAX_ARMY}</small></span>
        <button type="button" disabled={!total} className="bare" onClick={onClear} title={`Clear ${team} army`} aria-label={`Clear ${team} army`}><Trash2 size={18} /></button>
      </div>}
    </div>
    <div className="cat-tabs inset" role="tablist" aria-label="Unit categories">
      {UNIT_CATEGORIES.map(c => (
        <button
          key={c.id}
          type="button"
          role="tab"
          aria-selected={category === c.id}
          className={category === c.id ? 'gold' : ''}
          onClick={() => setCategory(c.id)}
        >
          {c.label}
        </button>
      ))}
    </div>
    <div className="portrait-grid" key={`${team}:${category}`}>
      {visible.map(t => {
        const pick = UNIT_SPECS[t];
        const count = army?.[t] ?? 0;
        const isBrush = !!army && brush?.team === team && brush?.type === t;
        const active = army ? count > 0 : selected === t;
        const name = army ? `Paint ${team} ${pick.name}` : mode === 'duel' ? `${label} ${pick.name}` : pick.name;
        return <div className={`option-wrap ${active ? 'selected' : ''} ${isBrush ? 'brushing' : ''}`} key={t}>
          <button
            className="unit-option"
            aria-pressed={army ? isBrush : active}
            title={army ? `Select ${label} ${pick.name} brush — click & drag on battlefield to place | ${WEAPONS[pick.gear].name}` : `${name} | ${WEAPONS[pick.gear].name}`}
            aria-label={name}
            onClick={e => e.shiftKey && onRemove ? onRemove(t) : onSelect(t)}
            onContextMenu={e => { if (onRemove) { e.preventDefault(); onRemove(t); } }}
          >
            <Portrait type={t} team={team} />
            <span className="unit-caption">{pick.name}</span>
            {!!count && <span className="army-qty">{count}</span>}
            {isBrush && <span className="brush-dot" aria-hidden="true"><Paintbrush size={11} strokeWidth={2.8} /></span>}
          </button>
          {!!count && onRemove && <button type="button" className="subtract" title="Remove one" aria-label={`Remove ${team} ${pick.name}`} onClick={() => onRemove(t)}><Minus size={16} strokeWidth={4} /></button>}
          {army && onAdd && !full && <button type="button" className="quick-add" title="Drop 1 onto battlefield" aria-label={`Quick add ${team} ${pick.name}`} onClick={() => onAdd(t)}><Plus size={14} strokeWidth={3.8} /></button>}
        </div>;
      })}
    </div>
  </section>;
}

export function Meter({ value, max, kind = 'hp', label }: { value: number; max: number; kind?: 'hp' | 'mount' | 'energy' | Team; label?: string }) {
  const vital = kind === 'hp' || kind === 'energy' || kind === 'mount';
  return <div className={`meter ${kind}`}>
    {kind === 'mount' ? <Shield size={20} fill="#24c475" color="#0d1f36" strokeWidth={2.4} /> : vital ? <VitalIcon kind={kind} /> : null}
    <div className="track" role="meter" aria-label={label ?? (kind === 'hp' ? 'Health' : kind === 'mount' ? 'Mount health' : kind === 'energy' ? 'Stamina' : `${kind} health`)} aria-valuenow={Math.ceil(value)} aria-valuemin={0} aria-valuemax={max}>
      <div className={value < .65 * max ? 'fill low' : 'fill'} style={{ width: `${max ? 100 * value / max : 0}%` }} />
      {vital && <span className="readout">{label ? `${label} ` : ''}{Math.ceil(value)} / {max}</span>}
    </div>
  </div>;
}

interface ActionProps {
  stats: Stats['hero'];
  unit: UnitType;
  clip: Clip;
  tool: Tool;
  mapping: boolean;
  setMap: (mapping: boolean) => void;
  play: (a: Clip) => void;
  hit: (zone: Zone | MountZone) => void;
  selectTool: (t: Tool) => void;
  melee: Gear;
  shot: Projectile;
  changeWeapon: (name: Gear | Projectile) => void;
  volley: () => void;
  inspect: () => void;
  reset: () => void;
  control: () => void;
}

const projectiles: Record<Projectile, string> = {
  arrow: 'Arrow', bolt: 'Bolt', pilum: 'Pilum', ball: 'Ball',
  fireball: 'Fire', dragonFlame: 'Flame', hex: 'Hex', bullet: 'Bullet', plasma: 'Plasma',
  shuriken: 'Star', boulder: 'Rock', harpoon: 'Spear', cannonball: 'Shell', grenade: 'Bomb', stone: 'Stone',
  boomerang: 'Boomer', flame: 'Napalm',
};
const meleeChoices = (Object.keys(WEAPONS) as Gear[]).filter(g => !('projectile' in WEAPONS[g]));

export function ImpactTools({ tool, onTool, shot = 'arrow' }: { tool: Tool; onTool: (tool: Tool) => void; shot?: Projectile }) {
  return <div className="tool-grid" role="group" aria-label="Select click effect">
    {tools.map(([id, title]) => <button key={id} className={`raised tool-button ${id === tool ? 'gold' : ''}`}
      aria-pressed={tool === id} title={`Select ${title}, then click a warrior`} onClick={() => onTool(id)}>
      <ToolArt kind={id} />{id === 'arrow' ? projectiles[shot] : title}
    </button>)}
  </div>;
}

export function UnitPanel({ stats, unit, clip, tool, mapping, setMap, play, hit, selectTool, melee, shot, changeWeapon, volley, inspect, reset, control }: ActionProps) {
  const spec = UNIT_SPECS[unit];
  const weapon = WEAPONS[stats?.gear ?? spec.gear];
  const fallen = stats?.dead;
  const impact = stats?.lastHit;
  const loadout = tool === 'arrow' || tool === 'wound';
  const hitLabel = impact
    ? (impact.zone === 'shield' ? 'Shield' : isMountZone(impact.zone) ? MOUNT_ZONE_NAMES[impact.zone] : ZONE_NAMES[impact.zone])
    : '';
  const report = impact && !fallen ? `${hitLabel}: -${Math.ceil(impact.lost)}${impact.zone === 'shield' ? ' durability' : ' HP'}` : '';
  const hasMount = !!(stats?.hasRiderMount ?? (spec.mount && !isBeastMount(spec.mount)));
  const mountMax = stats?.mountMaxHp ?? spec.mountHp ?? 0;
  const mountZones = mountOrderFor(spec.mount);
  return <section className={`panel unit-panel ${mapping ? 'mapping' : ''}`} aria-label="Warrior controls">
    <div className="unit-status">
      <div className="unit-title">
        <div>
          <h1>{spec.name}</h1>
          {stats?.rampaging ? <div className="title-meta"><span className="rampage-badge">RAMPAGING!</span><i />Rider killed</div> :
            impact && !fallen ? <div className="title-meta hit-report" aria-live="polite">{report}<i />{Math.round(impact.absorbed)} blocked</div> :
            <div className="title-meta">{fallen ? 'Fallen' : stats?.status && !['Healthy', 'Wounded'].includes(stats.status) ? stats.status : spec.role}<i />{weapon.name}</div>}
        </div>
        <button className="bare" aria-label="Warrior details" onClick={inspect} title="Equipment and history"><Info size={21} strokeWidth={2.5} /></button>
      </div>
      <div className="vital-bars">
        <Meter max={spec.hp} value={stats?.hp ?? spec.hp} label={hasMount ? 'Rider' : undefined} />
        {hasMount && mountMax > 0 && (
          <Meter max={mountMax} value={stats?.mountHp ?? mountMax} kind="mount" label={stats?.mountLabel ?? (spec.mount === 'elephant' ? 'Elephant' : 'Horse')} />
        )}
        <Meter max={100} value={fallen ? 0 : stats?.stamina ?? 100} kind="energy" />
      </div>
    </div>
    {!mapping && <div className="animations">
      <h3 className="panel-heading">Animations</h3>
      <div className="pose-grid">
        {clips.map(([id, title]) => {
          const label = id === 'attack' && 'projectile' in weapon ? 'Shoot' : title;
          const active = fallen ? id === 'die' : id === clip;
          return <button key={id} aria-pressed={active} className={`raised pose ${active ? 'gold' : ''}`} onClick={() => play(id)} title={fallen && id !== 'die' ? `Revive and ${label.toLowerCase()}` : label}>
            <PoseArt clip={id} /><span>{label}</span>
          </button>;
        })}
      </div>
    </div>}
    <div className="impact-tools">
      <div className="impact-heading">
        {mapping && loadout ? <label className="gear-select">
          <ToolArt kind={tool} />
          <select aria-label="Incoming weapon" value={tool === 'wound' ? melee : shot} onChange={e => changeWeapon(e.target.value as Gear | Projectile)}>
            {tool === 'wound' ? meleeChoices.map(g => <option key={g} value={g}>{WEAPONS[g].name}</option>) :
              (Object.keys(SHOTS) as Projectile[]).map(a => <option key={a} value={a}>{SHOTS[a].name}</option>)}
          </select>
          <ChevronDown size={14} />
        </label> : <h3 className="panel-heading">{mapping ? `${tool} target` : 'Impact tools'}</h3>}
        <button className="map-link" onClick={() => setMap(!mapping)}>
          {mapping ? <><ArrowLeft size={14} /> Back</> : <><Crosshair size={15} />Body map<ChevronRight size={14} /></>}
        </button>
      </div>
      <ImpactTools tool={tool} onTool={selectTool} shot={shot} />
    </div>
    {mapping && <div className="anatomy">
      <p>{spec.mount ? 'Target the rider or the beast separately.' : 'Choose where the impact lands.'}</p>
      <div className={`body-grid ${tool === 'sever' ? 'cut-grid' : ''}`}>
        {spec.mount !== 'dragon' && bodyOrder.map(z => {
          const part = stats?.health[z];
          const pct = part ? 100 * part.hp / part.max : 100;
          if (z === 'torso' && tool === 'sever') return null;
          const label = z === 'waist' && tool === 'sever' ? 'Cut in half' : ZONE_NAMES[z];
          return <button disabled={part?.severed || stats?.riderDead} key={z} onClick={() => hit(z)} className={`raised limb ${impact?.zone === z ? 'struck' : ''}`} aria-label={`${tool} ${ZONE_NAMES[z]}`}>
            <span>{label}</span>
            {part?.severed || stats?.riderDead ? <b>Lost</b> : <i><i style={{ width: `${pct}%`, background: pct < 30 ? '#ff6463' : pct < 60 ? '#ffd256' : '#5cdda5' }} /></i>}
          </button>;
        })}
        {mountZones.map(z => {
          if (z === 'mountBody' && tool === 'sever') return null;
          const part = stats?.mountHealth?.[z];
          const pct = part ? 100 * part.hp / part.max : 100;
          return <button disabled={part?.severed || stats?.mountDead} key={z} onClick={() => hit(z)} className={`raised limb ${impact?.zone === z ? 'struck' : ''}`} aria-label={`${tool} ${MOUNT_ZONE_NAMES[z]}`}>
            <span>{MOUNT_ZONE_NAMES[z]}</span>
            {part?.severed || stats?.mountDead ? <b>Lost</b> : <i><i style={{ width: `${pct}%`, background: pct < 30 ? '#ff6463' : pct < 60 ? '#ffd256' : '#56e69f' }} /></i>}
          </button>;
        })}
        <button className="raised limb volley" onClick={volley}>Arrow volley</button>
      </div>
    </div>}
    <div className="unit-footer">
      <button className="raised gold control-cta" onClick={control} title="Walk, aim, and fight directly (P)"><Gamepad2 size={18} strokeWidth={2.6} /> Control</button>
      <button className="raised reset-button" onClick={reset} title="Reset unit"><RotateCcw size={17} strokeWidth={3} /> Reset</button>
    </div>
  </section>;
}

export function WarriorDetails({ type, team, stats, duel }: { type: UnitType; team: Team; stats: Stats['hero']; duel: () => void }) {
  const spec = UNIT_SPECS[type];
  const w = WEAPONS[spec.gear];
  return <>
    <div className="bio-head flex items-center gap-4">
      <div className="hero-portrait"><Portrait type={type} team={team} /></div>
      <div><h2>{spec.name}</h2><strong>{spec.era}</strong><small>{spec.role}</small></div>
    </div>
    <p className="bio-text">{spec.description}</p>
    <h3 className="panel-heading">Equipment</h3>
    <dl className="bio-data">
      <dt>Main weapon</dt><dd>{w.name}</dd>
      {spec.shield && <><dt>{spec.shield}</dt><dd>{Math.ceil(stats?.shield ?? spec.strength!)} / {spec.strength}</dd></>}
      {spec.sidearm && <><dt>Sidearm</dt><dd>{WEAPONS[spec.sidearm].name}</dd></>}
      {type === 'legionary' && <><dt>Opener</dt><dd>Pilum throw</dd></>}
      {type === 'ninja' && <><dt>Opener</dt><dd>Shuriken throw</dd></>}
      {spec.mount && <><dt>Mount</dt><dd>{spec.mount === 'dragon' ? 'Fire-Breathing Dragon' : spec.mount === 'elephant' ? `Armored War Elephant (${spec.mountHp} HP)` : `Warhorse (${spec.mountHp} HP)`}</dd></>}
      {spec.siege && <><dt>Siege engine</dt><dd>{spec.siege[0].toUpperCase() + spec.siege.slice(1)}</dd></>}
      <dt>Base damage</dt><dd>{w.damage} &middot; {w.kind === 'edge' ? 'Slashing' : w.kind === 'blunt' ? 'Blunt' : 'Piercing'}</dd>
      <dt>Attack time</dt><dd>{w.duration} s</dd>
    </dl>
    <h3 className="panel-heading">Armor protection</h3>
    <div className="protection">
      {(['head', 'torso', 'limb'] as const).map(z => <div key={z}><Shield size={16} />{z}<strong>{Math.round(100 * spec.armor[z])}%</strong></div>)}
    </div>
    <button className="raised gold wide-action" onClick={duel}>Duel with {spec.name}<MoveRight size={19} /></button>
  </>;
}