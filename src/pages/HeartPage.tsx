import { useState, useEffect, useMemo } from 'react'
import { useDashboardStats, useHealthDataForDays, useSyncHealthToDB } from '@/hooks/useDB'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Activity, Moon, Heart as HeartIcon, TrendingUp, Brain, Thermometer, Apple, Droplet, Coffee, Plus, Trash2 } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { PullToRefresh } from '@/components/ui/pull-to-refresh'
import { useQueryClient } from '@tanstack/react-query'
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, BarChart, Bar, LineChart, Line, CartesianGrid } from 'recharts'
import { format, subDays, isSameDay } from 'date-fns'
import { ru } from 'date-fns/locale'
import { SleepStagesTimeline, pickLastSleepWithStages } from '@/components/ui/sleep-stages-timeline'

const zones = [
  { zone: 'Покой', range: '50–70', color: '#6c5ce7' },
  { zone: 'Лёгкая', range: '70–110', color: '#00cec9' },
  { zone: 'Кардио', range: '110–150', color: '#fdcb6e' },
  { zone: 'Пиковая', range: '150–180', color: '#ff6b6b' },
]

// Custom Tooltip component that renders ONLY the value without any labels/names
const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    if (payload.length > 1) {
      // Blood pressure (Systolic & Diastolic)
      return (
        <div className="bg-[#161A20] border border-[#1E2228] px-2.5 py-1.5 rounded-xl shadow-md text-xs font-mono font-bold text-foreground flex gap-1">
          <span className="text-[#FF5C72]">{payload[0].value}</span>
          <span className="text-muted-foreground">/</span>
          <span className="text-[#8B7CF6]">{payload[1].value}</span>
        </div>
      )
    }
    return (
      <div className="bg-[#161A20] border border-[#1E2228] px-2.5 py-1.5 rounded-xl shadow-md text-xs font-mono font-bold text-foreground">
        {payload[0].value}
      </div>
    )
  }
  return null
}

