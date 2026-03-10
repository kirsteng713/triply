import { NextRequest, NextResponse } from 'next/server'
import { readFileSync } from 'fs'
import path from 'path'
import { parse, addDays, nextFriday, startOfMonth, format, isValid } from 'date-fns'
import { Client } from '@googlemaps/google-maps-services-js'
import type { TripRequest, Traveler, Destination, VibeTag, TravelerPrice } from '@/types'

interface CityEntry {
  city: string
  state: string
  iata: string[]
  vibes: string[]
  region: string
  tier: string
}

function loadCities(): CityEntry[] {
  const filePath = path.join(process.cwd(), 'public', 'data', 'cities.json')
  return JSON.parse(readFileSync(filePath, 'utf-8'))
}

function stddev(values: number[]): number {
  if (values.length <= 1) return 0
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
  return Math.sqrt(variance)
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length
}

function compatibilityScore(times: number[]): number {
  if (times.length === 0) return 0.8
  if (times.length === 1) return 1.0
  const m = mean(times)
  if (m === 0) return 1.0
  return Math.max(0, 1 - stddev(times) / m)
}

function vibeScore(cityVibes: string[], requested: VibeTag[]): number {
  if (requested.length === 0) return 0.5
  const matched = requested.filter((v) => cityVibes.includes(v))
  return matched.length / requested.length
}

/** Format an ISO date string as "June 14 2025" for Google's NLP query parser. */
function humanDate(isoDate: string): string {
  const d = parse(isoDate, 'yyyy-MM-dd', new Date())
  return isValid(d) ? format(d, 'MMMM d yyyy') : isoDate
}

/**
 * Resolve concrete departure / return dates from the TripRequest.
 * Returns ISO strings or undefined when no dates were supplied.
 */
function resolveDates(body: TripRequest): { departureDate?: string; returnDate?: string } {
  if (body.dateMode === 'specific' && body.startDate) {
    return { departureDate: body.startDate, returnDate: body.endDate }
  }
  if (body.dateMode === 'rough' && body.roughMonth) {
    const monthStart = parse(body.roughMonth + '-01', 'yyyy-MM-dd', new Date())
    const departureDate = format(nextFriday(monthStart), 'yyyy-MM-dd')
    const nights =
      body.roughLength === 'weekend' ? 2
      : body.roughLength === '3-4' ? 3
      : body.roughLength === '5-7' ? 5
      : 7
    const returnDate = format(
      addDays(parse(departureDate, 'yyyy-MM-dd', new Date()), nights),
      'yyyy-MM-dd'
    )
    return { departureDate, returnDate }
  }
  return {}
}

