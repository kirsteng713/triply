'use client'
import { useEffect, useState } from 'react'
import type { VibeTag } from '@/types'

const VIBE_EMOJIS: Record<VibeTag, string> = {
  nightlife: '🎵',
  outdoors: '🌲',
  seclusion: '🏝️',
  city: '🏙️',
  food: '🍽️',
  arts: '🎨',
  entertainment: '🎭',
  beach: '🏖️',
}

const ALL_EMOJIS = Object.values(VIBE_EMOJIS)

const MESSAGES = [
  'Scanning the globe…',
  'Crunching travel times…',
  'Checking flight routes…',
  'Balancing the distance…',
  'Finding your perfect match…',
]

interface VibeLoaderProps {
  vibes: VibeTag[]
}

export default function VibeLoader({ vibes }: VibeLoaderProps) {
  const emojis = vibes.length > 0 ? vibes.map((v) => VIBE_EMOJIS[v]) : ALL_EMOJIS

  const [emojiIndex, setEmojiIndex] = useState(0)
  const [msgIndex, setMsgIndex] = useState(0)
  const [visible, setVisible] = useState(true)

  // Cycle emojis with a fade transition
  useEffect(() => {
    const interval = setInterval(() => {
      setVisible(false)
      setTimeout(() => {
        setEmojiIndex((i) => (i + 1) % emojis.length)
        setVisible(true)
      }, 250)
    }, 1000)
    return () => clearInterval(interval)
  }, [emojis.length])

  // Cycle messages slower
  useEffect(() => {
    const interval = setInterval(() => {
      setMsgIndex((i) => (i + 1) % MESSAGES.length)
    }, 2200)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="flex flex-col items-center justify-center py-20 gap-6 animate-slide-in">
      {/* Indeterminate progress bar */}
      <div className="w-full max-w-sm h-1 bg-lavender rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-orange via-navy to-orange rounded-full"
          style={{ animation: 'progressSlide 1.8s ease-in-out infinite' }}
        />
      </div>
      {/* Big emoji */}
      <div
        className="text-8xl select-none"
        style={{
          transition: 'opacity 0.25s ease, transform 0.25s ease',
          opacity: visible ? 1 : 0,
          transform: visible ? 'scale(1)' : 'scale(0.7)',
        }}
      >
        {emojis[emojiIndex]}
      </div>

      {/* Message */}
      <div className="text-center">
        <p className="text-deep font-semibold text-lg tracking-tight">
          {MESSAGES[msgIndex]}
        </p>
        <p className="text-gray-400 text-sm mt-1">This usually takes a few seconds</p>
      </div>

      {/* Bouncing dots */}
      <div className="flex gap-2 mt-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-2.5 h-2.5 rounded-full bg-navy"
            style={{
              animation: `bounceDot 1.2s ease-in-out ${i * 0.2}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  )
}
