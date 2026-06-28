import React from 'react'

interface RingData {
  value: number
  max: number
  color: string
  label: string
  icon?: React.ElementType
}

interface ActivityRingsProps {
  rings: RingData[]
  size?: number
  strokeWidth?: number
}

export function ActivityRings({ rings, size = 200, strokeWidth = 16 }: ActivityRingsProps) {
  const center = size / 2

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="transform -rotate-90">
        {rings.map((ring, index) => {
          const radius = center - strokeWidth * 0.5 - (strokeWidth + 4) * index
          const circumference = 2 * Math.PI * radius
          const percent = Math.min(ring.value / ring.max, 1)
          const offset = circumference - percent * circumference

          return (
            <React.Fragment key={ring.label}>
              {/* Background ring */}
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={ring.color}
                strokeWidth={strokeWidth}
                strokeOpacity={0.15}
              />
              {/* Foreground ring */}
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={ring.color}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-out"
              />
            </React.Fragment>
          )
        })}
      </svg>

      {/* Center content (Stats summary) */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
        {rings.map((ring) => {
          const Icon = ring.icon
          return (
            <div key={ring.label} className="flex items-center gap-1.5 mt-0.5">
              {Icon && <Icon className="h-3 w-3" style={{ color: ring.color }} />}
              <span className="text-sm font-bold tracking-tight" style={{ color: ring.color }}>
                {ring.value.toLocaleString()} <span className="text-[10px] opacity-70 font-normal">{ring.label}</span>
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}