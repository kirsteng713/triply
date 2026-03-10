import { NextRequest, NextResponse } from 'next/server'
import { parse, addDays, nextFriday, startOfMonth, format, isValid } from 'date-fns'
import Amadeus from 'amadeus'
import type { TravelerPrice } from '@/types'

interface FlightRequest {
  origins: Array<{ travelerId: string; iata: string; cityName: string }>
  destination: string
  dateMode: 'specific' | 'rough'
  startDate?: string
  endDate?: string
  roughMonth?: string
  roughLength?: string
}

function resolveDates(req: FlightRequest): { departureDate: string; returnDate: string } {
  if (req.dateMode === 'specific' && req.startDate && req.endDate) {
    return { departureDate: req.startDate, returnDate: req.endDate }
  }
  // Rough mode: first Friday of roughMonth
  const roughMonth = req.roughMonth ?? format(new Date(), 'yyyy-MM')
  const monthStart = parse(roughMonth + '-01', 'yyyy-MM-dd', new Date())
  const departureDate = format(nextFriday(monthStart), 'yyyy-MM-dd')
  const nights =
    req.roughLength === 'weekend'
      ? 2
      : req.roughLength === '3-4'
      ? 3
      : req.roughLength === '5-7'
      ? 5
      : 7
  const returnDate = format(
    addDays(parse(departureDate, 'yyyy-MM-dd', new Date()), nights),
    'yyyy-MM-dd'
  )
  return { departureDate, returnDate }
}

/** Format an ISO date string (yyyy-MM-dd) as "June 14 2025" for Google's NLP query parser. */
function humanDate(isoDate: string): string {
  const d = parse(isoDate, 'yyyy-MM-dd', new Date())
  return isValid(d) ? format(d, 'MMMM d yyyy') : isoDate
}

function buildFlightsLink(
  origin: string,
  dest: string,
  departureDate: string,
  returnDate?: string
): string {
  // Use IATA codes where possible — Google Flights recognises them unambiguously.
  // Format dates as natural language ("June 14 2025") which Google's q= parser
  // handles correctly; ISO "2025-06-14" is often ignored.
  let q = `flights from ${origin} to ${dest} ${humanDate(departureDate)}`
  if (returnDate) q += ` returning ${humanDate(returnDate)}`
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`
}

function mockPrices(req: FlightRequest): TravelerPrice[] {
  const { departureDate, returnDate } = resolveDates(req)
  return req.origins.map((o) => {
    const min = 120 + Math.floor(Math.random() * 250)
    const max = min + 60 + Math.floor(Math.random() * 200)
    return {
      travelerId: o.travelerId,
      minPrice: min,
      maxPrice: max,
      nonstopAvailable: Math.random() > 0.4,
      flightLink: buildFlightsLink(o.iata || o.cityName, req.destination, departureDate, returnDate),
    }
  })
}

export async function POST(req: NextRequest) {
  try {
    const body: FlightRequest = await req.json()
    const amadeusId = process.env.AMADEUS_CLIENT_ID
    const amadeusSecret = process.env.AMADEUS_CLIENT_SECRET

    // Mock mode
    if (!amadeusId || !amadeusSecret) {
      return NextResponse.json(mockPrices(body))
    }

    const amadeus = new Amadeus({
      clientId: amadeusId,
      clientSecret: amadeusSecret,
    })

    const { departureDate, returnDate } = resolveDates(body)

    const results: TravelerPrice[] = await Promise.all(
      body.origins.map(async (origin) => {
        if (!origin.iata) {
          return {
            travelerId: origin.travelerId,
            minPrice: 0,
            maxPrice: 0,
            nonstopAvailable: false,
            flightLink: buildFlightsLink(origin.cityName, body.destination, departureDate, returnDate),
          }
        }

        try {
          const response = await amadeus.shopping.flightOffersSearch.get({
            originLocationCode: origin.iata,
            destinationLocationCode: body.destination,
            departureDate,
            returnDate,
            adults: 1,
            nonStop: false,
            currencyCode: 'USD',
            max: 20,
          })

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const offers: any[] = response.data ?? []

          if (offers.length === 0) {
            return {
              travelerId: origin.travelerId,
              minPrice: 0,
              maxPrice: 0,
              nonstopAvailable: false,
              flightLink: buildFlightsLink(origin.iata, body.destination, departureDate, returnDate),
            }
          }

          const prices = offers
            .map((o) => parseFloat(o.price?.total ?? '0'))
            .filter((p) => p > 0)
            .sort((a, b) => a - b)

          const minPrice = prices[0] ?? 0
          const medianPrice = prices[Math.floor(prices.length / 2)] ?? minPrice
          const nonstopAvailable = offers.some(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (o) => o.itineraries?.[0]?.segments?.length === 1
          )

          return {
            travelerId: origin.travelerId,
            minPrice: Math.round(minPrice),
            maxPrice: Math.round(medianPrice),
            nonstopAvailable,
            flightLink: buildFlightsLink(origin.iata, body.destination, departureDate, returnDate),
          }
        } catch {
          // Amadeus error for this origin — return empty
          return {
            travelerId: origin.travelerId,
            minPrice: 0,
            maxPrice: 0,
            nonstopAvailable: false,
            flightLink: buildFlightsLink(origin.iata, body.destination, departureDate, returnDate),
          }
        }
      })
    )

    return NextResponse.json(results)
  } catch (err) {
    console.error('/api/flights error:', err)
    return NextResponse.json({ error: 'Failed to fetch flight prices.' }, { status: 500 })
  }
}
