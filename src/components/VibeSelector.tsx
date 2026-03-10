'use client'
import { useState } from 'react'
import {
  Music,
  TreePine,
  MapPin,
  Building2,
  UtensilsCrossed,
  Palette,
  Ticket,
  Waves,
  type LucideIcon,
} from 'lucide-react'
import type { VibeTag } from '@/types'

const VIBE_CONFIG: Record<VibeTag, { label: string; Icon: LucideIcon }> = {
  nightlife:     { label: 'Nightlife',      Icon: Music },
  outdoors:      { label: 'Outdoors',       Icon: TreePine },
  seclusion:     { label: 'Seclusion',      Icon: MapPin },
  city:          { label: 'City Life',      Icon: Building2 },
  food:          { label: 'Food Scene',     Icon: UtensilsCrossed },
  arts:          { label: 'Arts & Culture', Icon: Palette },
  entertainment: { label: 'Entertainment',  Icon: Ticket },
  beach:         { label: 'Beach',          Icon: Waves },
}

const ALL_VIBES = Object.keys(VIBE_CONFIG) as VibeTag[]

interface VibeSelectorProps {
  selected: VibeTag[]
  onSelect: (vibes: VibeTag[]) => void
}

export default function VibeSelector({ selected, onSelect }: VibeSelectorProps) {
  const [shakingVibe, setShakingVibe] = useState<VibeTag | null>(null)

  const handleClick = (vibe: VibeTag) => {
    if (selected.includes(vibe)) {
      onSelect(selected.filter((v) => v !== vibe))
    } else if (selected.length >= 3) {
      setShakingVibe(vibe)
      setTimeout(() => setShakingVibe(null), 400)
    } else {
      onSelect([...selected, vibe])
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
      {selected.length > 0 && (
        <p className="text-xs text-gray-400 mb-3">
          {selected.length}/3 selected — pick up to 3 vibes
        </p>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {ALL_VIBES.map((vibe) => {
          const { label, Icon } = VIBE_CONFIG[vibe]
          const isActive = selected.includes(vibe)
          return (
            <button
              key={vibe}
              type="button"
              onClick={() => handleClick(vibe)}
              className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-lg border text-xs font-medium transition-all ${
                isActive
                  ? 'bg-navy text-white border-navy'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-navy/40 hover:bg-navy/5'
              } ${shakingVibe === vibe ? 'animate-shake' : ''}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
