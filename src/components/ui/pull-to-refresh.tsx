import { useState, useRef, useEffect } from 'react'
import { RefreshCw } from 'lucide-react'
import { motion, useMotionValue, useTransform, animate } from 'framer-motion'

interface PullToRefreshProps {
  onRefresh: () => Promise<void>
  children: React.ReactNode
}

export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const [refreshing, setRefreshing] = useState(false)
  const y = useMotionValue(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const THRESHOLD = 60 // Threshold in px to trigger refresh
  const HOLD_Y = 45    // Hold position during refresh

  // Link opacity, scale and rotate directly to pull distance (y)
  const opacity = useTransform(y, [0, THRESHOLD], [0, 1])
  const scale = useTransform(y, [0, THRESHOLD], [0.6, 1])
  const pullRotate = useTransform(y, [0, THRESHOLD], [0, 180])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    let startY = 0
    let pulling = false

    const handleTouchStart = (e: TouchEvent) => {
      // Only activate if we are at the very top of the scroll container
      if (window.scrollY > 0 || refreshing) return
      startY = e.touches[0].clientY
      pulling = true
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (!pulling || refreshing) return
      const currentY = e.touches[0].clientY
      const diff = currentY - startY

      if (diff > 0) {
        if (e.cancelable) e.preventDefault()
        // Asymptotic rubber-band resistance (iOS style)
        // Max value approaches 200px
        const resistance = (diff / (diff + 300)) * 200
        y.set(resistance)
      } else {
        pulling = false
        y.set(0)
      }
    }

    const handleTouchEnd = async () => {
      if (!pulling) return
      pulling = false

      if (y.get() >= THRESHOLD) {
        setRefreshing(true)
        // Spring to holding position
        animate(y, HOLD_Y, { type: 'spring', stiffness: 400, damping: 25 })
        
        try {
          await onRefresh()
        } finally {
          setRefreshing(false)
          // Hide completely off screen
          animate(y, 0, { type: 'spring', stiffness: 300, damping: 25 })
        }
      } else {
        // Did not reach threshold -> spring back to hidden
        animate(y, 0, { type: 'spring', stiffness: 300, damping: 25 })
      }
    }

    el.addEventListener('touchstart', handleTouchStart, { passive: false })
    el.addEventListener('touchmove', handleTouchMove, { passive: false })
    el.addEventListener('touchend', handleTouchEnd)

    return () => {
      el.removeEventListener('touchstart', handleTouchStart)
      el.removeEventListener('touchmove', handleTouchMove)
      el.removeEventListener('touchend', handleTouchEnd)
    }
  }, [refreshing, onRefresh, y])

  return (
    <div ref={containerRef} className="relative min-h-full w-full">
      {/* Floating Refresh Indicator */}
      <motion.div
        className="absolute left-0 right-0 flex justify-center pointer-events-none z-20"
        style={{ 
          y,
          // Start exactly out of view under the header
          top: '-40px' 
        }}
      >
        <motion.div 
          className="bg-card border border-border shadow-md rounded-full h-10 w-10 flex items-center justify-center text-accent"
          style={{ opacity, scale }}
        >
          <motion.div
            animate={refreshing ? { rotate: 360 } : undefined}
            style={refreshing ? undefined : { rotate: pullRotate }}
            transition={refreshing ? { repeat: Infinity, duration: 1, ease: 'linear' } : undefined}
          >
            <RefreshCw className="h-5 w-5" strokeWidth={2.5} />
          </motion.div>
        </motion.div>
      </motion.div>

      <div className="min-h-full w-full relative z-0">
        {children}
      </div>
    </div>
  )
}
