declare module 'amadeus' {
  interface FlightOffersSearchParams {
    originLocationCode: string
    destinationLocationCode: string
    departureDate: string
    returnDate?: string
    adults: number
    nonStop?: boolean
    currencyCode?: string
    max?: number
  }

  interface AmadeusResponse {
    data: Record<string, unknown>[]
    result: Record<string, unknown>
    parsed: boolean
  }

  interface FlightOffersSearch {
    get(params: FlightOffersSearchParams): Promise<AmadeusResponse>
  }

  interface Shopping {
    flightOffersSearch: FlightOffersSearch
  }

  class Amadeus {
    constructor(options: { clientId?: string; clientSecret?: string; hostname?: string })
    shopping: Shopping
  }

  export = Amadeus
}
