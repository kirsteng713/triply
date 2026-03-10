import citiesData from '../../public/data/cities.json'

interface CityEntry {
  city: string
  state: string
  iata: string[]
  vibes: string[]
  region: string
  tier: string
}

const cities = citiesData as CityEntry[]

export function lookupIata(placeName: string): string {
  const normalized = placeName.toLowerCase().trim()
  const match = cities.find(
    (c) =>
      c.city.toLowerCase() === normalized ||
      normalized.includes(c.city.toLowerCase()) ||
      c.city.toLowerCase().includes(normalized)
  )
  return match ? match.iata[0] : ''
}

export function getAllCities(): CityEntry[] {
  return cities
}

export interface CitySuggestion {
  city: string
  state: string
  iata: string
  display: string // "Nashville, TN"
}

export function searchCities(query: string, limit = 6): CitySuggestion[] {
  if (!query || query.trim().length < 2) return []
  const q = query.toLowerCase().trim()
  return cities
    .filter(
      (c) =>
        c.city.toLowerCase().startsWith(q) ||
        c.city.toLowerCase().includes(q)
    )
    .sort((a, b) => {
      const aStarts = a.city.toLowerCase().startsWith(q)
      const bStarts = b.city.toLowerCase().startsWith(q)
      if (aStarts && !bStarts) return -1
      if (!aStarts && bStarts) return 1
      return a.city.localeCompare(b.city)
    })
    .slice(0, limit)
    .map((c) => ({
      city: c.city,
      state: c.state,
      iata: c.iata[0],
      display: `${c.city}, ${c.state}`,
    }))
}
