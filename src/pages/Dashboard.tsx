import { useState } from 'react'
import { useDashboardStats, useSyncHealthToDB, useHealthConnectAvailable, useHealthDataForDays } from '@/hooks/useDB'
import { Card, CardContent } from '@/components/ui/card'
import { Heart, Activity, Moon, Dumbbell, Sparkles, Footprints, Flame, Clock } from 'lucide-react'
import { PullToRefresh } from '@/components/ui/pull-to-refresh'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

export default function Dashboard() {
  const qc = useQueryClient()
  const { data: stats } = useDashboardStats()
  const syncHealth = useSyncHealthToDB()
  const hasHealthConnect = useHealthConnectAvailable()
  const { data: weeklyData } = useHealthDataForDays(7)

  // Sub-navigation & Interactive states from layout
  const [hoveredRing, setHoveredRing] = useState<'steps' | 'active' | 'calories' | null>(null)
  const [activeTipIndex, setActiveTipIndex] = useState<number>(0)

  // Real Database / Health Connect stats
  const hr = stats?.heartRate ?? null
  const steps = stats?.stepsToday ?? 0
  const sleep = stats?.sleepHours ?? 0
  const wrkCount = stats?.workoutsWeek ?? 0
  
  // Calculate active minutes from weekly workouts (or today's if any)
  const workoutsToday = weeklyData?.workouts?.filter(w => {
    const today = new Date()
    const wDate = new Date(w.startedAt)
    return wDate.getDate() === today.getDate() &&
           wDate.getMonth() === today.getMonth() &&
           wDate.getFullYear() === today.getFullYear()
  }) ?? []
  
  const activeMins = workoutsToday.reduce((sum, w) => sum + (w.durationMinutes ?? 30), 0)
  const calories = workoutsToday.reduce((sum, w) => sum + (w.caloriesBurned ?? 150), 0)

  // Goals
  const stepsGoal = 10000
  const activeMinsGoal = 60
  const caloriesGoal = 600

  // Percentages
  const stepsPercent = Math.min(100, Math.round((steps / stepsGoal) * 100)) || 0
  const activePercent = Math.min(100, Math.round((activeMins / activeMinsGoal) * 100)) || 0
  const caloriesPercent = Math.min(100, Math.round((calories / caloriesGoal) * 100)) || 0
  const overallPercent = Math.round((stepsPercent + activePercent + caloriesPercent) / 3)

  async function handleRefresh() {
    if (hasHealthConnect) {
      await syncHealth.mutateAsync()
    }
    await qc.invalidateQueries({ queryKey: ['dashboard'] })
    await qc.invalidateQueries({ queryKey: ['health'] })
  }

  // Concentric rings configuration
  const outerR = 50
  const outerCirc = 2 * Math.PI * outerR
  const outerOffset = outerCirc - (stepsPercent / 100) * outerCirc

  const middleR = 39
  const middleCirc = 2 * Math.PI * middleR
  const middleOffset = middleCirc - (activePercent / 100) * middleCirc

  const innerR = 28
  const innerCirc = 2 * Math.PI * innerR
  const innerOffset = innerCirc - (caloriesPercent / 100) * innerCirc

  const outerStrokeWidth = hoveredRing === 'steps' ? 9.5 : (hoveredRing === null ? 7.5 : 5.5)
  const middleStrokeWidth = hoveredRing === 'active' ? 9.5 : (hoveredRing === null ? 7.5 : 5.5)
  const innerStrokeWidth = hoveredRing === 'calories' ? 9.5 : (hoveredRing === null ? 7.5 : 5.5)

  const outerOpacity = hoveredRing === 'steps' ? 1 : (hoveredRing === null ? 1 : 0.4)
  const middleOpacity = hoveredRing === 'active' ? 1 : (hoveredRing === null ? 1 : 0.4)
  const innerOpacity = hoveredRing === 'calories' ? 1 : (hoveredRing === null ? 1 : 0.4)

  // Dynamic AI health recommendations based on real telemetry
  const aiTips = [
    {
      id: 'steps',
      title: 'Шаги',
      icon: <Footprints className="w-4 h-4 text-[#22D3C3]" />,
      desc: steps >= stepsGoal 
        ? 'Отличная работа! Цель по шагам достигнута. Двигательный тонус в норме.' 
        : `Осталось ${((stepsGoal - steps) > 0 ? (stepsGoal - steps) : 0).toLocaleString('ru-RU')} ш. до цели. Легкая прогулка поможет закрыть кольцо.`,
      colorBg: 'bg-[#15211F]/65',
      colorBorder: 'border-[#1F3330]/50',
      colorText: 'text-[#22D3C3]'
    },
    {
      id: 'sleep',
      title: 'Сон',
      icon: <Moon className="w-4 h-4 text-[#8c78f0]" />,
      desc: sleep < 7.5 
        ? `Сон составил ${sleep ? sleep.toFixed(1) : '0'}ч. Постарайтесь сегодня лечь спать до 23:00 для глубокого отдыха.` 
        : `Замечательный сон (${sleep.toFixed(1)}ч). Ваша нервная система полностью восстановлена!`,
      colorBg: 'bg-[#161521]/65',
      colorBorder: 'border-[#221F33]/50',
      colorText: 'text-[#8c78f0]'
    },
    {
      id: 'heart',
      title: 'Пульс',
      icon: <Heart className="w-4 h-4 text-[#ff5252]" />,
      desc: hr && hr > 85 
        ? `Текущий пульс завышен (${hr} уд/м). Рекомендуется сделать паузу и восстановить дыхание.` 
        : hr ? `Идеальный пульс покоя (${hr} уд/м). Сердце функционирует экономично.` : 'Нет замеров пульса за сегодня. Потяните экран вниз для синхронизации.',
      colorBg: 'bg-[#211517]/65',
      colorBorder: 'border-[#331F21]/50',
      colorText: 'text-[#ff5252]'
    },
    {
      id: 'calories',
      title: 'Калории',
      icon: <Flame className="w-4 h-4 text-[#FF8A5C]" />,
      desc: calories < 200 
        ? `Низкий расход калорий (${calories} ккал). Добавьте немного активности в распорядок.` 
        : `Вы сожгли ${calories} ккал на тренировках. Не забудьте восполнить баланс жидкости.`,
      colorBg: 'bg-[#211A15]/65',
      colorBorder: 'border-[#33251F]/50',
      colorText: 'text-[#FF8A5C]'
    }
  ]

  // Calculate weekly step chart data dynamically
  const daysOfWeek = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
  const weeklySteps = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    
    // Find steps for this day in weeklyData
    const dateStr = d.toDateString()
    const daySteps = weeklyData?.steps?.filter(s => new Date(s.recordedAt).toDateString() === dateStr)
      .reduce((max, s) => Math.max(max, s.count), 0) ?? 0
      
    return {
      day: daysOfWeek[d.getDay()],
      count: daySteps,
      percent: Math.min(100, Math.round((daySteps / stepsGoal) * 100))
    }
  })

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      {/* Responsive layout - dynamic height using calc, justify-between and minimum gap-4 */}
      <div className="flex flex-col h-[calc(100dvh-124px)] justify-between gap-4 pb-4 pt-0.5">
        
        {/* Concentric Rings Card - Fixed size */}
        <div className="bg-card rounded-[22px] p-3 flex items-center gap-4 border border-border/40 hover:border-accent/10 transition-all duration-300 shrink-0">
          {/* Concentric Rings Wheel - w-36 h-36 */}
          <div className="relative w-36 h-36 flex-shrink-0 flex items-center justify-center">
            <svg 
              className="w-full h-full transform -rotate-90 select-none overflow-visible" 
              viewBox="0 0 120 120"
            >
              {/* Outer Ring Background (Steps) */}
              <circle cx="60" cy="60" r={outerR} fill="none" stroke="#1a2e2b" strokeWidth={outerStrokeWidth} className="transition-all duration-300" />
              {/* Outer Ring Progress (Cyan) */}
              <circle 
                cx="60" cy="60" r={outerR} fill="none" stroke="#22D3C3" 
                strokeWidth={outerStrokeWidth} strokeLinecap="round" 
                strokeDasharray={outerCirc} strokeDashoffset={outerOffset} 
                style={{ opacity: outerOpacity }}
                onMouseEnter={() => setHoveredRing('steps')}
                onMouseLeave={() => setHoveredRing(null)}
                className="cursor-pointer transition-all duration-500 ease-out"
              />

              {/* Middle Ring Background (Active Mins) */}
              <circle cx="60" cy="60" r={middleR} fill="none" stroke="#2b2317" strokeWidth={middleStrokeWidth} className="transition-all duration-300" />
              {/* Middle Ring Progress (Amber) */}
              <circle 
                cx="60" cy="60" r={middleR} fill="none" stroke="#FFB648" 
                strokeWidth={middleStrokeWidth} strokeLinecap="round" 
                strokeDasharray={middleCirc} strokeDashoffset={middleOffset} 
                style={{ opacity: middleOpacity }}
                onMouseEnter={() => setHoveredRing('active')}
                onMouseLeave={() => setHoveredRing(null)}
                className="cursor-pointer transition-all duration-500 ease-out"
              />

              {/* Inner Ring Background (Calories) */}
              <circle cx="60" cy="60" r={innerR} fill="none" stroke="#2b1a15" strokeWidth={innerStrokeWidth} className="transition-all duration-300" />
              {/* Inner Ring Progress (Orange) */}
              <circle 
                cx="60" cy="60" r={innerR} fill="none" stroke="#FF8A5C" 
                strokeWidth={innerStrokeWidth} strokeLinecap="round" 
                strokeDasharray={innerCirc} strokeDashoffset={innerOffset} 
                style={{ opacity: innerOpacity }}
                onMouseEnter={() => setHoveredRing('calories')}
                onMouseLeave={() => setHoveredRing(null)}
                className="cursor-pointer transition-all duration-500 ease-out"
              />
            </svg>

            {/* Inner Ring Label Overlay */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none p-1">
              {hoveredRing === 'steps' ? (
                <div className="flex flex-col items-center animate-fade-in">
                  <span className="text-[26px] font-bold text-[#22D3C3] font-mono leading-none">{stepsPercent}%</span>
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider mt-0.5">шаги</span>
                </div>
              ) : hoveredRing === 'active' ? (
                <div className="flex flex-col items-center animate-fade-in">
                  <span className="text-[26px] font-bold text-[#FFB648] font-mono leading-none">{activePercent}%</span>
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider mt-0.5">минуты</span>
                </div>
              ) : hoveredRing === 'calories' ? (
                <div className="flex flex-col items-center animate-fade-in">
                  <span className="text-[26px] font-bold text-[#FF8A5C] font-mono leading-none">{caloriesPercent}%</span>
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider mt-0.5">ккал</span>
                </div>
              ) : (
                <div className="flex flex-col items-center animate-fade-in">
                  <span className="text-[38px] font-black text-foreground font-mono leading-none">{overallPercent}%</span>
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider mt-0.5">цель</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Side: Legend & Metric details */}
          <div className="flex-1 flex flex-col gap-1.5 min-w-0">
            <div 
              onMouseEnter={() => setHoveredRing('steps')}
              onMouseLeave={() => setHoveredRing(null)}
              className={`flex items-center justify-between p-1.5 px-2.5 rounded-xl transition-all duration-200 cursor-pointer ${
                hoveredRing === 'steps' ? 'bg-[#1a2e2b]/80' : 'bg-secondary/20 hover:bg-secondary/40'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Footprints className="w-4.5 h-4.5 text-[#22D3C3] shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[13.5px] text-muted-foreground leading-none mb-0.5">Шаги</span>
                  <span className="text-[15px] font-bold font-mono leading-none truncate">{steps.toLocaleString('ru-RU')}</span>
                </div>
              </div>
              <span className="text-[12px] text-muted-foreground font-mono shrink-0 ml-1">{stepsPercent}%</span>
            </div>

            <div 
              onMouseEnter={() => setHoveredRing('active')}
              onMouseLeave={() => setHoveredRing(null)}
              className={`flex items-center justify-between p-1.5 px-2 rounded-xl transition-all duration-200 cursor-pointer ${
                hoveredRing === 'active' ? 'bg-[#2b2317]/80' : 'bg-secondary/20 hover:bg-secondary/40'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Clock className="w-4.5 h-4.5 text-[#FFB648] shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[13.5px] text-muted-foreground leading-none mb-0.5">Мин. акт.</span>
                  <span className="text-[15px] font-bold font-mono leading-none truncate">{activeMins} мин</span>
                </div>
              </div>
              <span className="text-[12px] text-muted-foreground font-mono shrink-0 ml-1">{activePercent}%</span>
            </div>

            <div 
              onMouseEnter={() => setHoveredRing('calories')}
              onMouseLeave={() => setHoveredRing(null)}
              className={`flex items-center justify-between p-1.5 px-2 rounded-xl transition-all duration-200 cursor-pointer ${
                hoveredRing === 'calories' ? 'bg-[#2b1a15]/80' : 'bg-secondary/20 hover:bg-secondary/40'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Flame className="w-4.5 h-4.5 text-[#FF8A5C] shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[13.5px] text-muted-foreground leading-none mb-0.5">Калории</span>
                  <span className="text-[15px] font-bold font-mono leading-none truncate">{calories} ккал</span>
                </div>
              </div>
              <span className="text-[12px] text-muted-foreground font-mono shrink-0 ml-1">{caloriesPercent}%</span>
            </div>
          </div>
        </div>

        {/* AI Recommendations Horizontal Carousel - Fixed height */}
        <div className="flex flex-col gap-1.5 bg-card/45 p-2.5 rounded-xl border border-border/30 shrink-0">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#22D3C3] fill-[#22D3C3]/10" />
              <span className="text-[12.5px] font-bold text-muted-foreground tracking-tight uppercase">ИИ-Рекомендации</span>
            </div>
            <div className="flex items-center gap-1">
              {aiTips.map((_, idx) => (
                <div 
                  key={idx}
                  className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                    activeTipIndex === idx ? 'bg-[#22D3C3] w-3.5' : 'bg-muted/60'
                  }`}
                />
              ))}
            </div>
          </div>

          <div 
            className="w-full flex overflow-x-auto snap-x snap-mandatory scrollbar-none gap-2 px-0.5"
            onScroll={(e) => {
              const container = e.currentTarget
              const scrollPosition = container.scrollLeft
              const itemWidth = container.clientWidth
              if (itemWidth > 0) {
                const index = Math.round(scrollPosition / itemWidth)
                if (index !== activeTipIndex) {
                  setActiveTipIndex(index)
                }
              }
            }}
          >
            {aiTips.map((tip) => (
              <div 
                key={tip.id}
                className={`min-w-[calc(100%-4px)] max-w-[calc(100%-4px)] snap-start snap-always rounded-lg p-2.5 border ${tip.colorBg} ${tip.colorBorder} flex flex-col justify-between h-[80px] transition-all duration-300`}
              >
                <div className="flex items-center gap-1">
                  {tip.icon}
                  <span className={`text-[13px] font-bold ${tip.colorText} leading-none`}>{tip.title}</span>
                </div>
                <p className="text-[13px] text-foreground/90 leading-tight font-medium line-clamp-2 mt-0.5">
                  {tip.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 4-Item Indicator Grid - Fixed height */}
        <div className="grid grid-cols-2 gap-2 shrink-0">
          <NavBox title="Пульс" value={hr} unit="уд/мин" icon={Heart} color="#ff5252" to="/heart" />
          <NavBox title="Сон" value={sleep} unit="часов" icon={Moon} color="#8c78f0" to="/sleep" />
          <NavBox title="Тренировки" value={wrkCount} unit="на неделе" icon={Dumbbell} color="#fcd34d" to="/workouts" />
          <NavBox title="Активность" value={steps} unit="шагов" icon={Activity} color="#22D3C3" to="/" />
        </div>

        {/* Weekly Steps Bar Chart - Fixed compact height */}
        <Card className="bg-card/50 border-none h-[110px] shrink-0">
          <CardContent className="p-3 flex flex-col justify-between h-full">
            <p className="text-[13.5px] text-muted-foreground font-semibold mb-1 leading-none shrink-0">Шаги за неделю</p>
            <div className="flex items-end justify-between gap-2 h-11 select-none pt-1">
              {weeklySteps.map((ws, i) => (
                <div key={i} className="flex-1 flex flex-col items-center h-full justify-end group">
                  <div 
                    className={`w-full rounded-[4px] transition-all duration-500 ${
                      i === 6 
                        ? 'bg-[#22D3C3] shadow-[0_0_8px_rgba(34,211,195,0.3)]' 
                        : 'bg-muted/40 hover:bg-muted/70'
                    }`} 
                    style={{ height: `${Math.max(12, ws.percent)}%` }}
                    title={`${ws.day}: ${ws.count.toLocaleString('ru-RU')}`}
                  />
                  <span className="text-[11px] text-muted-foreground mt-1 font-medium shrink-0">{ws.day}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

      </div>
    </PullToRefresh>
  )
}

function NavBox({
  title, value, unit, icon: Icon, color, to
}: {
  title: string
  value: string | number | null
  unit: string
  icon: React.ElementType
  color: string
  to: string
}) {
  const display = value !== null ? value.toLocaleString() : '—'
  return (
    <Link to={to} className="block group">
      <Card className="h-full border-border hover:bg-secondary/40 hover:border-border transition-all active:scale-[0.98] shadow-sm">
        <CardContent className="p-3 flex flex-col justify-between h-[82px]">
          <div className="flex justify-between items-center text-muted-foreground text-[11px] font-semibold leading-none">
            <span>{title}</span>
            <Icon className="w-3.5 h-3.5" style={{ color }} />
          </div>
          <div className="flex items-baseline gap-1 leading-none mt-1">
            <span className="text-lg font-bold text-foreground font-mono">{display}</span>
            <span className="text-[10.5px] text-muted-foreground">{unit}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}