export type VibeTag =
  | 'nightlife'
  | 'outdoors'
  | 'seclusion'
  | 'city'
  | 'food'
  | 'arts'
  | 'entertainment'
  | 'beach'

export interface Traveler {
  id: string
  name: string
  origin: { city: string; iata: string }
  travelMode: 'drive' | 'fly' | 'either'
  nonstopOnly: boolean
  maxBudget?: number
}

export interface TripRequest {
  travelers: Traveler[]
  dateMode: 'specific' | 'rough'
  startDate?: string
  endDate?: string
  roughMonth?: string
  roughLength?: string
  vibes: VibeTag[]
}

export interface TravelerPrice {
  travelerId: string
  minPrice: number
  maxPrice: number
  nonstopAvailable: boolean
  flightLink: string
}

export interface Destination {
  city: string
  state: string
  iata: string[]
  score: number
  vibeMatch: VibeTag[]
  flightPrices: TravelerPrice[]
  driveTime?: number
  whyThisCity: string
}

declare global {
  interface Window {
    google: typeof google
  }
}
