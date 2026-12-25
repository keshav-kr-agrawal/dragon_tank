import React from 'react'
import type { Decision } from './types'

export type Mood = 'neutral' | 'thinking' | 'hard' | 'pleased'

export const VOTE_MOOD: Record<Decision, Mood> = { in: 'pleased', in_if: 'neutral', out: 'hard' }

interface Look {
  skin: string
  shade: string
  belly: string
  horn: string
  horns: string // right-hand side; mirrored for the left
  fin: string
  crest?: string
  extra?: 'headphones' | 'glasses' | 'earrings' | 'beard' | 'lashes' | 'scar'
}

// Each path is the right half of a 120 x 120 face. The left half is the mirror image.
const HORNS = {
  spear: 'M70 30 C74 18 84 8 101 3 C98 17 92 29 80 38 Z',
  stub: 'M72 28 C74 17 80 11 88 9 C91 18 89 28 83 36 Z',
  bolt: 'M70 29 L79 5 L85 17 L95 9 L84 37 Z',
  curl: 'M71 31 C74 12 98 5 107 20 C113 33 101 42 94 34 C103 33 100 21 92 23 C85 25 85 33 82 39 Z',
  elder: 'M69 29 C70 13 80 6 88 1 C87 9 88 13 98 13 C94 21 90 21 87 23 C87 30 85 34 81 38 Z',
  swept: 'M71 30 C80 14 97 12 113 17 C104 21 97 29 84 38 Z'
}
const FINS = {
  spiky: 'M91 48 L114 38 L107 53 L118 60 L105 66 L110 79 L90 72 Z',
  round: 'M91 48 C101 37 115 39 116 51 C116 58 111 59 109 61 C114 68 109 78 99 76 C94 75 91 73 89 70 Z',
  leaf: 'M91 50 C100 40 112 37 119 39 C118 54 109 68 90 71 Z'
}

const LOOKS: Record<string, Look> = {
  roaster: { skin: '#E8672F', shade: '#B94516', belly: '#FFD9A8', horn: '#CDAE7C', horns: HORNS.spear, fin: FINS.spiky, extra: 'scar' },
  marketing: { skin: '#4A94DB', shade: '#2468A8', belly: '#D3ECFF', horn: '#D8A93F', horns: HORNS.stub, fin: FINS.round, extra: 'headphones' },
  tech: { skin: '#45AD78', shade: '#22774B', belly: '#D9F7DE', horn: '#CDAE7C', horns: HORNS.bolt, fin: FINS.leaf, extra: 'glasses' },
  operator: { skin: '#7C8DA3', shade: '#52637A', belly: '#E3E9F0', horn: '#D8A93F', horns: HORNS.curl, fin: FINS.leaf, extra: 'earrings' },
  strategist: { skin: '#EFE4CB', shade: '#C2AE84', belly: '#FFFBF0', horn: '#8C6F4A', horns: HORNS.elder, fin: FINS.spiky, extra: 'beard' },
  d2c: { skin: '#DE6488', shade: '#AE3A5F', belly: '#FFDCE7', horn: '#CDAE7C', horns: HORNS.swept, fin: FINS.round, extra: 'lashes' },
  mira: { skin: '#E3B341', shade: '#A97B14', belly: '#FFF3CF', horn: '#8C6F4A', horns: HORNS.swept, fin: FINS.leaf, extra: 'lashes' }
}

const INK = '#17191E'

// Upper eyelid for the right eye: how far it drops, and which way it tilts
const LIDS: Record<Mood, string> = {
  neutral: 'M63 42 L91 42 L91 51 Q80 47 63 53 Z',
  thinking: 'M63 42 L91 42 L90 46 Q80 43 63 50 Z',
  hard: 'M63 42 L91 42 L91 48 Q80 50 62 60 Z',
  pleased: 'M64 42 L90 42 L90 44 Q78 41 64 46 Z'
}
// The lip line. Fangs hang from it.
const MOUTHS: Record<Mood, string> = {
  neutral: 'M34 93 Q46 90 60 96 Q74 90 86 93',
  thinking: 'M36 95 Q48 92 60 95 Q74 88 87 89',
  hard: 'M34 97 Q46 88 60 94 Q74 88 86 97',
  pleased: 'M36 88 Q46 94 60 96 Q74 94 84 88 Q80 107 60 107 Q40 107 36 88 Z'
}

const Mirror = ({ children }: { children: React.ReactNode }) => (
  <>
    {children}
    <g transform="matrix(-1 0 0 1 120 0)">{children}</g>
  </>
)

