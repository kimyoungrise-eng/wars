import { useEffect, useState } from 'react';
import { Shield, Skull, Swords, Zap } from 'lucide-react';
import type { Clip } from '../game/motion';
import type { Team, UnitType } from '../game/units';
import { CLASSIC_UNITS } from '../game/units';
import { getCachedPortrait, requestPortrait } from '../game/portraits';
import type { Tool } from '../game/Game';

export function Brand() {
  return <div className="brand" aria-label="BattleLab">
    <svg viewBox="0 0 86 78" aria-hidden="true" className="crest">
      {[0, 1].map(i => <g key={i} transform={i ? 'translate(86 0) scale(-1 1)' : undefined} stroke="#101f38" strokeWidth="3.7" strokeLinejoin="round">
        <path fill="#e8fcff" d="m13 65 1-8 50-50 17-5-5 17-50 50Z" />
        <path d="m77 6-3 12-48 48-6-4Z" stroke="none" fill="#86acd3" />
        <path fill="#ba5330" d="m13 72-8-8 16-17 9 8Z" />
        <path fill="#ffad17" d="m4 62 6-3 8 8-3 7-10-2ZM10 43l6-4 23 23-6 6-9-12-13-7Z" />
        <path fill="#ffe56a" stroke="none" d="m12 44 3-2 20 20-3 1-8-10-12-6Z" />
      </g>)}
      <path stroke="#0f2038" strokeWidth="5.4" strokeLinejoin="round" fill="#ffbb19" d="M43 9Q31 17 14 17l2 25c2 14 13 24 27 32 14-8 25-18 27-32l2-25Q55 17 43 9Z" />
      <path fill="#ffea72" d="M43 12Q30 20 16 19l5 5 22-6 24 6 3-5Q56 19 43 12Z" />
      <path fill="#368aff" stroke="#132b55" strokeWidth="3" d="M43 20q-9 5-20 6l2 16q1 12 18 22 17-10 18-22l2-16q-11-1-20-6Z" />
      <path fill="#1e50b7" d="M43 22q7 4 18 5l-2 15q-1 11-16 20Z" />
      <path fill="#a2e4ff" d="m26 28 16-5-7 5-7 2 1 11Z" />
      <path fill="#172e5a" d="m43 27 4 11 10 4-10 4-4 11-4-11-10-4 10-4Z" />
      <path fill="#ffdc4e" d="m43 26 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" />
      <path fill="#fffade" d="m43 26 1 14-15 0 10-4Z" />
    </svg>
    <span className="wordmark" data-logo="BATTLELAB" aria-hidden="true">BATTLE<b>LAB</b></span>
  </div>;
}

