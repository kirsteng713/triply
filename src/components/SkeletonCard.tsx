'use client'

export default function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl shadow-md p-6 animate-pulse">
      <div className="flex justify-between items-start mb-4">
        <div className="h-7 bg-gray-200 rounded w-2/3" />
        <div className="h-6 bg-gray-200 rounded-full w-20" />
      </div>
      <div className="flex gap-2 mb-4">
        <div className="h-5 bg-gray-100 rounded-full w-16" />
        <div className="h-5 bg-gray-100 rounded-full w-20" />
        <div className="h-5 bg-gray-100 rounded-full w-14" />
      </div>
      <div className="space-y-2 mb-4">
        <div className="h-4 bg-gray-100 rounded w-full" />
        <div className="h-4 bg-gray-100 rounded w-full" />
        <div className="h-4 bg-gray-100 rounded w-3/4" />
      </div>
      <div className="h-px bg-gray-100 my-4" />
      <div className="h-4 bg-gray-200 rounded w-1/3" />
    </div>
  )
}
