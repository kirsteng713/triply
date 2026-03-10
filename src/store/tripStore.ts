'use client'
import { create } from 'zustand'
import type { Traveler, TripRequest, VibeTag, Destination } from '@/types'

interface TripStore {
  travelers: Traveler[]
  tripRequest: Partial<TripRequest>
  results: Destination[] | null
  isLoading: boolean
  error: string | null
  addTraveler: () => void
  removeTraveler: (id: string) => void
  updateTraveler: (id: string, patch: Partial<Traveler>) => void
  setVibes: (vibes: VibeTag[]) => void
  setDateMode: (mode: 'specific' | 'rough') => void
  setDates: (patch: Partial<TripRequest>) => void
  findDestinations: () => Promise<void>
  searchAgain: () => Promise<void>
  clearResults: () => void
}

const makeTraveler = (): Traveler => ({
  id: crypto.randomUUID(),
  name: '',
  origin: { city: '', iata: '' },
  travelMode: 'fly',
  nonstopOnly: false,
})

export const useTripStore = create<TripStore>((set, get) => ({
  travelers: [makeTraveler(), makeTraveler()],
  tripRequest: { vibes: [], dateMode: 'specific' },
  results: null,
  isLoading: false,
  error: null,

  addTraveler: () =>
    set((s) => ({ travelers: [...s.travelers, makeTraveler()] })),

  removeTraveler: (id) =>
    set((s) => ({ travelers: s.travelers.filter((t) => t.id !== id) })),

  updateTraveler: (id, patch) =>
    set((s) => ({
      travelers: s.travelers.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    })),

  setVibes: (vibes) =>
    set((s) => ({ tripRequest: { ...s.tripRequest, vibes } })),

  setDateMode: (mode) =>
    set((s) => ({ tripRequest: { ...s.tripRequest, dateMode: mode } })),

  setDates: (patch) =>
    set((s) => ({ tripRequest: { ...s.tripRequest, ...patch } })),

  clearResults: () => set({ results: null, error: null }),

  searchAgain: async () => {
    set({ results: null, error: null })
    await get().findDestinations()
  },

  findDestinations: async () => {
    const { travelers, tripRequest } = get()
    set({ isLoading: true, error: null, results: null })
    try {
      const body: TripRequest = {
        travelers,
        dateMode: tripRequest.dateMode ?? 'specific',
        startDate: tripRequest.startDate,
        endDate: tripRequest.endDate,
        roughMonth: tripRequest.roughMonth,
        roughLength: tripRequest.roughLength,
        vibes: tripRequest.vibes ?? [],
      }
      const res = await fetch('/api/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'Server error')
      }
      const data: Destination[] = await res.json()
      set({ results: data, isLoading: false })
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false })
    }
  },
}))
