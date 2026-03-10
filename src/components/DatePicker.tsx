'use client'
import { addMonths, format, startOfMonth } from 'date-fns'
import type { TripRequest } from '@/types'

interface DatePickerProps {
  dateMode: 'specific' | 'rough'
  startDate?: string
  endDate?: string
  roughMonth?: string
  roughLength?: string
  onModeChange: (mode: 'specific' | 'rough') => void
  onDatesChange: (patch: Partial<TripRequest>) => void
}

const LENGTH_OPTIONS = [
  { label: 'A weekend (2 nights)', value: 'weekend' },
  { label: '3–4 days', value: '3-4' },
  { label: '5–7 days', value: '5-7' },
  { label: '1 week+', value: 'week+' },
]

const today = format(new Date(), 'yyyy-MM-dd')

export default function DatePicker({
  dateMode,
  startDate,
  endDate,
  roughMonth,
  roughLength,
  onModeChange,
  onDatesChange,
}: DatePickerProps) {
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = addMonths(startOfMonth(new Date()), i + 1)
    return {
      label: format(d, 'MMMM yyyy'),
      value: format(d, 'yyyy-MM'),
    }
  })

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 space-y-4">
      {/* Mode toggle */}
      <div className="flex border border-gray-200 rounded-lg overflow-hidden">
        {(['specific', 'rough'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => onModeChange(mode)}
            className={`flex-1 py-2 text-sm font-medium transition-colors ${
              dateMode === mode
                ? 'bg-navy text-white'
                : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            {mode === 'specific' ? 'Specific Dates' : 'Rough Dates'}
          </button>
        ))}
      </div>

      {dateMode === 'specific' ? (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
              Start date
            </label>
            <input
              type="date"
              min={today}
              value={startDate ?? ''}
              onChange={(e) => onDatesChange({ startDate: e.target.value })}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy/30 focus:border-navy"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
              End date
            </label>
            <input
              type="date"
              min={startDate ?? today}
              value={endDate ?? ''}
              onChange={(e) => onDatesChange({ endDate: e.target.value })}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy/30 focus:border-navy"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
              Around what month?
            </label>
            <select
              value={roughMonth ?? ''}
              onChange={(e) => onDatesChange({ roughMonth: e.target.value })}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy/30 focus:border-navy bg-white"
            >
              <option value="">Select a month</option>
              {months.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
              How long?
            </label>
            <select
              value={roughLength ?? ''}
              onChange={(e) => onDatesChange({ roughLength: e.target.value })}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy/30 focus:border-navy bg-white"
            >
              <option value="">Select a length</option>
              {LENGTH_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  )
}
