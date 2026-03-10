import { NextRequest, NextResponse } from 'next/server'
import { readFileSync } from 'fs'
import path from 'path'
import { parse, addDays, nextFriday, format, isValid, isAfter, endOfMonth } from 'date-fns'
import { Client } from '@googlemaps/google-maps-services-js'
import Amadeus from 'amadeus'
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

/** Resolve nights from roughLength */
function resolveNights(body: TripRequest): number {
  return body.roughLength === 'weekend' ? 2
    : body.roughLength === '3-4' ? 3
    : body.roughLength === '5-7' ? 5
    : 7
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
    const nights = resolveNights(body)
    const returnDate = format(
      addDays(parse(departureDate, 'yyyy-MM-dd', new Date()), nights),
      'yyyy-MM-dd'
    )
    return { departureDate, returnDate }
  }
  return {}
}

/** Get all future Fridays within a rough month (yyyy-MM). */
function getCandidateFridays(roughMonth: string): string[] {
  const monthStart = parse(roughMonth + '-01', 'yyyy-MM-dd', new Date())
  const monthEnd = endOfMonth(monthStart)
  const today = new Date()
  const fridays: string[] = []
  let friday = nextFriday(monthStart)
  while (!isAfter(friday, monthEnd)) {
    if (isAfter(friday, today)) {
      fridays.push(format(friday, 'yyyy-MM-dd'))
    }
    friday = addDays(friday, 7)
  }
  // Always return at least the first Friday (even if past) as fallback
  if (fridays.length === 0) {
    fridays.push(format(nextFriday(monthStart), 'yyyy-MM-dd'))
  }
  return fridays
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

// ─── Amadeus helpers ─────────────────────────────────────────────────────────

/** Search Amadeus for real round-trip prices on a specific date pair. */
async function searchAmadeusOffers(
  amadeus: Amadeus,
  originIata: string,
  destIata: string,
  departureDate: string,
  returnDate: string,
): Promise<{ minPrice: number; maxPrice: number; nonstopAvailable: boolean }> {
  const response = await amadeus.shopping.flightOffersSearch.get({
    originLocationCode: originIata,
    destinationLocationCode: destIata,
    departureDate,
    returnDate,
    adults: 1,
    nonStop: false,
    currencyCode: 'USD',
    max: 15,
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const offers: any[] = response.data ?? []
  if (offers.length === 0) return { minPrice: 0, maxPrice: 0, nonstopAvailable: false }

  const prices = offers
    .map((o) => parseFloat(o.price?.total ?? '0'))
    .filter((p) => p > 0)
    .sort((a, b) => a - b)

  return {
    minPrice: Math.round(prices[0] ?? 0),
    maxPrice: Math.round(prices[Math.floor(prices.length / 2)] ?? prices[0] ?? 0),
    nonstopAvailable: offers.some(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (o: any) => o.itineraries?.[0]?.segments?.length === 1
    ),
  }
}

/**
 * For rough date mode: search all Fridays in the month for a given route,
 * return the departure/return date pair with the lowest price.
 * Falls back to the first Friday if all searches fail.
 */
async function findCheapestDates(
  amadeus: Amadeus,
  originIata: string,
  destIata: string,
  roughMonth: string,
  nights: number,
): Promise<{ departureDate: string; returnDate: string }> {
  const fridays = getCandidateFridays(roughMonth)

  // Search all candidate Fridays in parallel
  const results = await Promise.allSettled(
    fridays.map(async (dep) => {
      const ret = format(addDays(parse(dep, 'yyyy-MM-dd', new Date()), nights), 'yyyy-MM-dd')
      const result = await searchAmadeusOffers(amadeus, originIata, destIata, dep, ret)
      return { departureDate: dep, returnDate: ret, minPrice: result.minPrice }
    })
  )

  const valid = results
    .filter(
      (r): r is PromiseFulfilledResult<{ departureDate: string; returnDate: string; minPrice: number }> =>
        r.status === 'fulfilled' && r.value.minPrice > 0
    )
    .map((r) => r.value)
    .sort((a, b) => a.minPrice - b.minPrice)

  if (valid.length > 0) {
    return { departureDate: valid[0].departureDate, returnDate: valid[0].returnDate }
  }

  // All searches failed — fall back to first Friday
  const dep = fridays[0]
  return {
    departureDate: dep,
    returnDate: format(addDays(parse(dep, 'yyyy-MM-dd', new Date()), nights), 'yyyy-MM-dd'),
  }
}

// ─── Mock price helpers ───────────────────────────────────────────────────────

/** Hawaii airport IATA codes */
const HAWAII_IATA = new Set(['HNL', 'OGG', 'KOA', 'LIH', 'ITO'])

/** Known international origin airports that mean cross-ocean travel */
const INTL_IATA = new Set([
  'LHR','LGW','CDG','ORY','AMS','NRT','HND','FCO','BCN','LIS',
  'DUB','PRG','BUD','KEF','MEX','CUN','SJO','CTG','NAS','MDE',
  'BZE','YYZ','YUL','ATH','ZRH','FRA','MAD','VIE','ARN',
])

/**
 * Distance-aware mock price estimate.
 * Uses the destination's region and IATA to bucket pricing realistically.
 */
function estimateMockPrice(
  originIata: string,
  destIata: string,
  destRegion: string,
): { min: number; max: number } {
  const r = () => Math.random()

  // Origin is international airport (e.g. London) → long-haul pricing
  const originIsIntl = INTL_IATA.has(originIata)

  if (HAWAII_IATA.has(destIata)) {
    // Mainland → Hawaii or any → Hawaii
    return {
      min: Math.round(450 + r() * 500),
      max: Math.round(800 + r() * 700),
    }
  }

  if (destRegion === 'international' || originIsIntl) {
    // Cross-border / transatlantic / transpacific
    return {
      min: Math.round(500 + r() * 700),
      max: Math.round(900 + r() * 900),
    }
  }

  // Domestic US
  return {
    min: Math.round(120 + r() * 230),
    max: Math.round(250 + r() * 280),
  }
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
      const { min, max } = estimateMockPrice(t.origin.iata, destination.iata[0], destination.region)
      return {
        travelerId: t.id,
        minPrice: min,
        maxPrice: max,
        nonstopAvailable: Math.random() > 0.4,
        flightLink: buildFlightsLink(t.origin.iata, t.origin.city, destination.iata[0], departureDate, returnDate),
      }
    })
}

// ─── Main handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const body: TripRequest = await req.json()
    const { travelers, vibes } = body

    const googleMapsKey = process.env.GOOGLE_MAPS_API_KEY
    const amadeusId = process.env.AMADEUS_CLIENT_ID
    const amadeusSecret = process.env.AMADEUS_CLIENT_SECRET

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

    // ── Resolve dates ─────────────────────────────────────────────────────────
    const flyingTravelers = travelers.filter((t) => t.travelMode !== 'drive')
    let { departureDate, returnDate } = resolveDates(body)

    // ── Amadeus: find cheapest dates for rough mode, then fetch real prices ───
    const amadeus =
      amadeusId && amadeusSecret
        ? new Amadeus({ clientId: amadeusId, clientSecret: amadeusSecret })
        : null

    if (amadeus && body.dateMode === 'rough' && body.roughMonth && flyingTravelers.length > 0 && top5.length > 0) {
      // Use first flying traveler → top destination to anchor the group's cheapest date
      const anchorTraveler = flyingTravelers[0]
      const anchorDest = top5[0].city
      if (anchorTraveler.origin.iata && anchorDest.iata[0]) {
        try {
          const cheapest = await findCheapestDates(
            amadeus,
            anchorTraveler.origin.iata,
            anchorDest.iata[0],
            body.roughMonth,
            resolveNights(body),
          )
          departureDate = cheapest.departureDate
          returnDate = cheapest.returnDate
        } catch {
          // Keep the default first-Friday fallback
        }
      }
    }

    // ── Build Destination objects with flight prices ───────────────────────────
    const results: Destination[] = await Promise.all(
      top5.map(async ({ city, score, compatibility, vibeMatches, driveTimes }) => {
        let flightPrices: TravelerPrice[]

        if (amadeus && departureDate && returnDate) {
          // Real Amadeus prices — all flying travelers in parallel
          flightPrices = await Promise.all(
            flyingTravelers.map(async (t): Promise<TravelerPrice> => {
              const link = buildFlightsLink(t.origin.iata, t.origin.city, city.iata[0], departureDate, returnDate)

              if (!t.origin.iata) {
                return { travelerId: t.id, minPrice: 0, maxPrice: 0, nonstopAvailable: false, flightLink: link }
              }

              try {
                const price = await searchAmadeusOffers(
                  amadeus,
                  t.origin.iata,
                  city.iata[0],
                  departureDate!,
                  returnDate!,
                )
                return { travelerId: t.id, ...price, flightLink: link }
              } catch {
                return { travelerId: t.id, minPrice: 0, maxPrice: 0, nonstopAvailable: false, flightLink: link }
              }
            })
          )
        } else {
          // Mock prices with distance-aware estimation
          flightPrices = buildMockFlightPrices(travelers, city, departureDate, returnDate)
        }

        // Drive travelers — no flight price, just a placeholder entry
        const driverPrices: TravelerPrice[] = travelers
          .filter((t) => t.travelMode === 'drive')
          .map((t) => ({
            travelerId: t.id,
            minPrice: 0,
            maxPrice: 0,
            nonstopAvailable: false,
            flightLink: '',
          }))

        const allPrices = [...flightPrices, ...driverPrices]

        // Average drive time across all driver travelers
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
    )

    return NextResponse.json(results)
  } catch (err) {
    console.error('/api/recommend error:', err)
    return NextResponse.json(
      { error: 'Failed to find destinations. Please try again.' },
      { status: 500 }
    )
  }
}