function CustomPortrait({ type, team }: { type: UnitType; team: Team }) {
  const c = team === 'blue' ? '#2c84ff' : '#e63c46';
  const d = team === 'blue' ? '#1a4ba8' : '#9c1a2e';
  const hi = team === 'blue' ? '#79c8ff' : '#ff8a80';
  const ink = '#101f37';
  const sw = 3.2;

  return <span className="portrait portrait-svg" aria-hidden="true">
    <svg viewBox="0 0 96 80" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      {/* Shoulders base for humanoids */}
      {!['catapult', 'ballista', 'cannon', 'elephant', 'dragon'].includes(type) && (
        <path d="M18 78 Q24 54 48 54 Q72 54 78 78 Z" fill={
          type === 'ninja' ? '#222b38'
            : type === 'ww2British' ? '#7d6d48'
            : type === 'ww2German' ? '#505c54'
            : type === 'witch' ? '#321c4d'
            : type === 'vampire' ? '#1e162b'
            : type === 'cowboy' ? '#7a462b'
            : type === 'skeleton' ? '#d9cfb4'
            : type === 'alien' ? '#2c4257'
            : type === 'troll' ? '#5b8a44'
            : type === 'minotaur' ? '#784830'
            : type === 'werewolf' ? '#635652'
            : type === 'farmer' ? '#8c6b43'
            : type === 'pirate' ? '#242b38'
            : type === 'pharaoh' ? '#e3c068'
            : type === 'demon' ? '#8f1b1b'
            : type === 'zombie' ? '#556949'
            : type === 'reaper' ? '#181924'
            : type === 'giant' ? '#7c5338'
            : type === 'general' ? '#3f4f42'
            : type === 'usMarine' ? '#556442'
            : type === 'janissary' ? c
            : type === 'immortal' ? '#c89a38'
            : type === 'zulu' ? '#6b432c'
            : type === 'hussar' ? '#8c9fb8'
            : type === 'templar' ? '#f2efe6'
            : type === 'rajput' ? '#b85028'
            : type === 'cossack' ? d
            : type === 'maori' ? '#a8754b'
            : type === 'shaolin' ? '#e68c28'
            : type === 'landsknecht' ? c
            : type === 'terracotta' ? '#b88b6d'
            : type === 'napoleonic' ? '#1f2e4f'
            : type === 'grenadier' ? c
            : type === 'phalanx' ? '#c89b44'
            : type === 'dacian' ? '#8f2e2e'
            : type === 'varangian' ? '#6e2b9e'
            : type === 'iberian' ? '#b85038'
            : type === 'kushite' ? '#5e3c28'
            : type === 'kalari' ? '#a87042'
            : type === 'scythian' ? '#267a7e'
            : type === 'assyrian' ? '#8a6d38'
            : type === 'cataphract' ? '#9e7c3e'
            : type === 'celtic' ? '#3a6eb0'
            : type === 'gurkha' ? '#58623c'
            : type === 'carthaginian' ? '#6e2b9e'
            : type === 'caveman' || type === 'neanderthal' ? '#7a5436'
            : type === 'boneArcher' ? '#8f7254'
            : type === 'slinger' ? '#b0824a'
            : type === 'jungleHunter' ? '#2c7a48'
            : type === 'masai' ? '#a82e24'
            : type === 'apache' ? '#9e5c34'
            : type === 'amazon' ? '#a84432'
            : type === 'assassin' ? '#d8d4ca'
            : type === 'ronin' ? '#6e4f28'
            : type === 'plagueDoctor' ? '#252834'
            : type === 'pict' ? '#2a5a9e'
            : type === 'bear' ? '#5c3c24'
            : type === 'lion' ? '#b88238'
            : type === 'sabertooth' ? '#a87842'
            : type === 'direWolf' ? '#585c66'
            : type === 'boomerang' ? '#c86a2a'
            : type === 'thief' ? '#2c303b'
            : type === 'flamethrower' ? '#b84820'
            : type === 'medic' ? '#e8ecef'
            : type === 'golem' ? '#6c7268'
            : type === 'titan' ? '#b83c18'
            : type === 'anubis' ? '#222838'
            : type === 'wukong' ? '#c82e28'
            : type === 'thor' ? '#3a6eb8'
            : type === 'garuda' ? '#d9a428'
            : type === 'medusa' ? '#2d7a42'
            : type === 'oni' ? '#9e2226'
            : type === 'trebuchet' ? '#7b4929'
            : type === 'hwacha' ? '#a83c24'
            : type === 'organGun' ? '#8c6a32'
            : type === 'bombard' ? '#4a4d52'
            : type === 'batteringRam' ? '#5d422d'
            : type === 'greekFire' ? '#c86b1a'
            : type === 'siegeTower' ? '#7a4e2c'
            : type === 'nestOfBees' ? '#9e2824'
            : type === 'mortar' ? '#5c4b32'
            : type === 'cyborg' ? '#4a5d70'
            : type === 'paladin' ? '#e6eef8'
            : c
        } />
      )}

      {type === 'ninja' && <>
        <circle cx="48" cy="36" r="18" fill="#1e2530" />
        <rect x="33" y="30" width="30" height="9" rx="4" fill="#f3c19d" />
        <path d="M30 25 H66 L68 30 H28 Z" fill={c} />
        <circle cx="42" cy="34.5" r="2.2" fill={ink} stroke="none" />
        <circle cx="54" cy="34.5" r="2.2" fill={ink} stroke="none" />
        <path d="M74 16 L80 28 L68 24 Z" fill="#dbe9f7" />
        <path d="M71 21 L82 48" stroke="#c8dcf0" strokeWidth="4" />
      </>}

      {type === 'gladiator' && <>
        <path d="M30 46 Q29 18 48 16 Q67 18 66 46 L60 54 H36 Z" fill="#d99a36" />
        <path d="M44 8 Q50 2 56 8 L54 20 H46 Z" fill={c} />
        <rect x="35" y="31" width="26" height="12" rx="4" fill="#433022" />
        <path d="M41 31 V43 M48 31 V43 M55 31 V43" stroke="#d99a36" strokeWidth="2.5" />
        <path d="M76 58 V16 M70 16 V26 Q76 30 82 26 V16" fill="none" stroke="#ffd24d" strokeWidth="3.4" />
      </>}

      {type === 'wizard' && <>
        <circle cx="48" cy="41" r="14" fill="#f6c7a4" />
        <path d="M35 45 Q48 74 61 45 Q48 51 35 45 Z" fill="#eef4fc" />
        <path d="M22 33 Q48 25 74 33 Q48 40 22 33 Z" fill={d} />
        <path d="M31 32 L49 5 L65 32 Z" fill={c} />
        <path d="M46 16 L49 22 L43 22 Z" fill="#ffda47" stroke="none" />
        <circle cx="43" cy="39" r="2" fill={ink} stroke="none" />
        <circle cx="53" cy="39" r="2" fill={ink} stroke="none" />
        <path d="M76 74 V26" stroke="#7d4a2c" strokeWidth="4.2" />
        <circle cx="76" cy="21" r="7.5" fill="#ff7426" />
        <circle cx="76" cy="21" r="3.5" fill="#fff07a" stroke="none" />
      </>}

      {type === 'witch' && <>
        <circle cx="48" cy="42" r="14" fill="#dce8c5" />
        <path d="M20 35 Q48 28 76 35 Q48 41 20 35 Z" fill="#291642" />
        <path d="M31 33 L42 7 L58 14 L63 33 Z" fill="#3a1e5c" />
        <rect x="34" y="29" width="28" height="5" fill={c} />
        <circle cx="43" cy="41" r="2.2" fill="#9c2bff" stroke="none" />
        <circle cx="53" cy="41" r="2.2" fill="#9c2bff" stroke="none" />
        <path d="M77 74 V28" stroke="#47281e" strokeWidth="4" />
        <circle cx="77" cy="22" r="7" fill="#c74dff" />
      </>}

      {type === 'elf' && <>
        <path d="M34 39 L20 31 L34 45 Z M62 39 L76 31 L62 45 Z" fill="#fae0c8" />
        <circle cx="48" cy="40" r="15" fill="#fae0c8" />
        <path d="M32 37 Q34 18 48 19 Q62 18 64 37 Q54 27 48 30 Q42 27 32 37 Z" fill="#ffe17d" />
        <path d="M34 30 Q48 25 62 30" fill="none" stroke="#ffcf40" strokeWidth="3.2" />
        <circle cx="43" cy="40" r="2.1" fill="#18874e" stroke="none" />
        <circle cx="53" cy="40" r="2.1" fill="#18874e" stroke="none" />
        <path d="M74 14 Q86 42 74 70" fill="none" stroke="#ffd25c" strokeWidth="3.8" />
      </>}

      {type === 'dwarf' && <>
        <path d="M31 46 Q48 76 65 46 Q48 54 31 46 Z" fill="#c95b2a" />
        <circle cx="48" cy="42" r="14" fill="#f2bc99" />
        <path d="M31 37 Q32 20 48 20 Q64 20 65 37 Z" fill="#90a4bd" />
        <path d="M32 31 Q19 26 21 15 Q26 24 35 25 Z M64 31 Q77 26 75 15 Q70 24 61 25 Z" fill="#fff1d6" />
        <rect x="45" y="21" width="6" height="19" fill="#ffc93b" />
        <circle cx="42" cy="41" r="2.1" fill={ink} stroke="none" />
        <circle cx="54" cy="41" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'minotaur' && <>
        <path d="M30 28 Q14 22 18 7 Q25 18 36 22 Z M66 28 Q82 22 78 7 Q71 18 60 22 Z" fill="#f5ead4" />
        <ellipse cx="48" cy="39" rx="18" ry="17" fill="#784830" />
        <ellipse cx="48" cy="48" rx="12" ry="8" fill="#593322" />
        <circle cx="48" cy="54" r="5" fill="none" stroke="#ffc93b" strokeWidth="3" />
        <circle cx="41" cy="35" r="2.6" fill="#ff3e30" stroke="none" />
        <circle cx="55" cy="35" r="2.6" fill="#ff3e30" stroke="none" />
      </>}

      {type === 'werewolf' && <>
        <path d="M34 29 L29 10 L44 24 Z M62 29 L67 10 L52 24 Z" fill="#635652" />
        <circle cx="48" cy="38" r="17" fill="#6e605c" />
        <ellipse cx="48" cy="46" rx="11" ry="8" fill="#4f4340" />
        <path d="M40 49 L43 55 L46 49 M50 49 L53 55 L56 49" fill="#ffffff" strokeWidth="1.6" />
        <circle cx="41" cy="34" r="2.6" fill="#ffcb2b" stroke="none" />
        <circle cx="55" cy="34" r="2.6" fill="#ffcb2b" stroke="none" />
      </>}

      {type === 'vampire' && <>
        <path d="M22 62 L18 28 L38 44 Z M74 62 L78 28 L58 44 Z" fill={c} />
        <circle cx="48" cy="39" r="15" fill="#e6e1ee" />
        <path d="M32 34 Q35 17 48 24 Q61 17 64 34 Q55 24 48 31 Q41 24 32 34 Z" fill="#181324" />
        <circle cx="42" cy="39" r="2.4" fill="#ff243d" stroke="none" />
        <circle cx="54" cy="39" r="2.4" fill="#ff243d" stroke="none" />
        <path d="M43 47 L45 52 L47 47 M49 47 L51 52 L53 47" fill="#ffffff" strokeWidth="1.4" />
      </>}

      {type === 'troll' && <>
        <path d="M30 39 L19 36 L30 46 Z M66 39 L77 36 L66 46 Z" fill="#66994d" />
        <ellipse cx="48" cy="39" rx="19" ry="18" fill="#66994d" />
        <path d="M35 31 Q48 35 61 31" fill="none" stroke="#395c28" strokeWidth="4" />
        <circle cx="41" cy="37" r="2.5" fill="#ffdf4a" stroke="none" />
        <circle cx="55" cy="37" r="2.5" fill="#ffdf4a" stroke="none" />
        <path d="M37 49 L40 41 L44 49 M52 49 L56 41 L59 49" fill="#f5ebd6" strokeWidth="2" />
      </>}

      {type === 'skeleton' && <>
        <circle cx="48" cy="34" r="16" fill="#ebe3cf" />
        <rect x="38" y="45" width="20" height="10" rx="3" fill="#ebe3cf" />
        <circle cx="41" cy="35" r="4.5" fill={ink} stroke="none" />
        <circle cx="55" cy="35" r="4.5" fill={ink} stroke="none" />
        <circle cx="41" cy="35" r="1.8" fill="#45f0ff" stroke="none" />
        <circle cx="55" cy="35" r="1.8" fill="#45f0ff" stroke="none" />
        <path d="M43 48 V54 M48 48 V54 M53 48 V54" stroke={ink} strokeWidth="2.2" />
      </>}

      {type === 'alien' && <>
        <path d="M38 22 L33 10 M58 22 L63 10" stroke="#4cff3d" strokeWidth="2.8" />
        <circle cx="33" cy="10" r="3" fill="#4cff3d" />
        <circle cx="63" cy="10" r="3" fill="#4cff3d" />
        <ellipse cx="48" cy="36" rx="16" ry="20" fill="#6ee87a" />
        <ellipse cx="41" cy="37" rx="5.5" ry="7.5" transform="rotate(-16 41 37)" fill="#0d1726" />
        <ellipse cx="55" cy="37" rx="5.5" ry="7.5" transform="rotate(16 55 37)" fill="#0d1726" />
        <circle cx="40" cy="34" r="1.6" fill="#a8ff9e" stroke="none" />
        <circle cx="54" cy="34" r="1.6" fill="#a8ff9e" stroke="none" />
      </>}

      {type === 'cowboy' && <>
        <circle cx="48" cy="42" r="14" fill="#f1bc96" />
        <path d="M35 47 H61 L48 61 Z" fill={c} />
        <path d="M18 33 Q48 28 78 33 Q48 39 18 33 Z" fill="#824c2c" />
        <path d="M33 32 L36 16 Q48 20 60 16 L63 32 Z" fill="#9c5e38" />
        <rect x="33" y="28" width="30" height="4" fill="#ffc93b" />
        <circle cx="43" cy="41" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="41" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'ww2British' && <>
        <circle cx="48" cy="43" r="14" fill="#f3c19d" />
        <path d="M19 36 Q48 29 77 36 Q48 41 19 36 Z" fill="#6b7350" />
        <path d="M29 35 Q31 19 48 19 Q65 19 67 35 Z" fill="#7c855c" />
        <circle cx="43" cy="43" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={ink} stroke="none" />
        <rect x="38" y="56" width="20" height="5" fill={c} />
      </>}

      {type === 'ww2German' && <>
        <circle cx="48" cy="43" r="14" fill="#f3c19d" />
        <path d="M27 38 Q27 18 48 18 Q69 18 69 38 L73 43 H63 L61 36 H35 L33 43 H23 Z" fill="#4f5c54" />
        <circle cx="43" cy="43" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={ink} stroke="none" />
        <rect x="38" y="56" width="20" height="5" fill={c} />
      </>}

      {type === 'cavalry' && <>
        {/* Armored Warhorse profile */}
        <path d="M22 76 L28 42 Q34 22 50 18 L66 28 L61 42 L48 39 L48 76 Z" fill="#7d503a" />
        <path d="M48 18 L66 28 L61 36 L45 27 Z" fill="#9fb5cf" />
        <path d="M26 48 Q46 42 74 52 L74 76 H22 Z" fill={c} />
        <path d="M35 16 L44 6 L51 19 Z" fill={hi} />
        <circle cx="53" cy="27" r="2.4" fill={ink} stroke="none" />
      </>}

      {type === 'horseArcher' && <>
        <path d="M24 76 L30 44 Q36 26 52 22 L66 32 L61 44 L48 41 L48 76 Z" fill="#9e6741" />
        <path d="M20 26 Q34 10 48 26 Z" fill="#6b452f" />
        <path d="M62 12 Q78 38 62 66" fill="none" stroke="#ffd25c" strokeWidth="3.6" />
        <circle cx="54" cy="31" r="2.3" fill={ink} stroke="none" />
      </>}

      {type === 'elephant' && <>
        <ellipse cx="48" cy="44" rx="28" ry="24" fill="#6b717a" />
        <path d="M20 40 Q10 24 26 20 Q36 28 32 52 Z M76 40 Q86 24 70 20 Q60 28 64 52 Z" fill="#545a63" />
        <path d="M36 24 L48 17 L60 24 L56 44 L48 48 L40 44 Z" fill="#ffc93b" />
        <circle cx="48" cy="30" r="4" fill={c} stroke="none" />
        <path d="M33 48 Q22 64 38 72" fill="none" stroke="#fff4dc" strokeWidth="5.5" />
        <path d="M63 48 Q74 64 58 72" fill="none" stroke="#fff4dc" strokeWidth="5.5" />
        <path d="M48 46 Q48 64 54 72" fill="none" stroke="#6b717a" strokeWidth="8" />
        <circle cx="37" cy="39" r="2.5" fill={ink} stroke="none" />
        <circle cx="59" cy="39" r="2.5" fill={ink} stroke="none" />
      </>}

      {type === 'catapult' && <>
        <rect x="20" y="54" width="56" height="10" rx="3" fill="#824d2b" />
        <path d="M34 54 L46 28 L58 54" fill="none" stroke="#693c20" strokeWidth="5" />
        <path d="M46 54 L26 22" stroke="#965a33" strokeWidth="5" />
        <circle cx="24" cy="19" r="9" fill="#ff6e1c" />
        <circle cx="24" cy="19" r="4.5" fill="#ffe663" stroke="none" />
        <circle cx="32" cy="64" r="9" fill="#5d3520" />
        <circle cx="64" cy="64" r="9" fill="#5d3520" />
        <rect x="40" y="34" width="12" height="8" fill={c} />
      </>}

      {type === 'ballista' && <>
        <path d="M16 42 Q48 16 80 42" fill="none" stroke="#824d2b" strokeWidth="5.5" />
        <path d="M18 42 L48 56 L78 42" fill="none" stroke="#f0e8d8" strokeWidth="2.4" />
        <path d="M48 68 V14" stroke="#9e6036" strokeWidth="5" />
        <path d="M48 8 L56 22 H40 Z" fill="#dcebf7" />
        <rect x="37" y="30" width="22" height="10" rx="2" fill={c} />
        <circle cx="32" cy="64" r="8" fill="#5d3520" />
        <circle cx="64" cy="64" r="8" fill="#5d3520" />
      </>}

      {type === 'cannon' && <>
        <path d="M22 44 L74 26 L78 38 L26 58 Z" fill="#c78a2e" />
        <circle cx="22" cy="52" r="6" fill="#a87020" />
        <circle cx="48" cy="58" r="14" fill="#6b3e22" />
        <circle cx="48" cy="58" r="5" fill="#9fb5cf" />
        <circle cx="79" cy="28" r="6" fill="#ff8224" stroke="none" />
        <rect x="34" y="42" width="14" height="6" fill={c} />
      </>}

      {type === 'mongol' && <>
        <circle cx="48" cy="43" r="14" fill="#ebb58a" />
        <path d="M26 35 Q48 14 70 35 Z" fill="#c89238" />
        <path d="M48 8 L51 22 H45 Z" fill="#e63946" />
        <rect x="27" y="31" width="42" height="8" rx="4" fill="#6b4428" />
        <path d="M38 48 Q43 44 48 47 Q53 44 58 48" fill="none" stroke="#231a15" strokeWidth="3" />
        <circle cx="42" cy="42" r="2.1" fill={ink} stroke="none" />
        <circle cx="54" cy="42" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'king' && <>
        <path d="M20 76 L26 52 H70 L76 76 Z" fill={c} />
        <path d="M33 52 Q48 64 63 52" fill="none" stroke="#f7f4ec" strokeWidth="6" />
        <circle cx="48" cy="40" r="14" fill="#f5c39c" />
        <path d="M35 44 Q48 64 61 44 Q48 51 35 44 Z" fill="#704a2e" />
        <path d="M31 32 L33 13 L42 23 L48 10 L54 23 L63 13 L65 32 Z" fill="#ffd23f" />
        <circle cx="48" cy="25" r="2.6" fill={c} stroke="none" />
        <circle cx="42" cy="39" r="2.1" fill={ink} stroke="none" />
        <circle cx="54" cy="39" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'farmer' && <>
        <circle cx="48" cy="44" r="13.5" fill="#f3be96" />
        <path d="M14 35 Q48 27 82 35 Q48 41 14 35 Z" fill="#e6c465" />
        <path d="M31 33 Q36 16 48 16 Q60 16 65 33 Z" fill="#f0d37a" />
        <rect x="33" y="29" width="30" height="4" fill={c} />
        <circle cx="43" cy="43" r="2" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2" fill={ink} stroke="none" />
        <path d="M77 74 V26 M71 14 V26 H83 V14 M77 14 V26" fill="none" stroke="#c8d8eb" strokeWidth="3" />
      </>}

      {type === 'pirate' && <>
        <circle cx="48" cy="44" r="14" fill="#e8ae84" />
        <path d="M35 48 Q48 65 61 48 Q48 53 35 48 Z" fill="#2b211c" />
        <path d="M17 34 Q30 14 48 20 Q66 14 79 34 Q48 39 17 34 Z" fill="#202530" />
        <circle cx="48" cy="26" r="4.5" fill="#f4f6fa" strokeWidth="1.6" />
        <path d="M35 37 L53 45" stroke="#111622" strokeWidth="2.6" />
        <circle cx="43" cy="42" r="4" fill="#111622" />
        <circle cx="54" cy="42" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'pharaoh' && <>
        <path d="M22 60 L28 24 Q48 14 68 24 L74 60 L60 66 L58 46 H38 L36 66 Z" fill="#ffd23f" />
        <path d="M26 36 H70 M24 46 H72 M25 55 H71" stroke="#1d56c4" strokeWidth="3.2" />
        <circle cx="48" cy="41" r="13" fill="#d99a6c" />
        <path d="M46 53 H50 L48 66 Z" fill="#ffd23f" />
        <path d="M48 11 Q54 16 48 23 Q42 16 48 11 Z" fill="#ffae19" />
        <circle cx="43" cy="40" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="40" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'valkyrie' && <>
        <path d="M10 38 Q16 14 34 26 L30 46 Z M86 38 Q80 14 62 26 L66 46 Z" fill="#f7fbff" />
        <path d="M30 42 Q32 62 26 70 M66 42 Q64 62 70 70" stroke="#ffe173" strokeWidth="6" />
        <circle cx="48" cy="41" r="14" fill="#fae0c8" />
        <path d="M32 37 Q34 18 48 18 Q62 18 64 37 Z" fill="#f2c44e" />
        <circle cx="43" cy="41" r="2.1" fill="#1e75d6" stroke="none" />
        <circle cx="53" cy="41" r="2.1" fill="#1e75d6" stroke="none" />
      </>}

      {type === 'paladin' && <>
        <circle cx="48" cy="24" r="18" fill="none" stroke="#ffe066" strokeWidth="3.2" />
        <path d="M31 46 Q30 18 48 16 Q66 18 65 46 L59 56 H37 Z" fill="#e6effa" />
        <path d="M48 18 V54 M34 35 H62" stroke="#ffc93b" strokeWidth="4.2" />
        <rect x="35" y="33" width="26" height="5" rx="2" fill="#17243b" />
        <circle cx="42" cy="35.5" r="1.8" fill="#ffe66d" stroke="none" />
        <circle cx="54" cy="35.5" r="1.8" fill="#ffe66d" stroke="none" />
      </>}

      {type === 'dragon' && <>
        <path d="M14 58 L24 22 L42 36 Z" fill={d} />
        <path d="M82 58 L72 22 L54 36 Z" fill={d} />
        <path d="M34 24 L24 6 L44 18 Z M62 24 L72 6 L52 18 Z" fill="#f5e6c8" />
        <path d="M28 42 Q30 18 48 18 Q66 18 68 42 L60 62 H36 Z" fill={c} />
        <path d="M34 52 L48 68 L62 52 Q48 58 34 52 Z" fill="#ff6a1a" />
        <path d="M40 58 L48 75 L56 58 Z" fill="#ffdf4d" stroke="none" />
        <ellipse cx="40" cy="36" rx="4" ry="2.6" fill="#ffea38" stroke="none" />
        <ellipse cx="56" cy="36" rx="4" ry="2.6" fill="#ffea38" stroke="none" />
        <rect x="39.2" y="34" width="1.6" height="4" fill={ink} stroke="none" />
        <rect x="55.2" y="34" width="1.6" height="4" fill={ink} stroke="none" />
      </>}

      {type === 'demon' && <>
        <path d="M32 28 Q16 18 22 6 Q28 16 39 20 Z M64 28 Q80 18 74 6 Q68 16 57 20 Z" fill="#2b1419" />
        <path d="M31 40 Q31 19 48 19 Q65 19 65 40 L57 56 H39 Z" fill="#c72626" />
        <path d="M38 35 L46 39 L38 40 Z M58 35 L50 39 L58 40 Z" fill="#ffe138" stroke="none" />
        <path d="M39 48 Q48 55 57 48" fill="none" stroke="#ff9638" strokeWidth="3" />
      </>}

      {type === 'zombie' && <>
        <circle cx="48" cy="39" r="16" fill="#7fa16a" />
        <path d="M34 29 Q48 21 62 29" fill="none" stroke="#425736" strokeWidth="3.5" />
        <path d="M38 24 L43 32 M40 28 L44 26" stroke="#2c1d22" strokeWidth="2.2" />
        <circle cx="42" cy="38" r="3.6" fill="#e8f5b8" />
        <circle cx="54" cy="39" r="2.8" fill="#e8f5b8" />
        <circle cx="42" cy="38" r="1.3" fill={ink} stroke="none" />
        <circle cx="54" cy="39" r="1.2" fill={ink} stroke="none" />
        <path d="M39 49 Q48 45 57 50" fill="none" stroke="#361c22" strokeWidth="3.2" />
      </>}

      {type === 'reaper' && <>
        <path d="M22 66 Q24 14 48 12 Q72 14 74 66 Z" fill="#171924" />
        <ellipse cx="48" cy="39" rx="13" ry="15" fill="#090b12" />
        <circle cx="48" cy="37" r="10.5" fill="#e8e2d5" />
        <circle cx="43.5" cy="36" r="2.8" fill="#35e8ff" stroke="none" />
        <circle cx="52.5" cy="36" r="2.8" fill="#35e8ff" stroke="none" />
        <path d="M77 74 V14 Q62 12 52 20" fill="none" stroke="#cfdceb" strokeWidth="4.2" />
      </>}

      {type === 'giant' && <>
        <ellipse cx="48" cy="39" rx="19" ry="18" fill="#d9a17a" />
        <path d="M30 44 Q48 74 66 44 Q48 52 30 44 Z" fill="#5e3e29" />
        <rect x="29" y="25" width="38" height="7" rx="3" fill="#7a8b9e" />
        <circle cx="41" cy="37" r="2.4" fill={ink} stroke="none" />
        <circle cx="55" cy="37" r="2.4" fill={ink} stroke="none" />
      </>}

      {type === 'general' && <>
        <circle cx="48" cy="43" r="14" fill="#f3c19d" />
        <path d="M26 31 L30 16 H66 L70 31 Z" fill="#3c4c3f" />
        <path d="M27 31 H69 L66 36 H30 Z" fill="#1a212b" />
        <circle cx="48" cy="23" r="3.4" fill="#ffd23f" stroke="none" />
        <path d="M40 48 Q48 45 56 48" fill="none" stroke="#473326" strokeWidth="3.2" />
        <circle cx="42.5" cy="41" r="2.1" fill={ink} stroke="none" />
        <circle cx="53.5" cy="41" r="2.1" fill={ink} stroke="none" />
        <rect x="22" y="58" width="14" height="5" rx="2" fill="#ffd23f" />
        <rect x="60" y="58" width="14" height="5" rx="2" fill="#ffd23f" />
      </>}

      {type === 'cyborg' && <>
        <path d="M70 28 V11" stroke="#99b3cc" strokeWidth="3" />
        <circle cx="70" cy="10" r="3" fill="#ff3b4e" />
        <rect x="31" y="20" width="34" height="34" rx="10" fill="#8ca3ba" />
        <rect x="34" y="31" width="28" height="10" rx="4" fill="#141e2e" />
        <rect x="37" y="34" width="22" height="4" rx="2" fill="#ff2b44" stroke="none" />
        <rect x="40" y="45" width="16" height="4" rx="1.5" fill="#526982" />
      </>}

      {type === 'janissary' && <>
        <circle cx="48" cy="45" r="13" fill="#d99f72" />
        <path d="M36 49 Q48 66 60 49 Q48 54 36 49 Z" fill="#2a1e18" />
        <path d="M33 36 L35 12 H61 L63 36 Z" fill="#f7f3ea" />
        <rect x="33" y="32" width="30" height="5" fill="#ffd23f" />
        <path d="M48 16 Q56 6 58 24" fill="none" stroke={c} strokeWidth="4" />
        <circle cx="43" cy="43" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'immortal' && <>
        <path d="M31 48 Q30 18 48 16 Q66 18 65 48 Z" fill={c} />
        <rect x="34" y="32" width="28" height="12" rx="4" fill="#d49c6e" />
        <path d="M32 30 Q48 25 64 30" fill="none" stroke="#ffd23f" strokeWidth="3.8" />
        <path d="M34 44 H62 L58 55 H38 Z" fill={d} />
        <circle cx="42.5" cy="38" r="2.1" fill={ink} stroke="none" />
        <circle cx="53.5" cy="38" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'zulu' && <>
        <circle cx="48" cy="42" r="14" fill="#70452e" />
        <rect x="32" y="28" width="32" height="6" rx="2" fill="#d99a36" />
        <path d="M48 28 L46 8 M53 28 L57 12" stroke="#f7f4ec" strokeWidth="4" />
        <circle cx="43" cy="41" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="41" r="2.1" fill={ink} stroke="none" />
        <ellipse cx="74" cy="54" rx="11" ry="20" fill="#f5efe4" />
        <ellipse cx="74" cy="54" rx="5" ry="11" fill="#3a261b" stroke="none" />
      </>}

      {type === 'hussar' && <>
        <path d="M16 62 L24 10 L34 52 Z M80 62 L72 10 L62 52 Z" fill="#f7f9fc" />
        <path d="M32 46 Q32 22 48 20 Q64 22 64 46 L58 54 H38 Z" fill="#9fb2c7" />
        <path d="M48 20 V44 M32 34 H64" stroke="#ffd23f" strokeWidth="3" />
        <circle cx="43" cy="39" r="2" fill={ink} stroke="none" />
        <circle cx="53" cy="39" r="2" fill={ink} stroke="none" />
      </>}

      {type === 'templar' && <>
        <path d="M31 54 V24 Q48 16 65 24 V54 Z" fill="#b8c9de" />
        <rect x="35" y="33" width="26" height="5" fill={ink} />
        <path d="M48 20 V52 M34 35.5 H62" stroke="#ffd23f" strokeWidth="3.5" />
        <path d="M48 56 V74 M36 65 H60" stroke={c} strokeWidth="5.5" />
      </>}

      {type === 'rajput' && <>
        <circle cx="48" cy="44" r="13.5" fill="#cf9363" />
        <path d="M26 36 Q26 16 48 18 Q70 16 70 36 Q48 42 26 36 Z" fill={c} />
        <circle cx="48" cy="28" r="5" fill="#ffd23f" />
        <path d="M48 22 L53 8" stroke="#f7f4ec" strokeWidth="4" />
        <path d="M39 48 Q44 45 48 48 Q52 45 57 48" fill="none" stroke="#241a15" strokeWidth="2.8" />
        <circle cx="42.5" cy="42" r="2.1" fill={ink} stroke="none" />
        <circle cx="53.5" cy="42" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'cossack' && <>
        <circle cx="48" cy="45" r="13.5" fill="#f0bd95" />
        <rect x="30" y="14" width="36" height="23" rx="6" fill="#3a2e28" />
        <path d="M35 16 H61 L58 21 H38 Z" fill={c} />
        <path d="M37 49 Q43 44 48 48 Q53 44 59 49" fill="none" stroke="#3a281e" strokeWidth="3.4" />
        <circle cx="43" cy="43" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'maori' && <>
        <circle cx="48" cy="42" r="14.5" fill="#ad774e" />
        <circle cx="48" cy="22" r="6" fill="#211a16" />
        <path d="M44 18 L39 7 M52 18 L57 7" stroke="#f5f0e6" strokeWidth="3" />
        <path d="M37 40 Q42 37 46 40 M50 40 Q54 37 59 40 M40 48 Q48 53 56 48" fill="none" stroke={ink} strokeWidth="2.2" />
        <circle cx="42.5" cy="41" r="2.1" fill="#ffffff" stroke="none" />
        <circle cx="53.5" cy="41" r="2.1" fill="#ffffff" stroke="none" />
        <circle cx="42.5" cy="41" r="1.2" fill={ink} stroke="none" />
        <circle cx="53.5" cy="41" r="1.2" fill={ink} stroke="none" />
      </>}

      {type === 'shaolin' && <>
        <circle cx="48" cy="40" r="15" fill="#e6b685" />
        <circle cx="43" cy="28" r="1.4" fill="#8c5634" stroke="none" />
        <circle cx="48" cy="28" r="1.4" fill="#8c5634" stroke="none" />
        <circle cx="53" cy="28" r="1.4" fill="#8c5634" stroke="none" />
        <circle cx="42.5" cy="39" r="2.1" fill={ink} stroke="none" />
        <circle cx="53.5" cy="39" r="2.1" fill={ink} stroke="none" />
        <path d="M34 56 Q48 64 62 56" fill="none" stroke="#523018" strokeWidth="5" strokeDasharray="3 3" />
        <path d="M77 74 V14" stroke="#85522c" strokeWidth="4.4" />
      </>}

      {type === 'landsknecht' && <>
        <circle cx="48" cy="44" r="13.5" fill="#f0bd95" />
        <ellipse cx="48" cy="28" rx="28" ry="10" fill={c} />
        <path d="M22 25 Q12 8 36 16 M64 20 Q80 4 74 26" fill="none" stroke="#f7f4ec" strokeWidth="5" />
        <circle cx="43" cy="43" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={ink} stroke="none" />
        <path d="M78 72 V10" stroke="#dfe9f5" strokeWidth="4" />
      </>}

      {type === 'terracotta' && <>
        <circle cx="48" cy="41" r="14.5" fill="#ba8d6e" />
        <rect x="42" y="16" width="12" height="11" rx="3" fill="#9c7256" />
        <path d="M35 30 H61" stroke="#7d5942" strokeWidth="3.5" />
        <path d="M39 48 Q48 45 57 48" fill="none" stroke="#7d5942" strokeWidth="3" />
        <circle cx="43" cy="40" r="2" fill="#4f3728" stroke="none" />
        <circle cx="53" cy="40" r="2" fill="#4f3728" stroke="none" />
      </>}

      {type === 'phalanx' && <>
        <circle cx="48" cy="44" r="13.5" fill="#f0bd95" />
        <path d="M31 44 Q30 16 52 10 L58 26 L65 44 Z" fill="#c89a42" />
        <path d="M34 38 L39 54 M62 38 L57 54" stroke="#8f6b24" strokeWidth="4" />
        <circle cx="43" cy="42" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="42" r="2.1" fill={ink} stroke="none" />
        <path d="M76 74 V8" stroke="#7d5230" strokeWidth="3.8" />
        <path d="M76 6 L72 16 H80 Z" fill="#dfe9f5" />
      </>}

      {type === 'dacian' && <>
        <circle cx="48" cy="44" r="14" fill="#f0bd95" />
        <path d="M32 36 Q34 12 56 14 L52 36 Z" fill="#c43232" />
        <path d="M35 50 Q48 64 61 50" fill="#6e472a" />
        <circle cx="43" cy="42" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="42" r="2.1" fill={ink} stroke="none" />
        <path d="M72 72 L78 24 Q70 10 56 16" fill="none" stroke="#dfe9f5" strokeWidth="4.4" />
      </>}

      {type === 'varangian' && <>
        <circle cx="48" cy="44" r="13.5" fill="#f0bd95" />
        <path d="M30 38 L48 12 L66 38 Z" fill="#e6c04d" />
        <path d="M48 12 V42" stroke="#c89828" strokeWidth="4" />
        <path d="M36 52 Q48 64 60 52" fill="#9a5422" />
        <circle cx="43" cy="43" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={ink} stroke="none" />
        <path d="M75 72 V18" stroke="#6b4426" strokeWidth="4" />
        <path d="M75 18 Q88 14 86 34 Q78 28 75 28 Z" fill="#dfe9f5" />
      </>}

      {type === 'iberian' && <>
        <circle cx="48" cy="44" r="14" fill="#d49e6b" />
        <path d="M32 36 Q48 12 64 36 Z" fill="#c89a42" />
        <path d="M48 12 Q64 8 72 24" fill="none" stroke="#b82828" strokeWidth="6" />
        <circle cx="43" cy="43" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={ink} stroke="none" />
        <path d="M74 68 Q82 40 70 20" fill="none" stroke="#dfe9f5" strokeWidth="4.6" />
      </>}

      {type === 'kushite' && <>
        <circle cx="48" cy="44" r="14.5" fill="#6b432c" />
        <rect x="33" y="29" width="30" height="6" rx="2" fill="#ffc938" />
        <path d="M48 28 Q52 8 60 12 Q54 24 48 28 Z" fill="#f7f4ec" />
        <circle cx="43" cy="43" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={ink} stroke="none" />
        <path d="M22 14 Q8 42 22 72" fill="none" stroke="#7d5230" strokeWidth="4" />
      </>}

      {type === 'kalari' && <>
        <circle cx="48" cy="44" r="14" fill="#b87e4c" />
        <circle cx="48" cy="22" r="7" fill="#1f1916" />
        <rect x="33" y="30" width="30" height="5" fill="#c82a2a" />
        <circle cx="48" cy="39" r="2" fill="#e02828" stroke="none" />
        <circle cx="43" cy="43" r="2" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2" fill={ink} stroke="none" />
        <path d="M74 68 Q86 48 68 32 Q84 18 72 10" fill="none" stroke="#e4edf7" strokeWidth="2.8" />
      </>}

      {type === 'scythian' && <>
        <circle cx="48" cy="45" r="13.5" fill="#f0bd95" />
        <path d="M31 40 Q36 12 46 8 Q58 20 65 40 Z" fill="#267a7e" />
        <rect x="32" y="34" width="32" height="5" fill="#ffc938" />
        <circle cx="43" cy="44" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="44" r="2.1" fill={ink} stroke="none" />
        <path d="M74 72 V24" stroke="#6b4426" strokeWidth="3.8" />
        <path d="M74 26 L86 22 L84 36 Z" fill="#c89a42" />
      </>}

      {type === 'assyrian' && <>
        <circle cx="48" cy="43" r="14" fill="#d49e6b" />
        <path d="M31 36 L48 8 L65 36 Z" fill="#c89a42" />
        <rect x="35" y="50" width="26" height="16" rx="2" fill="#1f1b1a" />
        <circle cx="43" cy="42" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="42" r="2.1" fill={ink} stroke="none" />
        <path d="M76 72 V28" stroke="#6b4426" strokeWidth="4" />
        <circle cx="76" cy="24" r="8" fill="#c89a42" />
      </>}

      {type === 'cataphract' && <>
        <path d="M29 48 L32 22 Q48 10 64 22 L67 48 Q48 64 29 48 Z" fill="#c89a42" />
        <rect x="36" y="38" width="9" height="4" fill={ink} stroke="none" />
        <rect x="51" y="38" width="9" height="4" fill={ink} stroke="none" />
        <path d="M48 14 V6" stroke={c} strokeWidth="6" />
        <path d="M77 74 V8" stroke="#7d5230" strokeWidth="4" />
      </>}

      {type === 'celtic' && <>
        <circle cx="48" cy="44" r="14" fill="#f0bd95" />
        <path d="M32 36 Q48 14 64 36 Z" fill="#c89a42" />
        <path d="M33 28 Q16 14 22 6 M63 28 Q80 14 74 6" fill="none" stroke="#f7f4ec" strokeWidth="5" />
        <path d="M37 49 Q48 46 59 49" fill="none" stroke="#c45a22" strokeWidth="4.5" />
        <circle cx="43" cy="42" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="42" r="2.1" fill={ink} stroke="none" />
      </>}

      {type === 'gurkha' && <>
        <circle cx="48" cy="46" r="13.5" fill="#e6b685" />
        <ellipse cx="48" cy="30" rx="26" ry="8" fill="#626b42" transform="rotate(-10 48 30)" />
        <rect x="34" y="18" width="28" height="14" rx="4" fill="#626b42" />
        <circle cx="43" cy="45" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="45" r="2.1" fill={ink} stroke="none" />
        <path d="M72 68 Q82 48 74 30" fill="none" stroke="#dfe9f5" strokeWidth="4.5" />
      </>}

      {type === 'carthaginian' && <>
        <circle cx="48" cy="44" r="13.5" fill="#d49e6b" />
        <path d="M31 38 Q48 14 65 38 Z" fill="#c89a42" />
        <path d="M48 14 Q36 4 28 24" fill="none" stroke="#6e2b9e" strokeWidth="6" />
        <circle cx="43" cy="43" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={ink} stroke="none" />
        <path d="M72 70 Q84 44 74 22" fill="none" stroke="#dfe9f5" strokeWidth="4.5" />
      </>}

      {(type === 'caveman' || type === 'neanderthal' || type === 'boneArcher' || type === 'slinger'
        || type === 'jungleHunter' || type === 'masai' || type === 'apache' || type === 'amazon'
        || type === 'assassin' || type === 'ronin' || type === 'plagueDoctor' || type === 'pict'
        || type === 'bear' || type === 'lion' || type === 'sabertooth' || type === 'direWolf'
        || type === 'boomerang' || type === 'thief' || type === 'flamethrower' || type === 'medic'
        || type === 'golem' || type === 'titan' || type === 'anubis' || type === 'wukong'
        || type === 'thor' || type === 'garuda' || type === 'medusa' || type === 'oni'
        || type === 'trebuchet' || type === 'hwacha' || type === 'organGun'
        || type === 'bombard' || type === 'batteringRam' || type === 'greekFire'
        || type === 'siegeTower' || type === 'nestOfBees' || type === 'mortar') && <>
        <ellipse cx="48" cy="44" rx="16" ry="15" fill={type === 'bear' ? '#5c3c24' : type === 'lion' ? '#b88238' : type === 'sabertooth' ? '#a87842' : type === 'direWolf' ? '#626872' : '#d8a472'} />
        <circle cx="43" cy="43" r="2.1" fill={type === 'bear' || type === 'lion' || type === 'sabertooth' || type === 'direWolf' ? '#ffd24d' : ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={type === 'bear' || type === 'lion' || type === 'sabertooth' || type === 'direWolf' ? '#ffd24d' : ink} stroke="none" />
        {type === 'plagueDoctor' && <path d="M48 40 L74 52 L48 48 Z" fill="#f2ead8" />}
        {type === 'ronin' && <path d="M16 32 L48 14 L80 32 Z" fill="#d4a955" />}
        {type === 'assassin' && <path d="M28 40 L48 12 L68 40 Z" fill="#f2ead8" />}
      </>}

      {type === 'napoleonic' && <>
        <circle cx="48" cy="46" r="12.5" fill="#f0bd95" />
        <rect x="30" y="9" width="36" height="31" rx="10" fill="#1e1a18" />
        <rect x="39" y="25" width="18" height="12" rx="3" fill="#ffd23f" />
        <path d="M30 16 L24 38" stroke={c} strokeWidth="5" />
        <circle cx="43" cy="45" r="2" fill={ink} stroke="none" />
        <circle cx="53" cy="45" r="2" fill={ink} stroke="none" />
      </>}

      {type === 'grenadier' && <>
        <circle cx="48" cy="46" r="12.5" fill="#f0bd95" />
        <path d="M33 36 L38 14 L48 9 L58 14 L63 36 Z" fill="#ffd23f" />
        <circle cx="48" cy="27" r="5" fill="#ff5a14" stroke="none" />
        <circle cx="48" cy="26" r="2.6" fill="#ffe663" stroke="none" />
        <circle cx="43" cy="45" r="2" fill={ink} stroke="none" />
        <circle cx="53" cy="45" r="2" fill={ink} stroke="none" />
        <circle cx="76" cy="52" r="9" fill="#1f232b" />
        <circle cx="76" cy="40" r="5" fill="#ff741c" stroke="none" />
      </>}

      {type === 'usMarine' && <>
        <circle cx="48" cy="43" r="14" fill="#f3c19d" />
        <path d="M27 38 Q27 17 48 17 Q69 17 69 38 Z" fill="#556442" />
        <path d="M29 29 Q48 25 67 29" fill="none" stroke="#303b25" strokeWidth="2.8" />
        <circle cx="43" cy="43" r="2.1" fill={ink} stroke="none" />
        <circle cx="53" cy="43" r="2.1" fill={ink} stroke="none" />
        <rect x="38" y="56" width="20" height="5" fill={c} />
      </>}
    </svg>
  </span>;
}

function LivePortrait({ type, team }: { type: UnitType; team: Team }) {
  const [url, setUrl] = useState<string | null>(() => getCachedPortrait(type, team));
  useEffect(() => {
    const cached = getCachedPortrait(type, team);
    setUrl(cached);
    if (cached) return;
    return requestPortrait(type, team, next => setUrl(next));
  }, [type, team]);
  if (url) {
    return <img className="portrait portrait-3d" src={url} alt="" aria-hidden="true" draggable={false} />;
  }
  return <CustomPortrait type={type} team={team} />;
}

export function Portrait({ type, team }: { type: UnitType; team: Team }) {
  const i = (CLASSIC_UNITS as readonly string[]).indexOf(type);
  if (i === -1) return <LivePortrait type={type} team={team} />;
  return <span className={`portrait ${team}`} aria-hidden="true" style={{ backgroundPosition: `${i % 3 * 50}% ${Math.floor(i / 3) * 25}%` }} />;
}

export function Helm() {
  return <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
    <path d="M4 14C4 7 8 3 14 2l1 8 2-8c7 1 11 6 11 12l-12-3-12 3ZM4 16l10-2v12l-3 3-6-4-1-9Zm2 1 1 3 5 1v-3l-6-1Zm22-1-10-2v12l3 3 6-4Zm-2 1-1 3-5 1v-3Z" fillRule="evenodd" />
    <path d="m14 5 4 1-1 19-1 3-1-3Z" />
  </svg>;
}

export function Flag({ team }: { team: Team }) {
  const blue = team === 'blue';
  return <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <g transform="rotate(-9 16 16)">
      <path d="M6 29V5" stroke="#edf6ff" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M8 6C17 0 19 11 30 6l-1 15c-9 5-13-6-21 0Z" fill={blue ? '#288bff' : '#ff4543'} />
      <path d="M8 15c6-4 9 2 14 1 4 0 5-4 7-6v11c-9 5-13-6-21 0Z" fill={blue ? '#2452de' : '#be1e3d'} />
      <path d="M9 7c7-4 11 4 19 1" stroke={blue ? '#95dbff' : '#ffb38c'} strokeWidth="2.5" strokeLinecap="round" />
      <circle fill="#ffd55c" cx="6" cy="4" r="2.5" />
    </g>
  </svg>;
}

export function VitalIcon({ kind }: { kind: 'hp' | 'energy' }) {
  if (kind === 'hp') return <svg aria-label="Health" viewBox="0 0 28 26" fill="none">
    <path d="M14 24 3 14C-4 5 7-3 14 5c7-8 18 0 11 9Z" fill="#fa3e4f" />
    <path d="m3 14 11 6 10-5-10 9Z" fill="#be2540" />
    <path d="M5 10Q4 5 10 6" stroke="#ffd7cb" strokeWidth="2.5" strokeLinecap="round" />
  </svg>;
  return <Zap aria-label="Stamina" fill="#ffce31" color="#ffdd5c" size={24} strokeWidth={2.5} />;
}

export function PoseArt({ clip }: { clip: Clip }) {
  if (clip === 'block') return <Shield strokeWidth={2.6} fill="currentColor" />;
  if (clip === 'attack') return <Swords strokeWidth={2.7} />;
  if (clip === 'die') return <Skull strokeWidth={2.65} />;
  if (clip === 'hit') return <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path fillRule="evenodd" d="m4 2 6 4 2-6 3 6 7-4-3 8 5 2-6 2 3 8-7-4-2 6-3-6-7 3 4-7-6-3 7-1Zm5 6 1 4-3 1 4 1 1 3 1-3 4 1-3-3 2-3-4 2Z" /></svg>;
  const path = {
    idle: 'M9 22l2-8V8h2v6l2 8M6 14l2-6h8l2 6',
    walk: 'm5 14 3-4 5-2-2 6-5 8m5-8 4 2 1 6M13 8l3 4 3 1',
    run: 'm4 10 4-4 6 2-5 6 6 2 2 6M14 8l3 4 4-3M9 14l-4 5-4-1',
    cheer: 'M9 22l2-8V9h2v5l2 8M3 3l3 5 6 2 6-2 3-5',
  }[clip];
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <circle cx={clip === 'run' ? 16 : clip === 'walk' ? 14 : 12} cy="3.4" r="2.73" />
    <path d={path} fill="none" stroke="currentColor" strokeWidth="2.9" strokeLinejoin="round" strokeLinecap="round" />
  </svg>;
}

export function ToolArt({ kind }: { kind: Tool }) {
  return <svg viewBox="0 0 44 44" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === 'wound' && <g transform="rotate(43 22 22)" stroke="#192c45" strokeWidth="1.9">
      <path fill="#dffaff" d="M17 29V6l5-10 5 10v23Z" />
      <path fill="#81a5ce" d="M22 1v26h4V6Z" stroke="none" />
      <path d="M19 30h6v14h-6z" fill="#9c4835" />
      <path d="M12 28h20l1 5-11-1-11 1zM18 41h8v5h-8Z" fill="#ffc535" />
      <circle cx="22" cy="30" r="3" fill="#ffdf6f" />
    </g>}
    {kind === 'sever' && <g transform="rotate(37 22 22)" stroke="#14243d" strokeWidth="2">
      <path fill="#a24c2f" d="M17 2h5v42h-5z" />
      <path fill="#e2f2ff" d="M20 8q8-1 15-6 8 12 2 24-8-8-17-9Z" />
      <path fill="#869dc1" stroke="none" d="M23 9l9-4q5 9 2 17l-11-6Z" />
      <path fill="#647ea2" d="M11 7h10v10H11Z" />
      <path fill="#ffc148" d="M16 5h7v13h-7ZM16 39h7v5h-7Z" />
    </g>}
    {kind === 'kick' && <g transform="rotate(25 22 22)" stroke="#14243d" strokeWidth="2">
      <path fill="#b76134" d="M11 6h18l-3 16 10 5 3 7H9l3-12Z" />
      <path fill="#803925" stroke="none" d="m12 10 5 6-2 12 22 3v3H10Z" />
      <path fill="#ffb936" d="M8 4h23v8H9Z" />
      <path fill="#532c25" d="M9 32h30v5H18l-1-1-1 1H9Z" />
      <path d="m19 18 6 1m-7 4 6 1" stroke="#ffc885" strokeWidth="2.8" />
    </g>}
    {kind === 'arrow' && <g transform="rotate(46 22 22)">
      <path stroke="#e5e8ef" strokeWidth="1.9" d="M4 17 22 32 40 17" fill="none" />
      <path stroke="#602e21" strokeWidth="6" d="M4 17Q22 3 40 17" fill="none" />
      <path stroke="#ef9e3b" strokeWidth="3.3" d="M4 16Q22 2 40 16" fill="none" />
      <path stroke="#fde6ab" strokeWidth="3.6" d="M22 6v27" />
      <path fill="#def8ff" d="m22-3 6 11H16Z" /><path fill="#83aacf" d="M22-2v10h6Z" />
      <path fill="#ff5b48" d="M22 26l5 5v9l-5-6-5 6v-9Z" />
    </g>}
  </svg>;
}