/** Build a Google Flights deep-link with natural-language dates and IATA codes. */
function buildFlightsLink(
  originIata: string,
  originCity: string,
  destIata: string,
  departureDate?: string,
  returnDate?: string
): string {
  const origin = originIata || originCity
  const dest = destIata
  let q = `flights from ${origin} to ${dest}`
  if (departureDate) {
    q += ` ${humanDate(departureDate)}`
    if (returnDate) q += ` returning ${humanDate(returnDate)}`
  }
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`
}

function generateWhyText(city: CityEntry, vibeMatches: VibeTag[], compatibility: number): string {
  const pct = Math.round(compatibility * 100)
  const vibeStr =
    vibeMatches.length > 0
      ? vibeMatches.slice(0, 2).join(' and ')
      : 'diverse activities'
  return `${city.city} scores ${pct}% on travel compatibility and is well-known for its ${vibeStr} scene — a great pick for the whole group.`
}

function buildMockFlightPrices(
  travelers: Traveler[],
  destination: CityEntry,
  departureDate?: string,
  returnDate?: string
): TravelerPrice[] {
  return travelers
    .filter((t) => t.travelMode !== 'drive')
    .map((t) => {
      const min = 120 + Math.floor(Math.random() * 200)
      const max = min + 80 + Math.floor(Math.random() * 200)
      const iata = destination.iata[0]
      return {
        travelerId: t.id,
        minPrice: min,
        maxPrice: max,
        nonstopAvailable: Math.random() > 0.4,
        flightLink: buildFlightsLink(t.origin.iata, t.origin.city, iata, departureDate, returnDate),
      }
    })
}

const MOCK_DESTINATIONS: Destination[] = [
  {
    city: 'Nashville',
    state: 'TN',
    iata: ['BNA'],
    score: 92,
    vibeMatch: ['nightlife', 'food', 'arts'],
    flightPrices: [],
    whyThisCity:
      'Nashville sits at roughly equal travel distance from all travelers (92% compatibility score) and is well-known for its nightlife and food scene — a great pick for the whole group.',
  },
  {
    city: 'Chicago',
    state: 'IL',
    iata: ['ORD', 'MDW'],
    score: 87,
    vibeMatch: ['city', 'food', 'arts'],
    flightPrices: [],
    whyThisCity:
      'Chicago sits at roughly equal travel distance from all travelers (87% compatibility score) and is well-known for its city and food scene — a great pick for the whole group.',
  },
  {
    city: 'Austin',
    state: 'TX',
    iata: ['AUS'],
    score: 84,
    vibeMatch: ['nightlife', 'food', 'entertainment'],
    flightPrices: [],
    whyThisCity:
      'Austin sits at roughly equal travel distance from all travelers (84% compatibility score) and is well-known for its nightlife and entertainment scene — a great pick for the whole group.',
  },
  {
    city: 'Denver',
    state: 'CO',
    iata: ['DEN'],
    score: 78,
    vibeMatch: ['outdoors', 'food'],
    flightPrices: [],
    whyThisCity:
      'Denver sits at roughly equal travel distance from all travelers (78% compatibility score) and is well-known for its outdoors and food scene — a great pick for the whole group.',
  },
  {
    city: 'New Orleans',
    state: 'LA',
    iata: ['MSY'],
    score: 74,
    vibeMatch: ['nightlife', 'food', 'arts'],
    flightPrices: [],
    whyThisCity:
      'New Orleans sits at roughly equal travel distance from all travelers (74% compatibility score) and is well-known for its nightlife and arts scene — a great pick for the whole group.',
  },
]

export async function POST(req: NextRequest) {
  try {
    const body: TripRequest = await req.json()
    const { travelers, vibes } = body

    const googleMapsKey = process.env.GOOGLE_MAPS_API_KEY
    const amadeusId = process.env.AMADEUS_CLIENT_ID

    const allCities = loadCities()

    // Vibe filter — keep cities with any overlap
    const vibeFiltered =
      vibes.length === 0
        ? allCities
        : allCities.filter((c) => vibes.some((v) => c.vibes.includes(v)))

    // Pre-filter to top 20 by vibe match count (quota management)
    const ranked = vibeFiltered
      .map((c) => ({
        city: c,
        vibeMatchCount: vibes.filter((v) => c.vibes.includes(v)).length,
      }))
      .sort((a, b) => b.vibeMatchCount - a.vibeMatchCount)
      .slice(0, 20)
      .map((r) => r.city)

    const driverTravelers = travelers.filter(
      (t) => t.travelMode === 'drive' || t.travelMode === 'either'
    )

    const mapsClient = new Client({})

    const scored: Array<{
      city: CityEntry
      score: number
      compatibility: number
      vibeMatches: VibeTag[]
      driveTimes: Record<string, number>
    }> = []

    for (const city of ranked) {
      let compatibility = 0.8
      const driveTimes: Record<string, number> = {}

      // Distance Matrix for drive travelers (only when API key is available)
      if (googleMapsKey && driverTravelers.length > 0) {
        try {
          const origins = driverTravelers
            .filter((t) => t.origin.city)
            .map((t) => t.origin.city)

          if (origins.length > 0) {
            const result = await mapsClient.distancematrix({
              params: {
                origins,
                destinations: [`${city.city}, ${city.state}`],
                key: googleMapsKey,
              },
            })

            const times: number[] = []
            result.data.rows.forEach((row, i) => {
              const element = row.elements[0]
              if (element.status === 'OK') {
                const mins = Math.round(element.duration.value / 60)
                const travelerId = driverTravelers[i]?.id
                if (travelerId) driveTimes[travelerId] = mins
                times.push(mins)
              }
            })

            compatibility = compatibilityScore(times)
          }
        } catch {
          // Distance Matrix failed, use default compatibility score
        }
      }

      const vibeMatches = (vibes.length > 0 ? vibes : (city.vibes as VibeTag[])).filter((v) =>
        city.vibes.includes(v)
      ) as VibeTag[]

      const vs = vibeScore(city.vibes, vibes)
      const finalScore = Math.round((0.6 * compatibility + 0.4 * vs) * 100)

      scored.push({ city, score: finalScore, compatibility, vibeMatches, driveTimes })
    }

    // Sort and take top 5
    scored.sort((a, b) => b.score - a.score)
    const top5 = scored.slice(0, 5)

    // Build Destination objects with flight prices
    const { departureDate, returnDate } = resolveDates(body)
    const results: Destination[] = top5.map(({ city, score, compatibility, vibeMatches, driveTimes }) => {
      const flightPrices = buildMockFlightPrices(travelers, city, departureDate, returnDate)

      // Attach real drive times to drive travelers
      const driverPrices: TravelerPrice[] = travelers
        .filter((t) => t.travelMode === 'drive')
        .map((t) => ({
          travelerId: t.id,
          minPrice: 0,
          maxPrice: 0,
          nonstopAvailable: false,
          flightLink: '',
        }))

      // If Amadeus available, we'd call here. For now use mock.
      void amadeusId

      const allPrices = [...flightPrices, ...driverPrices]

      // Compute drive time: average of all driver times in minutes
      const driverTimes = Object.values(driveTimes)
      const avgDriveTime =
        driverTimes.length > 0
          ? Math.round(driverTimes.reduce((a, b) => a + b, 0) / driverTimes.length)
          : undefined

      return {
        city: city.city,
        state: city.state,
        iata: city.iata,
        score,
        vibeMatch: vibeMatches,
        flightPrices: allPrices,
        driveTime: avgDriveTime,
        whyThisCity: generateWhyText(city, vibeMatches, compatibility),
      }
    })

    return NextResponse.json(results)
  } catch (err) {
    console.error('/api/recommend error:', err)
    return NextResponse.json(
      { error: 'Failed to find destinations. Please try again.' },
      { status: 500 }
    )
  }
}