export default function HealthPage() {
  const qc = useQueryClient()
  const syncHealth = useSyncHealthToDB()
  const { data: stats } = useDashboardStats()
  const isNative = Capacitor.isNativePlatform()
  const { data: healthData } = useHealthDataForDays(7) // Query last 7 days to match other pages and avoid transaction limits

  // Find the most recent sleep session with stage data for the capsule timeline
  const sleepEntries = healthData?.sleep ?? []
  const lastSleepWithStages = useMemo(
    () => pickLastSleepWithStages(sleepEntries),
    [sleepEntries]
  )

  // Sub-tabs: 'overview' | 'heart' | 'sleep' | 'nutrition' | 'stress' | 'vitals'
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'heart' | 'sleep' | 'nutrition' | 'stress' | 'vitals'>('overview')

  // Sub-grid page indicator for overview vitals (max 6 items per page)
  const [activeGridPage, setActiveGridPage] = useState<number>(0)

  // Selected vital for historical details
  const [selectedVital, setSelectedVital] = useState<'oxygen' | 'pressure' | 'hrv' | 'stress' | 'temp' | 'water' | 'heart' | 'sleep' | null>('heart')

  // Track active tooltip/dot index manually to support instant mobile touch/clicks
  const [chartActiveIndex, setChartActiveIndex] = useState<number | undefined>(undefined)

  // Reset chart selection when vital type changes
  useEffect(() => {
    setChartActiveIndex(undefined)
  }, [selectedVital])

  // Helper for glow outline style on active vitals cards (neon glow effect)
  const getCardStyle = (type: typeof selectedVital, colorOrRgb: string, optRgb?: string) => {
    const isActive = selectedVital === type
    const rgb = optRgb || colorOrRgb
    return {
      borderColor: isActive ? `rgba(${rgb}, 0.75)` : '#1E2228',
      boxShadow: isActive 
        ? `0 0 6px rgba(${rgb}, 0.3), inset 0 0 14px rgba(${rgb}, 0.45)` 
        : 'none'
    }
  }

  // Real data parsed from Health Connect (first item is the most recent)
  const realSpO2 = healthData?.oxygenSat?.[0]?.value ?? null
  const realHRV = healthData?.hrv?.[0]?.value ?? null
  const realTemp = healthData?.bodyTemp?.[0]?.value ?? null
  const realSystolic = healthData?.bloodPressures?.[0]?.systolic ?? null
  const realDiastolic = healthData?.bloodPressures?.[0]?.diastolic ?? null

  // Local state initialized as null. Users can adjust sliders to log manually.
  const [systolic, setSystolic] = useState<number | null>(null)
  const [diastolic, setDiastolic] = useState<number | null>(null)
  const [hrv, setHrv] = useState<number | null>(null)
  const [bloodOxygen, setBloodOxygen] = useState<number | null>(null)
  const [bodyTemp, setBodyTemp] = useState<number | null>(null)
  
  // Sync local states with real Health Connect data when it arrives
  useEffect(() => {
    if (realSystolic !== null) setSystolic(realSystolic)
    if (realDiastolic !== null) setDiastolic(realDiastolic)
  }, [realSystolic, realDiastolic])

  useEffect(() => {
    if (realHRV !== null) setHrv(realHRV)
  }, [realHRV])

  useEffect(() => {
    if (realSpO2 !== null) setBloodOxygen(realSpO2)
  }, [realSpO2])

  useEffect(() => {
    if (realTemp !== null) setBodyTemp(Number(realTemp.toFixed(1)))
  }, [realTemp])

  const [stressLevel, setStressLevel] = useState<number | null>(null)

  // Nutrition & Water logs
  const [waterIntake, setWaterIntake] = useState<number>(0)
  const [meals, setMeals] = useState<{ id: string, name: string, calories: number, time: string }[]>([])
  const [newMealName, setNewMealName] = useState('')
  const [newMealCalories, setNewMealCalories] = useState(250)

  // Guided breathing states
  const [isBreathingActive, setIsBreathingActive] = useState(false)
  const [breathingPhase, setBreathingPhase] = useState<'Вдох' | 'Задержка' | 'Выдох'>('Вдох')
  const [breathingTimer, setBreathingTimer] = useState(4)

  // Clear legacy mock cache once to ensure a clean slate
  useEffect(() => {
    if (!localStorage.getItem('vitals_cleaned_v6')) {
      localStorage.removeItem('vitals_systolic')
      localStorage.removeItem('vitals_diastolic')
      localStorage.removeItem('vitals_hrv')
      localStorage.removeItem('vitals_oxygen')
      localStorage.removeItem('vitals_temp')
      localStorage.removeItem('vitals_stress')
      localStorage.removeItem('vitals_water')
      localStorage.removeItem('vitals_meals')
      localStorage.setItem('vitals_cleaned_v6', 'true')
    } else {
      // If manually set by user in a clean session, load it
      const s = localStorage.getItem('vitals_systolic')
      const d = localStorage.getItem('vitals_diastolic')
      const h = localStorage.getItem('vitals_hrv')
      const o = localStorage.getItem('vitals_oxygen')
      const t = localStorage.getItem('vitals_temp')
      const str = localStorage.getItem('vitals_stress')
      const w = localStorage.getItem('vitals_water')
      const m = localStorage.getItem('vitals_meals')
      if (s) setSystolic(Number(s))
      if (d) setDiastolic(Number(d))
      if (h) setHrv(Number(h))
      if (o) setBloodOxygen(Number(o))
      if (t) setBodyTemp(Number(t))
      if (str) setStressLevel(Number(str))
      if (w) setWaterIntake(Number(w))
      if (m) setMeals(JSON.parse(m))
    }
  }, [])

  // Sync to localStorage
  useEffect(() => { if (systolic !== null) localStorage.setItem('vitals_systolic', systolic.toString()) }, [systolic])
  useEffect(() => { if (diastolic !== null) localStorage.setItem('vitals_diastolic', diastolic.toString()) }, [diastolic])
  useEffect(() => { if (hrv !== null) localStorage.setItem('vitals_hrv', hrv.toString()) }, [hrv])
  useEffect(() => { if (bloodOxygen !== null) localStorage.setItem('vitals_oxygen', bloodOxygen.toString()) }, [bloodOxygen])
  useEffect(() => { if (bodyTemp !== null) localStorage.setItem('vitals_temp', bodyTemp.toString()) }, [bodyTemp])
  useEffect(() => { if (stressLevel !== null) localStorage.setItem('vitals_stress', stressLevel.toString()) }, [stressLevel])
  useEffect(() => { localStorage.setItem('vitals_water', waterIntake.toString()) }, [waterIntake])
  useEffect(() => { localStorage.setItem('vitals_meals', JSON.stringify(meals)) }, [meals])

  // Breathing box timer logic
  useEffect(() => {
    let timerId: any
    if (isBreathingActive) {
      timerId = setInterval(() => {
        setBreathingTimer((prev) => {
          if (prev <= 1) {
            if (breathingPhase === 'Вдох') {
              setBreathingPhase('Задержка')
              return 4
            } else if (breathingPhase === 'Задержка') {
              setBreathingPhase('Выдох')
              return 4
            } else {
              setBreathingPhase('Вдох')
              return 4
            }
          }
          return prev - 1
        })
      }, 1000)
    } else {
      setBreathingTimer(4)
      setBreathingPhase('Вдох')
    }
    return () => clearInterval(timerId)
  }, [isBreathingActive, breathingPhase])

  // Get live DB stats
  const sleepHours = stats?.sleepHours ?? 7.2
  const heartRate = stats?.heartRate ?? 72

  async function handleRefresh() {
    if (isNative) {
      await syncHealth.mutateAsync()
    }
    await qc.invalidateQueries({ queryKey: ['health'] })
    await qc.invalidateQueries({ queryKey: ['dashboard'] })
  }

  // Display strings - showing "—" if not logged and not available in Health Connect
  const currentSpO2Val = realSpO2 !== null ? realSpO2 : bloodOxygen
  const spo2Display = currentSpO2Val !== null ? `${currentSpO2Val}%` : '—'

  const currentSys = realSystolic !== null ? realSystolic : systolic
  const currentDiastolic = realDiastolic !== null ? realDiastolic : diastolic
  const pressureDisplay = currentSys !== null && currentDiastolic !== null ? `${currentSys}/${currentDiastolic}` : '—/—'

  const currentHrvVal = realHRV !== null ? realHRV : hrv
  const hrvDisplay = currentHrvVal !== null ? `${currentHrvVal} мс` : '—'

  const currentStressVal = realHRV !== null 
    ? Math.max(10, Math.min(95, Math.round(100 - (realHRV * 1.1)))) 
    : stressLevel
  const stressDisplay = currentStressVal !== null ? `${currentStressVal}%` : '—'

  const currentTempVal = realTemp !== null ? realTemp : bodyTemp
  const tempDisplay = currentTempVal !== null ? `${currentTempVal.toFixed(1)}°C` : '—'

  // Helper to generate chart details (aggregates multiple day records securely)
  const getVitalDetails = (vitalOverride?: typeof selectedVital) => {
    const vital = vitalOverride || selectedVital
    if (!vital) return null

    const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']

    // Find anchor date (most recent record date) to avoid blank charts if user hasn't synced today
    let anchorDate = new Date()
    
    if (vital === 'heart' && healthData?.heartRates?.length) {
      anchorDate = new Date(healthData.heartRates[healthData.heartRates.length - 1].recordedAt)
    } else if (vital === 'sleep' && healthData?.sleep?.length) {
      anchorDate = new Date(healthData.sleep[healthData.sleep.length - 1].startedAt)
    } else if (vital === 'oxygen' && healthData?.oxygenSat?.length) {
      anchorDate = new Date(healthData.oxygenSat[healthData.oxygenSat.length - 1].recordedAt)
    } else if (vital === 'pressure' && healthData?.bloodPressures?.length) {
      anchorDate = new Date(healthData.bloodPressures[healthData.bloodPressures.length - 1].recordedAt)
    } else if (vital === 'hrv' && healthData?.hrv?.length) {
      anchorDate = new Date(healthData.hrv[healthData.hrv.length - 1].recordedAt)
    } else if (vital === 'temp' && healthData?.bodyTemp?.length) {
      anchorDate = new Date(healthData.bodyTemp[healthData.bodyTemp.length - 1].recordedAt)
    }

    // Interactive handler helper
    const handleChartInteract = (e: any) => {
      if (e && e.activeTooltipIndex !== undefined) {
        setChartActiveIndex(e.activeTooltipIndex)
      }
    }

    const chartProps = {
      activeTooltipIndex: chartActiveIndex,
      onClick: handleChartInteract,
      onMouseMove: handleChartInteract,
      onTouchStart: handleChartInteract
    } as any

    switch (vital) {
      case 'heart': {
        // Intraday Detailed Heart Rate Chart (For the most recent day with data)
        const hasData = (healthData?.heartRates?.length ?? 0) > 0
        let data: { time: string; value: number }[] = []
        let chartTitle = 'Частота сокращений (Пульс)'

        if (hasData && healthData?.heartRates) {
          // Find the latest day with readings
          const latestBpmDate = new Date(healthData.heartRates[healthData.heartRates.length - 1].recordedAt)
          chartTitle = `Пульс за день (${latestBpmDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })})`
          
          // Filter HR readings strictly for this day and sort cronologically
          const rawDayData = healthData.heartRates.filter(r => isSameDay(new Date(r.recordedAt), latestBpmDate))
          
          data = rawDayData.map(r => ({
            time: new Date(r.recordedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
            value: r.bpm
          })).sort((a, b) => a.time.localeCompare(b.time))
        }

        return {
          title: chartTitle,
          color: '#FF5C72',
          hasData: data.length > 0,
          data,
          chart: data.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }} {...chartProps}>
                <defs>
                  <linearGradient id="colorHeart" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF5C72" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#FF5C72" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1E2228" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="time" stroke="#6B6F78" fontSize={9} tickLine={false} />
                <YAxis domain={['dataMin - 5', 'dataMax + 5']} stroke="#6B6F78" fontSize={9} tickLine={false} axisLine={false} width={30} />
                <Tooltip isAnimationActive={false} wrapperStyle={{ pointerEvents: 'none' }} content={<CustomTooltip />} />
                <Area type="monotone" dataKey="value" stroke="#FF5C72" strokeWidth={2} fillOpacity={1} fill="url(#colorHeart)" connectNulls={true} />
              </AreaChart>
            </ResponsiveContainer>
          ) : null
        }
      }
      case 'sleep': {
        const hasData = lastSleepWithStages !== null

        let chartTitle = 'Фазы сна за ночь'
        if (hasData && healthData?.sleep?.length) {
          const lastSession = healthData.sleep[healthData.sleep.length - 1]
          const lastSessionDate = new Date(lastSession.startedAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
          chartTitle = `Фазы сна за ночь (${lastSessionDate})`
        }

        return {
          title: chartTitle,
          color: '#8B7CF6',
          hasData,
          data: [],
          chart: hasData ? (
              <SleepStagesTimeline sleep={lastSleepWithStages!} />
          ) : null
        }
      }
      case 'oxygen': {
        const data = Array.from({ length: 7 }).map((_, i) => {
          const d = subDays(anchorDate, 6 - i)
          const dayReadings = (healthData?.oxygenSat ?? []).filter(
            s => isSameDay(new Date(s.recordedAt), d)
          )
          const avgSpO2 = dayReadings.length > 0
            ? Math.round(dayReadings.reduce((sum, r) => sum + r.value, 0) / dayReadings.length)
            : null
          return {
            day: days[d.getDay()],
            date: format(d, 'd MMM', { locale: ru }),
            value: avgSpO2
          }
        })

        const hasData = data.some(item => item.value !== null)
        return {
          title: 'Насыщение кислородом (SpO2)',
          color: '#22D3C3',
          hasData,
          data,
          chart: hasData ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }} {...chartProps}>
                <defs>
                  <linearGradient id="colorSat" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22D3C3" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#22D3C3" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1E2228" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="#6B6F78" fontSize={9} tickLine={false} />
                <YAxis domain={[90, 100]} stroke="#6B6F78" fontSize={9} tickLine={false} axisLine={false} width={30} />
                <Tooltip isAnimationActive={false} wrapperStyle={{ pointerEvents: 'none' }} content={<CustomTooltip />} />
                <Area type="monotone" dataKey="value" stroke="#22D3C3" strokeWidth={2} fillOpacity={1} fill="url(#colorSat)" connectNulls={true} />
              </AreaChart>
            </ResponsiveContainer>
          ) : null
        }
      }
      case 'pressure': {
        const data = Array.from({ length: 7 }).map((_, i) => {
          const d = subDays(anchorDate, 6 - i)
          const dayReadings = (healthData?.bloodPressures ?? []).filter(
            s => isSameDay(new Date(s.recordedAt), d)
          )
          const avgSys = dayReadings.length > 0
            ? Math.round(dayReadings.reduce((sum, r) => sum + r.systolic, 0) / dayReadings.length)
            : null
          const avgDia = dayReadings.length > 0
            ? Math.round(dayReadings.reduce((sum, r) => sum + r.diastolic, 0) / dayReadings.length)
            : null
          return {
            day: days[d.getDay()],
            date: format(d, 'd MMM', { locale: ru }),
            systolic: avgSys,
            diastolic: avgDia
          }
        })

        const hasData = data.some(item => item.systolic !== null)
        return {
          title: 'Артериальное давление',
          color: '#FF5C72',
          hasData,
          data,
          chart: hasData ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }} {...chartProps}>
                <CartesianGrid stroke="#1E2228" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="#6B6F78" fontSize={9} tickLine={false} />
                <YAxis domain={[50, 160]} stroke="#6B6F78" fontSize={9} tickLine={false} axisLine={false} width={30} />
                <Tooltip contentStyle={{ background: '#161A20', border: '1px solid #1E2228', borderRadius: '12px' }} />
                <Line type="monotone" dataKey="systolic" stroke="#FF5C72" strokeWidth={2} dot={{ r: 3 }} name="Систолическое" connectNulls={true} />
                <Line type="monotone" dataKey="diastolic" stroke="#8B7CF6" strokeWidth={2} dot={{ r: 3 }} name="Диастолическое" connectNulls={true} />
              </LineChart>
            </ResponsiveContainer>
          ) : null
        }
      }
      case 'hrv': {
        const data = Array.from({ length: 7 }).map((_, i) => {
          const d = subDays(anchorDate, 6 - i)
          const dayReadings = (healthData?.hrv ?? []).filter(
            s => isSameDay(new Date(s.recordedAt), d)
          )
          const avgHrv = dayReadings.length > 0
            ? Math.round(dayReadings.reduce((sum, r) => sum + r.value, 0) / dayReadings.length)
            : null
          return {
            day: days[d.getDay()],
            date: format(d, 'd MMM', { locale: ru }),
            value: avgHrv
          }
        })

        const hasData = data.some(item => item.value !== null)
        return {
          title: 'Вариабельность пульса (HRV)',
          color: '#FFB648',
          hasData,
          data,
          chart: hasData ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }} {...chartProps}>
                <defs>
                  <linearGradient id="colorHrv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FFB648" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#FFB648" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1E2228" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="#6B6F78" fontSize={9} tickLine={false} />
                <YAxis domain={[30, 110]} stroke="#6B6F78" fontSize={9} tickLine={false} axisLine={false} width={30} />
                <Tooltip isAnimationActive={false} wrapperStyle={{ pointerEvents: 'none' }} content={<CustomTooltip />} />
                <Area type="monotone" dataKey="value" stroke="#FFB648" strokeWidth={2} fillOpacity={1} fill="url(#colorHrv)" connectNulls={true} />
              </AreaChart>
            </ResponsiveContainer>
          ) : null
        }
      }
      case 'stress': {
        const data = Array.from({ length: 7 }).map((_, i) => {
          const d = subDays(anchorDate, 6 - i)
          const isToday = i === 6
          return {
            day: days[d.getDay()],
            date: format(d, 'd MMM', { locale: ru }),
            value: isToday ? (currentStressVal ?? 0) : 0
          }
        })
        const hasData = currentStressVal !== null
        return {
          title: 'Индекс стресса',
          color: '#8B7CF6',
          hasData,
          data,
          chart: hasData ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }} {...chartProps}>
                <defs>
                  <linearGradient id="colorStress" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B7CF6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#8B7CF6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1E2228" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="#6B6F78" fontSize={9} tickLine={false} />
                <YAxis domain={[0, 100]} stroke="#6B6F78" fontSize={9} tickLine={false} axisLine={false} width={30} />
                <Tooltip isAnimationActive={false} wrapperStyle={{ pointerEvents: 'none' }} content={<CustomTooltip />} />
                <Area type="monotone" dataKey="value" stroke="#8B7CF6" strokeWidth={2} fillOpacity={1} fill="url(#colorStress)" connectNulls={true} />
              </AreaChart>
            </ResponsiveContainer>
          ) : null
        }
      }
      case 'temp': {
        const data = Array.from({ length: 7 }).map((_, i) => {
          const d = subDays(anchorDate, 6 - i)
          const dayReadings = (healthData?.bodyTemp ?? []).filter(
            s => isSameDay(new Date(s.recordedAt), d)
          )
          const avgTemp = dayReadings.length > 0
            ? Number((dayReadings.reduce((sum, r) => sum + r.value, 0) / dayReadings.length).toFixed(1))
            : null
          return {
            day: days[d.getDay()],
            date: format(d, 'd MMM', { locale: ru }),
            value: avgTemp
          }
        })

        const hasData = data.some(item => item.value !== null)
        return {
          title: 'Температура тела',
          color: '#FF8A5C',
          hasData,
          data,
          chart: hasData ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }} {...chartProps}>
                <defs>
                  <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF8A5C" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#FF8A5C" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1E2228" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="#6B6F78" fontSize={9} tickLine={false} />
                <YAxis domain={[35.5, 38.5]} stroke="#6B6F78" fontSize={9} tickLine={false} axisLine={false} width={30} />
                <Tooltip isAnimationActive={false} wrapperStyle={{ pointerEvents: 'none' }} content={<CustomTooltip />} />
                <Area type="monotone" dataKey="value" stroke="#FF8A5C" strokeWidth={2} fillOpacity={1} fill="url(#colorTemp)" connectNulls={true} />
              </AreaChart>
            </ResponsiveContainer>
          ) : null
        }
      }
      case 'water': {
        const data = Array.from({ length: 7 }).map((_, i) => {
          const d = subDays(anchorDate, 6 - i)
          const isToday = i === 6
          return {
            day: days[d.getDay()],
            date: format(d, 'd MMM', { locale: ru }),
            value: isToday ? waterIntake : 0
          }
        })
        const hasData = waterIntake > 0
        return {
          title: 'Гидратация (Водный баланс)',
          color: '#22D3C3',
          hasData,
          data,
          chart: hasData ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }} {...chartProps}>
                <CartesianGrid stroke="#1E2228" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="#6B6F78" fontSize={9} tickLine={false} />
                <YAxis domain={[0, 3000]} stroke="#6B6F78" fontSize={9} tickLine={false} axisLine={false} width={30} />
                <Tooltip isAnimationActive={false} wrapperStyle={{ pointerEvents: 'none' }} content={<CustomTooltip />} />
                <Bar dataKey="value" fill="#22D3C3" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : null
        }
      }
    }
  }

  const detailInfo = getVitalDetails()

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="space-y-4 pb-8 pt-0.5">
        
        {/* Horizontal Sub-Tabs Selector */}
        <div className="flex gap-2 overflow-x-auto pb-1.5 scrollbar-none -mx-4 px-4 shrink-0">
          {[
            { id: 'overview', name: 'Обзор', icon: <Activity className="w-3.5 h-3.5" /> },
            { id: 'heart', name: 'Сердце', icon: <HeartIcon className="w-3.5 h-3.5" /> },
            { id: 'sleep', name: 'Сон', icon: <Moon className="w-3.5 h-3.5" /> },
            { id: 'nutrition', name: 'Питание', icon: <Apple className="w-3.5 h-3.5" /> },
            { id: 'stress', name: 'Стресс', icon: <Brain className="w-3.5 h-3.5" /> },
            { id: 'vitals', name: 'Витальные', icon: <Thermometer className="w-3.5 h-3.5" /> }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveSubTab(tab.id as any)
                setSelectedVital(tab.id === 'overview' ? 'heart' : null) // Auto-select heart rate on Overview
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-tight shrink-0 transition-all border ${
                activeSubTab === tab.id 
                  ? 'bg-[#15302C] text-[#22D3C3] border-[#22D3C3]/20 shadow-sm' 
                  : 'bg-card text-muted-foreground hover:text-foreground border-transparent'
              }`}
            >
              {tab.icon}
              <span>{tab.name}</span>
            </button>
          ))}
        </div>

        {/* SUB-TAB 1: OVERVIEW */}
        {activeSubTab === 'overview' && (
          <div className="space-y-4 animate-fade-in flex flex-col">
            
            {/* Swipeable Grid Pages Container */}
            <div className="flex flex-col gap-2">
              <div 
                className="w-full flex overflow-x-auto snap-x snap-mandatory scrollbar-none snap-always gap-4 px-0.5 py-3 -my-3"
                onScroll={(e) => {
                  const container = e.currentTarget
                  const scrollPosition = container.scrollLeft
                  const itemWidth = container.clientWidth
                  if (itemWidth > 0) {
                    const index = Math.round(scrollPosition / itemWidth)
                    if (index !== activeGridPage) {
                      setActiveGridPage(index)
                    }
                  }
                }}
              >
                
                {/* PAGE 1: 6 MAIN VITALS */}
                <div className="min-w-full snap-start grid grid-cols-2 gap-2.5 shrink-0">
                  {/* Heart Rate */}
                  <div 
                    onClick={() => setSelectedVital('heart')}
                    style={getCardStyle('heart', '#FF5C72', '255, 92, 114')}
                    className="bg-card p-3 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between h-[82px] active:scale-[0.97] hover:border-[#FF5C72]/50"
                  >
                    <div className="flex justify-between items-center text-muted-foreground text-[10px] font-semibold leading-none">
                      <span>ПУЛЬС (ЧСС)</span>
                      <HeartIcon className="w-3.5 h-3.5 text-[#FF5C72]" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1 leading-none">
                      <span className="text-xl font-bold text-foreground font-mono">{heartRate} уд/м</span>
                      <span className="text-[9px] text-[#6B6F78] font-mono">Реальный</span>
                    </div>
                    <div className="w-full bg-background/60 h-1.5 rounded-full overflow-hidden mt-1">
                      <div className="bg-[#FF5C72] h-full" style={{ width: `${Math.min(100, (heartRate / 180) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Sleep */}
                  <div 
                    onClick={() => setSelectedVital('sleep')}
                    style={getCardStyle('sleep', '139, 124, 246')}
                    className="bg-card p-3 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between h-[82px] active:scale-[0.97] hover:border-[#8B7CF6]/50"
                  >
                    <div className="flex justify-between items-center text-muted-foreground text-[10px] font-semibold leading-none">
                      <span>СОН</span>
                      <Moon className="w-3.5 h-3.5 text-[#8B7CF6]" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1 leading-none">
                      <span className="text-xl font-bold text-foreground font-mono">{sleepHours.toFixed(1)} ч</span>
                      <span className="text-[9px] text-[#6B6F78] font-mono">Реальный</span>
                    </div>
                    <div className="w-full bg-background/60 h-1.5 rounded-full overflow-hidden mt-1">
                      <div className="bg-[#8B7CF6] h-full" style={{ width: `${Math.min(100, (sleepHours / 10) * 100)}%` }} />
                    </div>
                  </div>

                  {/* SpO2 */}
                  <div 
                    onClick={() => setSelectedVital('oxygen')}
                    style={getCardStyle('oxygen', '34, 211, 195')}
                    className="bg-card p-3 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between h-[82px] active:scale-[0.97] hover:border-[#22D3C3]/50"
                  >
                    <div className="flex justify-between items-center text-muted-foreground text-[10px] font-semibold leading-none">
                      <span>КИСЛОРОД (SpO2)</span>
                      <Activity className="w-3.5 h-3.5 text-[#22D3C3]" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1 leading-none">
                      <span className="text-xl font-bold text-foreground font-mono">{spo2Display}</span>
                      <span className="text-[9px] text-[#6B6F78] font-mono">{realSpO2 !== null ? 'Реал.' : (bloodOxygen !== null ? 'Ручной' : '—')}</span>
                    </div>
                    <div className="w-full bg-background/60 h-1.5 rounded-full overflow-hidden mt-1">
                      <div className="bg-[#22D3C3] h-full" style={{ width: `${currentSpO2Val !== null ? currentSpO2Val : 0}%` }} />
                    </div>
                  </div>

                  {/* Blood Pressure */}
                  <div 
                    onClick={() => setSelectedVital('pressure')}
                    style={getCardStyle('pressure', '255, 92, 114')}
                    className="bg-card p-3 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between h-[82px] active:scale-[0.97] hover:border-[#FF5C72]/50"
                  >
                    <div className="flex justify-between items-center text-muted-foreground text-[10px] font-semibold leading-none">
                      <span>ДАВЛЕНИЕ</span>
                      <HeartIcon className="w-3.5 h-3.5 text-[#FF5C72]" />
                    </div>
                    <div className="flex items-baseline gap-0.5 mt-1 leading-none">
                      <span className="text-xl font-bold text-foreground font-mono">{pressureDisplay}</span>
                      <span className="text-[8px] text-muted-foreground font-mono ml-0.5">{realSystolic !== null ? 'Реал.' : (systolic !== null ? 'Ручной' : '—')}</span>
                    </div>
                    <span className="text-[9px] text-muted-foreground font-semibold leading-none truncate">
                      {currentSys && currentSys <= 125 ? "Оптимальное" : currentSys && currentSys > 139 ? "Гипертония" : currentSys ? "Мягкая гипертензия" : "Нет замеров"}
                    </span>
                  </div>

                  {/* Stress */}
                  <div 
                    onClick={() => setSelectedVital('stress')}
                    style={getCardStyle('stress', '139, 124, 246')}
                    className="bg-card p-3 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between h-[82px] active:scale-[0.97] hover:border-[#8B7CF6]/50"
                  >
                    <div className="flex justify-between items-center text-muted-foreground text-[10px] font-semibold leading-none">
                      <span>СТРЕСС</span>
                      <Brain className="w-3.5 h-3.5 text-[#8B7CF6]" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1 leading-none">
                      <span className="text-xl font-bold text-foreground font-mono">{stressDisplay}</span>
                      <span className="text-[9px] text-muted-foreground font-mono">{realHRV !== null ? 'Расчет по HRV' : (stressLevel !== null ? 'Ручной' : '—')}</span>
                    </div>
                    <div className="w-full bg-background/60 h-1.5 rounded-full overflow-hidden mt-1">
                      <div 
                        className={`h-full transition-all duration-500 ${currentStressVal && currentStressVal > 60 ? 'bg-[#FF5C72]' : currentStressVal && currentStressVal > 35 ? 'bg-[#FFB648]' : 'bg-[#8B7CF6]'}`} 
                        style={{ width: `${currentStressVal !== null ? currentStressVal : 0}%` }} 
                      />
                    </div>
                  </div>

                  {/* Temp */}
                  <div 
                    onClick={() => setSelectedVital('temp')}
                    style={getCardStyle('temp', '255, 138, 92')}
                    className="bg-card p-3 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between h-[82px] active:scale-[0.97] hover:border-[#FF8A5C]/50"
                  >
                    <div className="flex justify-between items-center text-muted-foreground text-[10px] font-semibold leading-none">
                      <span>ТЕМПЕРАТУРА ТЕЛА</span>
                      <Thermometer className="w-3.5 h-3.5 text-[#FF8A5C]" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1 leading-none">
                      <span className="text-xl font-bold text-foreground font-mono">{tempDisplay}</span>
                      <span className="text-[9px] text-muted-foreground font-mono">{realTemp !== null ? 'Реал.' : (bodyTemp !== null ? 'Ручной' : '—')}</span>
                    </div>
                    <span className={`text-[9px] font-semibold leading-none truncate ${currentTempVal && currentTempVal > 37.2 ? 'text-[#FF5C72]' : 'text-muted-foreground'}`}>
                      {currentTempVal && currentTempVal > 37.2 ? "Субфебрильная" : currentTempVal && currentTempVal < 36.0 ? "Пониженная" : currentTempVal ? "В норме" : "Нет замеров"}
                    </span>
                  </div>
                </div>

                {/* PAGE 2: EXTRA 2 VITALS (HRV & Water) */}
                <div className="min-w-full snap-start grid grid-cols-2 gap-2.5 shrink-0">
                  {/* HRV */}
                  <div 
                    onClick={() => setSelectedVital('hrv')}
                    style={getCardStyle('hrv', '255, 182, 72')}
                    className="bg-card p-3 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between h-[82px] active:scale-[0.97] hover:border-[#FFB648]/50"
                  >
                    <div className="flex justify-between items-center text-muted-foreground text-[10px] font-semibold leading-none">
                      <span>ВАРИАБЕЛЬНОСТЬ</span>
                      <TrendingUp className="w-3.5 h-3.5 text-[#FFB648]" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1 leading-none">
                      <span className="text-xl font-bold text-foreground font-mono">{hrvDisplay}</span>
                      <span className="text-[9px] text-muted-foreground font-mono">{realHRV !== null ? 'Реал.' : (hrv !== null ? 'Ручной' : '—')}</span>
                    </div>
                    <span className="text-[9px] text-[#FFB648] font-semibold leading-none truncate">
                      {currentHrvVal && currentHrvVal > 50 ? "Высокий тонус ВНС" : currentHrvVal ? "Требует отдыха" : "Нет замеров"}
                    </span>
                  </div>

                  {/* Water intake */}
                  <div 
                    onClick={() => setSelectedVital('water')}
                    style={getCardStyle('water', '34, 211, 195')}
                    className="bg-card p-3 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between h-[82px] active:scale-[0.97] hover:border-[#22D3C3]/50"
                  >
                    <div className="flex justify-between items-center text-muted-foreground text-[10px] font-semibold leading-none">
                      <span>ГИДРАТАЦИЯ</span>
                      <Droplet className="w-3.5 h-3.5 text-[#22D3C3]" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1 leading-none">
                      <span className="text-xl font-bold text-foreground font-mono">{waterIntake}</span>
                      <span className="text-[9px] text-muted-foreground font-mono">/ 2500 мл</span>
                    </div>
                    <div className="w-full bg-background/60 h-1.5 rounded-full overflow-hidden mt-1">
                      <div className="bg-[#22D3C3] h-full" style={{ width: `${Math.min(100, (waterIntake / 2500) * 100)}%` }} />
                    </div>
                  </div>
                </div>

              </div>

              {/* Grid Page Dots Indicator */}
              <div className="flex justify-center gap-1.5 mt-1 shrink-0">
                <div className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${activeGridPage === 0 ? 'bg-[#22D3C3] w-3.5' : 'bg-muted/60'}`} />
                <div className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${activeGridPage === 1 ? 'bg-[#22D3C3] w-3.5' : 'bg-muted/60'}`} />
              </div>
            </div>

            {/* DYNAMIC VITAL DETAIL WINDOW (Charts only, no weekly history logs list) */}
            {selectedVital && detailInfo && (
              <Card className="border border-border bg-[#161A20] animate-fade-in relative rounded-[20px]">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-1.5">
                    <Activity className="w-4 h-4" style={{ color: detailInfo.color }} />
                    {detailInfo.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Dynamic Recharts Visualization or Empty placeholder */}
                  {detailInfo.hasData ? (
                    <div className="h-52 w-full relative">
                      {detailInfo.chart}
                    </div>
                  ) : (
                    <div className="h-40 w-full flex flex-col items-center justify-center border border-dashed border-border rounded-xl text-center p-4">
                      <span className="text-2xl mb-1">📊</span>
                      <p className="text-xs text-foreground font-semibold">Нет записей</p>
                      <p className="text-[10px] text-muted-foreground max-w-[220px] mt-0.5 leading-normal">
                        Данные за последние 7 дней не найдены в Google Health Connect. Запишите показатели через умные часы.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* SUB-TAB 2: HEART */}
        {activeSubTab === 'heart' && (
          <div className="space-y-4 animate-fade-in">
            {/* ECG Live wave */}
            <Card className="border-none bg-card">
              <CardContent className="p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-mono font-semibold text-muted-foreground uppercase">Режим ЭКГ (LIVE)</span>
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-mono text-emerald-500 uppercase">LIVE</span>
                  </div>
                </div>
                
                <div className="h-24 bg-background/50 rounded-lg flex items-center justify-center p-2 border border-border relative overflow-hidden">
                  <svg viewBox="0 0 100 30" className="w-full h-14 text-[#FF5C72]">
                    <path
                      d="M 0 15 L 15 15 L 20 15 L 25 5 L 28 25 L 32 15 L 45 15 L 50 10 L 53 20 L 56 15 L 70 15 L 75 0 L 78 30 L 82 15 L 100 15"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="animate-pulse"
                    />
                  </svg>
                  <div className="absolute top-2 right-3 flex items-center gap-1.5">
                    <HeartIcon className="w-4 h-4 text-[#FF5C72] fill-[#FF5C72]/20 animate-ping" />
                    <span className="text-base font-bold text-foreground font-mono">{heartRate} bpm</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Heart rates zones card */}
            <Card className="bg-card">
              <CardContent className="p-4 space-y-3">
                <span className="text-xs font-mono font-semibold text-muted-foreground uppercase block">Зоны ЧСС</span>
                <div className="space-y-2.5">
                  {zones.map(z => (
                    <div key={z.zone} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: z.color }} />
                        <span>{z.zone}</span>
                      </div>
                      <span className="text-muted-foreground font-mono">{z.range} уд/м</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* SUB-TAB 3: SLEEP */}
        {activeSubTab === 'sleep' && (
          <div className="space-y-4 animate-fade-in">
            <Card className="bg-card">
              <CardContent className="p-5 text-center space-y-1">
                <span className="text-3xl font-black text-[#8B7CF6] font-mono">{sleepHours.toFixed(1)}ч</span>
                <p className="text-xs text-muted-foreground">Длительность ночного сна</p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-[#161A20] rounded-[20px]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  <Moon className="w-4 h-4 text-[#8B7CF6]" />
                  Фазы сна (последняя ночь)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                {lastSleepWithStages ? (
                  <SleepStagesTimeline sleep={lastSleepWithStages} />
                ) : (
                  <p className="text-xs text-muted-foreground text-center py-10">Нет данных о фазах сна</p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* SUB-TAB 4: NUTRITION & WATER */}
        {activeSubTab === 'nutrition' && (
          <div className="space-y-4 animate-fade-in">
            {/* Water Tracker */}
            <Card className="bg-card">
              <CardContent className="p-4 space-y-3">
                <div className="flex justify-between items-center text-xs font-mono font-semibold text-muted-foreground uppercase">
                  <span>Водный баланс</span>
                  <span className="text-[#22D3C3] font-bold">{waterIntake} / 2500 мл</span>
                </div>

                <div className="flex items-center gap-4">
                  {/* Hydration visualization */}
                  <div className="w-14 h-14 rounded-2xl bg-background border border-border flex flex-col justify-end items-center relative overflow-hidden">
                    <div 
                      className="bg-[#22D3C3]/30 w-full transition-all duration-500" 
                      style={{ height: `${Math.min(100, (waterIntake / 2500) * 100)}%` }} 
                    />
                    <Droplet className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 text-[#22D3C3] z-10" />
                  </div>

                  {/* Water Quick Actions */}
                  <div className="flex-1 grid grid-cols-3 gap-2">
                    <button
                      onClick={() => setWaterIntake(prev => Math.min(4000, prev + 250))}
                      className="py-2.5 rounded-lg bg-[#15302C] hover:bg-[#1f4a44] text-[#22D3C3] text-xs font-bold border border-[#22D3C3]/10 active:scale-95 transition-all flex flex-col items-center justify-center"
                    >
                      <Coffee className="w-4 h-4 mb-1" />
                      <span>+250 мл</span>
                    </button>
                    <button
                      onClick={() => setWaterIntake(prev => Math.min(4000, prev + 500))}
                      className="py-2.5 rounded-lg bg-[#15302C] hover:bg-[#1f4a44] text-[#22D3C3] text-xs font-bold border border-[#22D3C3]/10 active:scale-95 transition-all flex flex-col items-center justify-center"
                    >
                      <Droplet className="w-4 h-4 mb-1" />
                      <span>+500 мл</span>
                    </button>
                    <button
                      onClick={() => setWaterIntake(0)}
                      className="py-2.5 rounded-lg bg-background hover:bg-background/80 text-muted-foreground text-xs font-bold active:scale-95 transition-all flex items-center justify-center"
                    >
                      <span>Сброс</span>
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Meals journal */}
            <Card className="bg-card">
              <CardContent className="p-4 space-y-3">
                <div className="flex justify-between items-center text-xs font-mono font-semibold text-muted-foreground uppercase">
                  <span>Прием пищи</span>
                  <span className="text-[#FF8A5C] font-bold">
                    Всего: {meals.reduce((sum, m) => sum + m.calories, 0)} ккал
                  </span>
                </div>

                {/* Log meal inputs */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Название еды (например, Яблоко)"
                    value={newMealName}
                    onChange={(e) => setNewMealName(e.target.value)}
                    className="flex-1 text-xs bg-background rounded-lg p-2 text-foreground placeholder:text-muted-foreground border border-border focus:outline-none"
                  />
                  <div className="w-20 flex items-center bg-background rounded-lg border border-border px-1.5 text-xs">
                    <input
                      type="number"
                      min="0"
                      value={newMealCalories}
                      onChange={(e) => setNewMealCalories(Math.max(0, Number(e.target.value)))}
                      className="w-full bg-transparent py-1.5 focus:outline-none text-foreground text-center font-bold"
                    />
                    <span className="text-[9px] text-muted-foreground ml-0.5">ккал</span>
                  </div>
                  <button
                    onClick={() => {
                      if (!newMealName.trim()) return
                      const now = new Date()
                      const timeStr = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
                      const item = {
                        id: Date.now().toString(),
                        name: newMealName,
                        calories: newMealCalories,
                        time: timeStr
                      }
                      setMeals([...meals, item])
                      setNewMealName('')
                    }}
                    className="p-2 px-3 rounded-lg bg-[#FF8A5C] hover:bg-[#e07548] text-slate-950 font-bold text-xs active:scale-95 transition-all shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Logged meals list */}
                <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-0.5">
                  {meals.length === 0 ? (
                    <p className="text-center py-4 text-xs text-muted-foreground">Нет записей о еде за сегодня</p>
                  ) : (
                    meals.map((m) => (
                      <div key={m.id} className="bg-background px-3 py-2 rounded-xl border border-border flex items-center justify-between">
                        <div className="min-w-0">
                          <p className="text-xs text-foreground font-semibold truncate">{m.name}</p>
                          <p className="text-[10px] text-muted-foreground font-mono mt-0.5">{m.time} • {m.calories} ккал</p>
                        </div>
                        <button
                          onClick={() => setMeals(meals.filter(item => item.id !== m.id))}
                          className="text-muted-foreground hover:text-[#FF5C72] p-1.5 transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* SUB-TAB 5: STRESS & COPE */}
        {activeSubTab === 'stress' && (
          <div className="space-y-4 animate-fade-in">
            {/* Guided breathing anti-stress */}
            <Card className="bg-card">
              <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-full flex justify-between items-center text-xs font-mono font-semibold text-muted-foreground uppercase">
                  <span>Антистресс упражнение</span>
                  <span className="text-[#8B7CF6]">Техника 4-4-4</span>
                </div>

                {/* Breathing lungs circle animation */}
                <div className="relative flex items-center justify-center h-32 w-32">
                  <div 
                    className={`absolute rounded-full bg-[#8B7CF6]/10 border border-[#8B7CF6]/20 transition-all duration-1000 flex items-center justify-center ${
                      isBreathingActive 
                        ? (breathingPhase === 'Вдох' ? 'scale-125 w-28 h-28 bg-[#8B7CF6]/20' : breathingPhase === 'Выдох' ? 'scale-75 w-20 h-20 bg-[#8B7CF6]/5' : 'scale-110 w-24 h-24 bg-[#8B7CF6]/30')
                        : 'w-22 h-22'
                    }`}
                  />
                  <div className="z-10 flex flex-col items-center justify-center">
                    <span className="text-xs font-bold text-foreground transition-all">{isBreathingActive ? breathingPhase : "Готов"}</span>
                    <span className="text-sm font-bold text-[#8B7CF6] font-mono mt-0.5">{isBreathingActive ? `${breathingTimer} c` : "4-4-4"}</span>
                  </div>
                </div>

                <button
                  onClick={() => setIsBreathingActive(!isBreathingActive)}
                  className={`w-full py-2.5 rounded-lg text-xs font-bold transition-all ${
                    isBreathingActive 
                      ? 'bg-[#FF5C72] hover:bg-[#e04d62] text-white' 
                      : 'bg-[#8B7CF6] hover:bg-[#7264df] text-white'
                  }`}
                >
                  {isBreathingActive ? "Остановить дыхание" : "Начать дыхательную сессию"}
                </button>
              </CardContent>
            </Card>

            {/* Stress level sliders */}
            <Card className="bg-card">
              <CardContent className="p-4 space-y-3">
                <span className="text-xs font-mono font-semibold text-muted-foreground uppercase block">Уровень стресса</span>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground font-mono">Индекс стресса</span>
                    <span className="font-mono font-bold text-[#8B7CF6]">{stressLevel ?? 30}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="100" step="1" 
                    value={stressLevel ?? 30} 
                    onChange={(e) => setStressLevel(Number(e.target.value))}
                    className="w-full accent-[#8B7CF6] h-1.5 rounded bg-secondary cursor-pointer"
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* SUB-TAB 6: VITALS */}
        {activeSubTab === 'vitals' && (
          <div className="space-y-4 animate-fade-in">
            {/* SpO2 and Temp sliders */}
            <Card className="bg-card">
              <CardContent className="p-4 space-y-4">
                <span className="text-xs font-mono font-semibold text-muted-foreground uppercase block">Регулировка витальных маркеров</span>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground font-mono">Систолическое давление</span>
                      <span className="font-mono font-bold text-foreground">{systolic !== null ? `${systolic} мм рт.` : '—'}</span>
                    </div>
                    <input 
                      type="range" min="90" max="180" step="1" 
                      value={systolic ?? 120} 
                      onChange={(e) => setSystolic(Number(e.target.value))}
                      className="w-full accent-primary h-1.5 rounded bg-secondary cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground font-mono">Диастолическое давление</span>
                      <span className="font-mono font-bold text-muted-foreground">{diastolic !== null ? `${diastolic} мм рт.` : '—'}</span>
                    </div>
                    <input 
                      type="range" min="55" max="110" step="1" 
                      value={diastolic ?? 80} 
                      onChange={(e) => setDiastolic(Number(e.target.value))}
                      className="w-full accent-primary h-1.5 rounded bg-secondary cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground font-mono flex items-center gap-1">Вариабельность (HRV)</span>
                      <span className="font-mono font-bold text-[#FFB648]">{hrv !== null ? `${hrv} мс` : '—'}</span>
                    </div>
                    <input 
                      type="range" min="15" max="120" step="1" 
                      value={hrv ?? 60} 
                      onChange={(e) => setHrv(Number(e.target.value))}
                      className="w-full accent-[#FFB648] h-1.5 rounded bg-secondary cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground font-mono">Кислород в крови (SpO2)</span>
                      <span className={`font-mono font-bold ${bloodOxygen !== null && bloodOxygen < 95 ? 'text-[#FF5C72]' : 'text-[#22D3C3]'}`}>
                        {bloodOxygen !== null ? `${bloodOxygen}%` : '—'}
                      </span>
                    </div>
                    <input 
                      type="range" min="88" max="100" step="1" 
                      value={bloodOxygen ?? 98} 
                      onChange={(e) => setBloodOxygen(Number(e.target.value))}
                      className="w-full accent-[#22D3C3] h-1.5 rounded bg-secondary cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground font-mono">Температура тела</span>
                      <span className={`font-mono font-bold ${bodyTemp !== null && (bodyTemp > 37.2 || bodyTemp < 35.8) ? 'text-[#FF5C72]' : 'text-[#FF8A5C]'}`}>
                        {bodyTemp !== null ? `${bodyTemp} °C` : '—'}
                      </span>
                    </div>
                    <input 
                      type="range" min="35.0" max="41.0" step="0.1" 
                      value={bodyTemp ?? 36.6} 
                      onChange={(e) => setBodyTemp(Number(e.target.value))}
                      className="w-full accent-[#FF8A5C] h-1.5 rounded bg-secondary cursor-pointer"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Diagnostic warning messages */}
            {bodyTemp !== null && bodyTemp > 37.2 && (
              <div className="p-3 rounded-xl bg-[#211517] border border-[#331F21] text-[#FF5C72] text-xs leading-relaxed">
                ⚠️ <strong>Выявлен субфебрилитет / Лихорадка ({bodyTemp}°C):</strong> Температура тела превышает норму. Рекомендуется ограничить тренировки, пить больше чистой воды & обратиться к терапевту.
              </div>
            )}

            {bloodOxygen !== null && bloodOxygen < 95 && (
              <div className="p-3 rounded-xl bg-[#211517] border border-[#331F21] text-[#FF5C72] text-xs leading-relaxed">
                ⚠️ <strong>Гипоксическое состояние (SpO2 {bloodOxygen}%):</strong> Сатурация ниже 95% указывает на недостаток кислорода в артериальной крови. Рекомендуется глубокое ровное дыхание на свежем воздухе.
              </div>
            )}

            {bodyTemp !== null && bloodOxygen !== null && bodyTemp <= 37.2 && bloodOxygen >= 95 && (
              <div className="p-3 rounded-xl bg-[#112423]/40 border border-[#1F3330]/40 text-[#22D3C3] text-xs leading-relaxed">
                ✅ <strong>Показатели в норме:</strong> Температура тела и насыщение кислородом стабильны. Ваш организм готов к повседневным физическим нагрузкам.
              </div>
            )}
          </div>
        )}

      </div>
    </PullToRefresh>
  )
}
