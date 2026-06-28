import React, { useMemo } from 'react'

export type SleepStage = 'deep' | 'light' | 'rem' | 'awake'

export interface StageBlock {
  startDate: string
  endDate: string
  stage: SleepStage | 'inBed' | 'asleep'
  duration: number
}

export interface SleepEntry {
  id?: string
  startedAt: Date
  endedAt: Date
  stages?: StageBlock[]
}

const STAGE_COLORS: Record<SleepStage, string> = {
  awake: '#e25c5c',
  rem: '#76e1e5',
  light: '#7ca8f4',
  deep: '#af5cf7',
}

const STAGE_LABELS: Record<SleepStage, string> = {
  awake: 'Бодрствование',
  rem: 'Быстрый сон',
  light: 'Поверхностный сон',
  deep: 'Глубокий сон',
}

const ROW_ORDER: SleepStage[] = ['awake', 'rem', 'light', 'deep']

const ROW_INDEX: Record<SleepStage, number> = { awake: 0, rem: 1, light: 2, deep: 3 }

function normalizeStage(stage: string): SleepStage {
  if (stage === 'deep') return 'deep'
  if (stage === 'rem') return 'rem'
  if (stage === 'awake' || stage === 'inBed') return 'awake'
  return 'light'
}

function formatDurationRu(totalMin: number): string {
  if (!totalMin || totalMin <= 0) return '0 мин.'
  const h = Math.floor(totalMin / 60)
  const m = Math.round(totalMin % 60)
  if (h > 0 && m > 0) return `${h} ч. ${m} мин.`
  if (h > 0) return `${h} ч.`
  return `${m} мин.`
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function getCapsulePath(x: number, y: number, w: number, h: number, tl: boolean, tr: boolean, bl: boolean, br: boolean) {
  const r = Math.min(12, w / 2)
  let d = ""
  d += tl ? `M ${x + r} ${y}` : `M ${x} ${y}`
  d += tr ? ` L ${x + w - r} ${y} A ${r} ${r} 0 0 1 ${x + w} ${y + r}` : ` L ${x + w} ${y}`
  d += br ? ` L ${x + w} ${y + h - r} A ${r} ${r} 0 0 1 ${x + w - r} ${y + h}` : ` L ${x + w} ${y + h}`
  d += bl ? ` L ${x + r} ${y + h} A ${r} ${r} 0 0 1 ${x} ${y + h - r}` : ` L ${x} ${y + h}`
  d += tl ? ` L ${x} ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y}` : ` L ${x} ${y}`
  d += " Z"
  return d
}

interface Props {
  sleep: SleepEntry
}

/* ─── Layout (all in px, used for both SVG viewBox and HTML overlay) ─── */
const PAD_TOP = 18         // space above first track for labels
const TRACK_H = 24         // height of each capsule track
const TRACK_GAP = 30       // vertical gap between tracks
const CHART_LEFT = 0       // SVG x start for tracks
const CHART_WIDTH = 1000   // SVG width for tracks

/** Y position of a track top, in SVG/overlay coordinates */
function trackY(rowIdx: number) {
  return PAD_TOP + rowIdx * (TRACK_H + TRACK_GAP)
}
/** Y center of a track */
function trackCenterY(rowIdx: number) {
  return trackY(rowIdx) + TRACK_H / 2
}

const TOTAL_TRACKS_HEIGHT = trackY(3) + TRACK_H  // bottom edge of last track
const SVG_HEIGHT = TOTAL_TRACKS_HEIGHT

export function SleepStagesTimeline({ sleep }: Props) {
  const stages = sleep.stages ?? []

  const { parsedBlocks, totals, globalStart, globalEnd } = useMemo(() => {
    const empty = {
      parsedBlocks: [] as {
        xStart: number; xEnd: number; stage: SleepStage
        startMs: number; endMs: number; duration: number
      }[],
      totals: { awake: 0, rem: 0, light: 0, deep: 0 } as Record<SleepStage, number>,
      globalStart: 0, globalEnd: 0,
    }
    if (stages.length === 0) return empty

    let gStart = Infinity, gEnd = -Infinity
    const parsed: { stage: SleepStage; startMs: number; endMs: number }[] = []

    for (const s of stages) {
      const sMs = new Date(s.startDate).getTime()
      const eMs = new Date(s.endDate).getTime()
      if (eMs <= sMs) continue
      parsed.push({ stage: normalizeStage(s.stage), startMs: sMs, endMs: eMs })
      if (sMs < gStart) gStart = sMs
      if (eMs > gEnd) gEnd = eMs
    }
    if (!isFinite(gStart)) return empty

    const rDur = gEnd - gStart
    const blocks = parsed.map(b => {
      const pStart = rDur > 0 ? (b.startMs - gStart) / rDur : 0
      const pDur = rDur > 0 ? (b.endMs - b.startMs) / rDur : 0
      return {
        xStart: pStart * CHART_WIDTH,
        xEnd: pStart * CHART_WIDTH + pDur * CHART_WIDTH,
        stage: b.stage,
        startMs: b.startMs,
        endMs: b.endMs,
        duration: (b.endMs - b.startMs) / 60_000,
      }
    }).sort((a, b) => a.startMs - b.startMs)

    const tots = { awake: 0, rem: 0, light: 0, deep: 0 }
    for (const b of parsed) tots[b.stage] += (b.endMs - b.startMs) / 60_000

    return { parsedBlocks: blocks, totals: tots, globalStart: gStart, globalEnd: gEnd }
  }, [stages])

  const { capsules, connectingLines } = useMemo(() => {
    const caps: React.ReactElement[] = []
    const conns: React.ReactElement[] = []

    parsedBlocks.forEach((block, idx) => {
      const { xStart, xEnd, stage } = block
      const ri = ROW_INDEX[stage]
      const ty = trackY(ri)
      const w = Math.max(xEnd - xStart, 8)

      let tl = true, tr = true, bl = true, br = true

      if (idx > 0) {
        const prev = parsedBlocks[idx - 1]
        const prevY = trackCenterY(ROW_INDEX[prev.stage])
        const curY = trackCenterY(ri)
        if (prevY < curY) { tl = false }
        else if (prevY > curY) { bl = false }
      }
      if (idx < parsedBlocks.length - 1) {
        const next = parsedBlocks[idx + 1]
        const nextY = trackCenterY(ROW_INDEX[next.stage])
        const curY = trackCenterY(ri)
        if (curY < nextY) { br = false }
        else if (curY > nextY) { tr = false }
      }

      caps.push(
        <path key={`c-${idx}`} d={getCapsulePath(xStart, ty, w, TRACK_H, tl, tr, bl, br)} fill={STAGE_COLORS[stage]} />
      )

      if (idx < parsedBlocks.length - 1) {
        const next = parsedBlocks[idx + 1]
        const x1 = xEnd, y1 = trackCenterY(ri)
        const x2 = next.xStart, y2 = trackCenterY(ROW_INDEX[next.stage])
        const gx = x2 - x1, gy = Math.abs(y2 - y1)
        let d = `M ${x1} ${y1} L ${x2} ${y2}`
        if (gx > 0 && gy > 0) {
          const R = Math.min(12, gx, gy)
          d = y1 < y2
            ? `M ${x1} ${y1} L ${x2 - R} ${y1} Q ${x2} ${y1} ${x2} ${y1 + R} L ${x2} ${y2}`
            : `M ${x1} ${y1} L ${x2 - R} ${y1} Q ${x2} ${y1} ${x2} ${y1 - R} L ${x2} ${y2}`
        }
        conns.push(<path key={`cn-${idx}`} d={d} stroke="#545458" strokeWidth={1.5} fill="none" strokeLinecap="round" />)
      }
    })

    return { capsules: caps, connectingLines: conns }
  }, [parsedBlocks])

  if (stages.length === 0 || parsedBlocks.length === 0) {
    return <div className="text-center py-6 text-xs text-muted-foreground">Нет данных о фазах сна</div>
  }

  const fmtTime = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  const startT = new Date(globalStart)
  const endT = new Date(globalEnd)
  const midT = new Date((globalStart + globalEnd) / 2)

  return (
    <div className="relative w-full" style={{ height: SVG_HEIGHT + 22 /* +time axis */ }}>
      {/* SVG layer — tracks, capsules, connections */}
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${SVG_HEIGHT}`}
        className="absolute inset-x-0 top-0 w-full"
        style={{ height: SVG_HEIGHT }}
        preserveAspectRatio="none"
      >
        {/* Background tracks */}
        {ROW_ORDER.map((sk, i) => (
          <rect key={`t-${sk}`} x={CHART_LEFT} y={trackY(i)} width={CHART_WIDTH} height={TRACK_H} rx={TRACK_H / 2} ry={TRACK_H / 2} fill="#1c1c1e" />
        ))}
        {/* Connecting lines */}
        {connectingLines}
        {/* Active capsules */}
        {capsules}
      </svg>

      {/* HTML labels overlay — between tracks */}
      {ROW_ORDER.map((sk, i) => {
        const totalMin = Math.round(totals[sk] ?? 0)
        const labelTop = trackY(i) - 14
        return (
          <div key={`l-${sk}`} className="absolute left-0 flex items-baseline gap-1" style={{ top: labelTop }}>
            <span className="text-[10px] font-medium text-foreground leading-none">{STAGE_LABELS[sk]}</span>
            <span className="text-[9px] text-muted-foreground leading-none">{formatDurationRu(totalMin)}</span>
          </div>
        )
      })}

      {/* HTML time axis */}
      <div className="absolute inset-x-0 flex justify-between px-1" style={{ top: SVG_HEIGHT + 4 }}>
        <span className="text-[10px] text-muted-foreground font-mono">{fmtTime(startT)}</span>
        <span className="text-[10px] text-muted-foreground font-mono">{fmtTime(midT)}</span>
        <span className="text-[10px] text-muted-foreground font-mono">{fmtTime(endT)}</span>
      </div>
    </div>
  )
}

export function pickLastSleepWithStages(
  sleepEntries: { startedAt: Date; endedAt: Date; stages?: StageBlock[]; hasStageData?: boolean }[]
): SleepEntry | null {
  const withStages = sleepEntries.filter(s => s.stages && s.stages.length > 0)
  if (withStages.length === 0) return null
  return withStages[withStages.length - 1] as unknown as SleepEntry
}