export default function DragonFace({
  id, mood = 'neutral', size = 48, className
}: {
  id: string
  mood?: Mood
  size?: number | string
  className?: string
}) {
  const look = LOOKS[id] ?? LOOKS.roaster
  const lookX = mood === 'thinking' ? 4 : 0
  const lookY = mood === 'thinking' ? -4 : mood === 'hard' ? 2 : 0

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      data-dragon={id}
      aria-hidden
    >
      <Mirror>
        <path d={look.horns} fill={look.horn} />
        <path d={look.fin} fill={look.shade} />
      </Mirror>

      {/* Lower jaw, plated */}
      <path d="M31 82 C32 102 45 115 60 115 C75 115 88 102 89 82 Z" fill={look.belly} />
      <path d="M43 104 Q60 109 77 104 M50 111 Q60 113.5 70 111" stroke={look.shade} strokeOpacity="0.45" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* One skin: brow, pointed cheeks and a broad snout in a single outline */}
      <path
        d="M60 23 C78 22 93 32 95 48 C96 55 95 60 93 64 L99 74 L91 76 C93 84 92 90 87 94 Q74 90 60 97 Q46 90 33 94 C28 90 27 84 29 76 L21 74 L27 64 C25 60 24 55 25 48 C27 32 42 22 60 23 Z"
        fill={look.skin}
      />
      {/* Ridge from the forehead to the snout */}
      <path d={`M60 ${look.extra === 'headphones' ? 21 : 14} L68 29 L60 43 L52 29 Z`} fill={look.shade} />
      <path d="M60 48 L64 56 L60 64 L56 56 Z" fill={look.shade} />
      <Mirror>
        <path d="M66 78 C67 72 76 71 78 77 C75 80 70 81 66 78 Z" fill={look.shade} />
      </Mirror>

      {/* Eyes */}
      <Mirror>
        <g className="dragon-eye">
          <ellipse cx="77" cy="55" rx="12.5" ry="11.5" fill="#FFFDF0" />
        </g>
      </Mirror>
      <g className="dragon-eye">
        <ellipse cx={77 + lookX - (lookX ? 0 : 1.5)} cy={56 + lookY} rx="5" ry="7.5" fill={INK} />
        <ellipse cx={43 + lookX + (lookX ? 0 : 1.5)} cy={56 + lookY} rx="5" ry="7.5" fill={INK} />
        <circle cx={78 + lookX} cy={53 + lookY} r="1.9" fill="#fff" />
        <circle cx={46 + lookX} cy={53 + lookY} r="1.9" fill="#fff" />
      </g>
      <Mirror>
        <path d={LIDS[mood]} fill={look.skin} />
        {mood === 'hard' && <path d="M62 60 Q80 50 93 47" stroke={look.shade} strokeWidth="4" fill="none" strokeLinecap="round" />}
      </Mirror>

      {/* Mouth and fangs */}
      <path d={MOUTHS[mood]} stroke={INK} strokeWidth="3.4" fill={mood === 'pleased' ? '#7A1230' : 'none'} strokeLinecap="round" strokeLinejoin="round" />
      {mood === 'pleased' && <path d="M47 104 Q60 97 73 104 Q60 109 47 104 Z" fill="#FF6B6B" />}
      <Mirror>
        <path d="M70 93 L78 92.5 L75 101 Z" fill="#fff" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      </Mirror>

      <Extra kind={look.extra} shade={look.shade} />
    </svg>
  )
}

/** The face on a quiet round tile */
export function DragonAvatar({ id, mood, size = 44, ring }: { id: string; mood?: Mood; size?: number; ring?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-[#ECEEF2] ${ring ? 'ring-2 ring-ink ring-offset-2' : ''}`}
      style={{ width: size, height: size }}
    >
      <DragonFace id={id} mood={mood} size={Math.round(size * 0.8)} />
    </span>
  )
}

function Extra({ kind, shade }: { kind?: Look['extra']; shade: string }) {
  switch (kind) {
    case 'glasses':
      return (
        <g fill="none" stroke={INK} strokeWidth="3.6">
          <rect x="62" y="42" width="30" height="26" rx="10" />
          <rect x="28" y="42" width="30" height="26" rx="10" />
          <path d="M58 52 Q60 50 62 52" />
        </g>
      )
    case 'headphones':
      return (
        <g>
          <path d="M21 56 C17 8 103 8 99 56" fill="none" stroke="#D9433B" strokeWidth="6" strokeLinecap="round" />
          <Mirror>
            <rect x="91" y="46" width="15" height="27" rx="7.5" fill="#D9433B" stroke={INK} strokeWidth="3" />
          </Mirror>
        </g>
      )
    case 'earrings':
      return (
        <Mirror>
          <circle cx="98" cy="81" r="5" fill="#F5B41C" stroke={INK} strokeWidth="2" />
        </Mirror>
      )
    case 'beard':
      return <path d="M46 108 C48 113 51 115 53 120 L58 116 L60 120 L62 116 L67 120 C69 115 72 113 74 108 C66 113 54 113 46 108 Z" fill="#8C6F4A" />
    case 'lashes':
      return (
        <Mirror>
          <path d="M88 47 L96 42 M90 52 L99 50" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        </Mirror>
      )
    case 'scar':
      return <path d="M84 34 L90 44 M83 41 L91 37" stroke={shade} strokeWidth="3.2" strokeLinecap="round" />
    default:
      return null
  }
}
