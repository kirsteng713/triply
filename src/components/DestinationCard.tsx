'use client'
import { useState } from 'react'
import { ChevronDown, ChevronUp, ExternalLink, Car } from 'lucide-react'
import type { Destination, Traveler } from '@/types'

interface DestinationCardProps {
  destination: Destination
  travelers: Traveler[]
}

function formatDrive(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

export default function DestinationCard({ destination, travelers }: DestinationCardProps) {
  const [expanded, setExpanded] = useState(false)

  const groupTotal = destination.flightPrices
    .filter((p) => p.minPrice > 0)
    .reduce((sum, p) => sum + p.minPrice, 0)

  const driverTravelers = travelers.filter((t) => t.travelMode === 'drive')
  const flyingPrices = destination.flightPrices.filter((p) => p.flightLink !== '')

  return (
    <div className="relative bg-white rounded-xl shadow-md hover:shadow-lg transition-shadow duration-200 p-6 flex flex-col gap-4">
      {/* Score badge */}
      <div className="absolute top-4 right-4 bg-navy text-white text-xs font-bold px-2.5 py-1 rounded-full">
        {destination.score}% match
      </div>

      {/* City + State */}
      <div className="pr-20">
        <h3 className="text-xl font-bold text-gray-900">
          {destination.city}
        </h3>
        <p className="text-sm text-gray-500 font-medium">{destination.state}</p>
      </div>

      {/* Vibe badges */}
      {destination.vibeMatch.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {destination.vibeMatch.map((vibe) => (
            <span
              key={vibe}
              className="text-xs bg-navy/10 text-navy px-2 py-0.5 rounded-full capitalize font-medium"
            >
              {vibe}
            </span>
          ))}
        </div>
      )}

      {/* Flight prices per traveler */}
      {flyingPrices.length > 0 && (
        <div className="space-y-1.5">
          {flyingPrices.map((price) => {
            const traveler = travelers.find((t) => t.id === price.travelerId)
            if (!traveler) return null
            return (
              <div
                key={price.travelerId}
                className="flex items-center justify-between text-sm gap-2"
              >
                <span className="text-gray-700 font-medium truncate flex-1">
                  {traveler.name || 'Traveler'}
                </span>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {price.minPrice > 0 ? (
                    <span className="text-gray-600">
                      ${price.minPrice}–${price.maxPrice}
                    </span>
                  ) : (
                    <span className="text-gray-400 text-xs">Price unavailable</span>
                  )}
                  {price.nonstopAvailable && (
                    <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-medium">
                      Nonstop
                    </span>
                  )}
                  {price.flightLink && price.minPrice > 0 && (
                    <a
                      href={price.flightLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-navy hover:text-navy-dark flex items-center gap-0.5 font-medium"
                    >
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Drive time for drive travelers */}
      {driverTravelers.length > 0 && destination.driveTime && (
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Car size={14} className="flex-shrink-0" />
          <span>~{formatDrive(destination.driveTime)} drive</span>
        </div>
      )}

      <div className="h-px bg-gray-100" />

      {/* Group total */}
      {groupTotal > 0 && (
        <p className="text-sm font-semibold text-gray-800">
          Est. group flights: ~${groupTotal.toLocaleString()}
        </p>
      )}

      {/* Why this city — expandable */}
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex items-center gap-1 text-xs text-navy font-medium hover:text-navy-dark transition-colors"
      >
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        Why this city?
      </button>
      {expanded && (
        <p className="text-xs text-gray-500 italic leading-relaxed -mt-2">
          {destination.whyThisCity}
        </p>
      )}
    </div>
  )
}
