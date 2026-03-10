'use client'
import { PlusCircle, Search, RefreshCw } from 'lucide-react'
import { useTripStore } from '@/store/tripStore'
import TravelerCard from '@/components/TravelerCard'
import DatePicker from '@/components/DatePicker'
import VibeSelector from '@/components/VibeSelector'
import DestinationCard from '@/components/DestinationCard'
import VibeLoader from '@/components/VibeLoader'
import Toast from '@/components/Toast'

export default function Home() {
  const {
    travelers,
    tripRequest,
    results,
    isLoading,
    error,
    addTraveler,
    removeTraveler,
    updateTraveler,
    setVibes,
    setDateMode,
    setDates,
    findDestinations,
    searchAgain,
    clearResults,
  } = useTripStore()

  return (
    <main className="min-h-screen bg-[#FAF6FF]">

      {/* ── Section 1: Hero ── */}
      <section className="bg-gradient-to-br from-[#23002E] via-[#3D1A4B] to-[#947FCC] min-h-[42vh] flex flex-col items-center justify-center px-4 py-20 text-center overflow-hidden relative">
        {/* Decorative blobs */}
        <div className="absolute top-0 right-0 w-72 h-72 bg-[#CF633A]/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#377890]/20 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4 pointer-events-none" />

        <div className="relative z-10">
          <h1 className="text-5xl md:text-7xl font-black text-white mb-3 tracking-tight">
            Triply
            <span className="text-[#F6D6FF]">.</span>
          </h1>
          <p className="text-[#F6D6FF] text-lg md:text-xl font-medium max-w-md mx-auto mb-2">
            Find your perfect destination
          </p>
          <p className="text-white/50 text-sm md:text-base max-w-sm mx-auto">
            Tell us where everyone&apos;s coming from — we&apos;ll find the most compatible destination.
          </p>
        </div>
      </section>

      {/* ── Section 2: Travelers ── */}
      <section className="bg-white py-12 px-4 shadow-sm">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-end justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-deep">Who&apos;s going? 🧳</h2>
              <p className="text-gray-400 text-sm mt-0.5">Add up to 6 travelers</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {travelers.map((traveler, i) => (
              <TravelerCard
                key={traveler.id}
                traveler={traveler}
                accentIndex={i}
                showRemove={travelers.length > 2}
                onUpdate={(patch) => updateTraveler(traveler.id, patch)}
                onRemove={() => removeTraveler(traveler.id)}
              />
            ))}
          </div>

          {travelers.length < 6 && (
            <button
              type="button"
              onClick={addTraveler}
              className="mt-5 flex items-center gap-2 text-navy hover:text-navy-dark font-semibold text-sm transition-colors"
            >
              <PlusCircle size={18} />
              Add Traveler
            </button>
          )}
        </div>
      </section>

      {/* ── Section 3: Trip Details ── */}
      <section className="bg-[#FAF6FF] py-12 px-4 border-t border-lavender/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-deep mb-8">Trip details ✨</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                When?
              </h3>
              <DatePicker
                dateMode={tripRequest.dateMode ?? 'specific'}
                startDate={tripRequest.startDate}
                endDate={tripRequest.endDate}
                roughMonth={tripRequest.roughMonth}
                roughLength={tripRequest.roughLength}
                onModeChange={setDateMode}
                onDatesChange={setDates}
              />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                What&apos;s the vibe?{' '}
                <span className="text-gray-400 font-normal normal-case">Pick up to 3</span>
              </h3>
              <VibeSelector
                selected={tripRequest.vibes ?? []}
                onSelect={setVibes}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 4: CTA ── */}
      <section className="bg-white py-10 px-4 border-t border-lavender/20">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center gap-4">
          <button
            type="button"
            onClick={findDestinations}
            disabled={isLoading}
            className="w-full sm:w-auto flex items-center justify-center gap-3 bg-orange hover:bg-orange-dark text-white font-bold py-4 px-10 rounded-2xl text-base transition-all shadow-lg shadow-orange/25 hover:shadow-orange/40 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            <Search size={18} />
            {isLoading ? 'Searching…' : 'Find Our Destination'}
          </button>
          {results && !isLoading && (
            <button
              type="button"
              onClick={searchAgain}
              className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-600 transition-colors"
            >
              <RefreshCw size={14} />
              Search again
            </button>
          )}
        </div>
      </section>

      {/* ── Section 5: Loading / Results ── */}
      {(isLoading || results) && (
        <section className="bg-[#FAF6FF] py-14 px-4 border-t border-lavender/30">
          <div className="max-w-4xl mx-auto">
            {isLoading ? (
              <VibeLoader vibes={tripRequest.vibes ?? []} />
            ) : results && results.length > 0 ? (
              <>
                <div className="mb-8">
                  <h2 className="text-2xl font-bold text-deep mb-1">Your top picks 🗺️</h2>
                  <p className="text-gray-400 text-sm">
                    Ranked by travel compatibility + vibe match
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.map((destination) => (
                    <DestinationCard
                      key={destination.iata[0]}
                      destination={destination}
                      travelers={travelers}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-20 bg-white rounded-2xl shadow-sm border border-lavender/30">
                <p className="text-4xl mb-4">🤔</p>
                <p className="text-gray-500 font-semibold text-lg mb-2">No destinations found</p>
                <p className="text-gray-400 text-sm">
                  Try relaxing your vibe filters or adjusting your dates.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Toast */}
      {error && <Toast message={error} onDismiss={clearResults} />}
    </main>
  )
}
