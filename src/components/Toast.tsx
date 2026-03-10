'use client'
import { useEffect } from 'react'
import { X, AlertCircle } from 'lucide-react'

interface ToastProps {
  message: string
  onDismiss: () => void
}

export default function Toast({ message, onDismiss }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 5000)
    return () => clearTimeout(timer)
  }, [onDismiss])

  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-start gap-3 bg-red-600 text-white px-4 py-3 rounded-xl shadow-lg max-w-sm animate-slide-in">
      <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
      <span className="text-sm flex-1">{message}</span>
      <button
        onClick={onDismiss}
        className="flex-shrink-0 hover:opacity-70 transition-opacity"
        aria-label="Dismiss"
      >
        <X size={16} />
      </button>
    </div>
  )
}
