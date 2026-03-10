'use client'
import { useRef, useEffect, useState, useCallback } from 'react'
import { X } from 'lucide-react'
import type { Traveler } from '@/types'
import { lookupIata, searchCities, type CitySuggestion } from '@/utils/cityLookup'

// On-brand accent palette cycling across traveler cards
const ACCENT_COLORS = ['#CF633A', '#947FCC', '#377890', '#E8943A', '#7CB9CC', '#C85494']

interface TravelerCardProps {
  traveler: Traveler
  accentIndex: number
  showRemove: boolean
  onUpdate: (patch: Partial<Traveler>) => void
  onRemove: () => void
}

export default function TravelerCard({
  traveler,
  accentIndex,
  showRemove,
  onUpdate,
  onRemove,
}: TravelerCardProps) {
  const accent = ACCENT_COLORS[accentIndex % ACCENT_COLORS.length]
  const inputRef = useRef<HTMLInputElement>(null)
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const [suggestions, setSuggestions] = useState<CitySuggestion[]>([])
  const [showDropdown, setShowDropdown] = useState(false)

  // Use Google Places only when the API key is explicitly configured.
  // Without a key the script isn't even loaded, so we fall back to local search.
  const googleEnabled = !!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY

  // Attach Google Places Autocomplete when available
  useEffect(() => {
    if (!googleEnabled || !inputRef.current || autocompleteRef.current) return

    const autocomplete = new window.google.maps.places.Autocomplete(inputRef.current, {
      types: ['(cities)'],
    })
    autocompleteRef.current = autocomplete

    const listener = autocomplete.addListener('place_changed', () => {
      const place = autocomplete.getPlace()
      const localityComponent = place.address_components?.find(
        (c) =>
          c.types.includes('locality') ||
          c.types.includes('administrative_area_level_1')
      )
      const cityName = localityComponent?.long_name ?? place.name ?? ''
      const iata = lookupIata(cityName)
      onUpdate({ origin: { city: cityName, iata } })
      setShowDropdown(false)
    })

    return () => {
      if (window.google?.maps?.event) {
        window.google.maps.event.removeListener(listener)
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleEnabled])

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleCityInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      if (!val) {
        onUpdate({ origin: { city: '', iata: '' } })
        setSuggestions([])
        setShowDropdown(false)
        return
      }
      // Show local dropdown only when Google Places isn't handling it
      if (!googleEnabled) {
        const results = searchCities(val)
        setSuggestions(results)
        setShowDropdown(results.length > 0)
      }
    },
    [googleEnabled, onUpdate]
  )

  const selectSuggestion = (s: CitySuggestion) => {
    if (inputRef.current) inputRef.current.value = s.display
    onUpdate({ origin: { city: s.city, iata: s.iata } })
    setSuggestions([])
    setShowDropdown(false)
  }

  const modeBtn = (mode: 'drive' | 'fly' | 'either', label: string) => (
    <button
      key={mode}
      type="button"
      onClick={() => onUpdate({ travelMode: mode })}
      className={`flex-1 py-1.5 text-sm font-medium rounded transition-colors ${
        traveler.travelMode === mode
          ? 'bg-navy text-white'
          : 'bg-white text-gray-500 hover:bg-lavender/30'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div
      className="relative bg-white rounded-2xl shadow-sm p-5 border-l-4 border border-gray-100"
      style={{ borderLeftColor: accent }}
    >
      {showRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="absolute top-3 right-3 text-gray-300 hover:text-red-400 transition-colors"
          aria-label="Remove traveler"
        >
          <X size={16} />
        </button>
      )}

      <div className="space-y-4">
        {/* Name */}
        <div>
          <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
            Name
          </label>
          <input
            type="text"
            placeholder="Your name"
            value={traveler.name}
            onChange={(e) => onUpdate({ name: e.target.value })}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy/25 focus:border-navy/60 bg-gray-50/50 placeholder-gray-300"
          />
        </div>

        {/* Origin city */}
        <div className="relative">
          <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
            Flying / Driving from
          </label>
          <input
            ref={inputRef}
            type="text"
            placeholder="City, State"
            defaultValue={traveler.origin.city}
            onChange={handleCityInput}
            onFocus={() => {
              if (!googleEnabled && suggestions.length > 0) setShowDropdown(true)
            }}
            autoComplete="off"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy/25 focus:border-navy/60 bg-gray-50/50 placeholder-gray-300"
          />
          {traveler.origin.iata && (
            <p className="text-xs text-navy/60 mt-0.5 pl-1">
              ✈️ {traveler.origin.iata}
            </p>
          )}

          {/* Local city autocomplete dropdown */}
          {showDropdown && suggestions.length > 0 && (
            <div
              ref={dropdownRef}
              className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-gray-100 rounded-xl shadow-lg overflow-hidden animate-slide-in"
            >
              {suggestions.map((s) => (
                <button
                  key={s.iata}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault() // prevent input blur before click registers
                    selectSuggestion(s)
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm hover:bg-lavender/30 flex items-center justify-between group transition-colors"
                >
                  <span className="text-gray-700 font-medium">{s.city}</span>
                  <span className="text-xs text-gray-400 group-hover:text-navy transition-colors">
                    {s.state} · {s.iata}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Travel mode */}
        <div>
          <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
            How are you getting there?
          </label>
          <div className="flex border border-gray-200 rounded-xl overflow-hidden bg-gray-50/50">
            {modeBtn('drive', '🚗 Drive')}
            {modeBtn('fly', '✈️ Fly')}
            {modeBtn('either', '🔀 Either')}
          </div>
        </div>

        {/* Nonstop toggle */}
        {traveler.travelMode !== 'drive' && (
          <label className="flex items-center gap-2 cursor-pointer group">
            <input
              type="checkbox"
              checked={traveler.nonstopOnly}
              onChange={(e) => onUpdate({ nonstopOnly: e.target.checked })}
              className="w-4 h-4 rounded accent-navy"
            />
            <span className="text-sm text-gray-500 group-hover:text-gray-700 transition-colors">
              Nonstop flights only
            </span>
          </label>
        )}
      </div>
    </div>
  )
}
