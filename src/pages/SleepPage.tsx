import { useState, useEffect, useMemo } from 'react'
import { useDashboardStats, useHealthDataForDays, useHealthConnectAvailable, useSyncHealthToDB } from '@/hooks/useDB'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Moon } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { PullToRefresh } from '@/components/ui/pull-to-refresh'
import { SleepStagesTimeline, pickLastSleepWithStages } from '@/components/ui/sleep-stages-timeline'
import { useQueryClient } from '@tanstack/react-query'

const tips = [
  'Ложись в одно и то же время — это стабилизирует циркадные ритмы.',
  'Избегай экранов за 1ч до сна — синий свет подавляет мелатонин.',
  'Комната 18–20°C — идеальная температура для глубокого сна.',
  'Магний перед сном помогает мышцам расслабиться.',
]

export default function SleepPage() {
  const qc = useQueryClient()
  const syncHealth = useSyncHealthToDB()
  const isNative = useHealthConnectAvailable()
  const { data: stats } = useDashboardStats()
  const { data: healthData } = useHealthDataForDays(7)

  // Local state for sleep simulator, synced with real DB data as initial value
  const [sleepHours, setSleepHours] = useState<number>(7.2)

  // Sync state when DB loads
  useEffect(() => {
    if (stats?.sleepHours) {
      setSleepHours(stats.sleepHours)
    }
  }, [stats?.sleepHours])

  async function handleRefresh() {
    if (isNative) {
      await syncHealth.mutateAsync()
    }
    await qc.invalidateQueries({ queryKey: ['health'] })
    await qc.invalidateQueries({ queryKey: ['dashboard'] })
  }

  // Build real chart data from Health Connect (last 7 days)
  const sleepEntries = healthData?.sleep ?? []

  // Find the most recent sleep session with stage data
  const lastSleepWithStages = useMemo(
    () => pickLastSleepWithStages(sleepEntries),
    [sleepEntries]
  )

  const chartData = sleepEntries.length > 0
    ? sleepEntries.map((s) => ({
        day: format(new Date(s.startedAt), 'EEE', { locale: ru }),
        hours: +s.durationHours.toFixed(1),
      }))
    : []

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="space-y-5 pb-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Moon className="h-6 w-6 text-violet-400" /> Анализ Сна
        </h2>

        {/* Last night hours */}
        <Card>
          <CardContent className="flex items-center justify-center py-8">
            <div className="text-center">
              <div className="text-5xl font-bold text-violet-400">
                {sleepHours.toFixed(1)}
              </div>
              <div className="text-muted-foreground mt-1">часов ночного отдыха</div>
              <span className="text-[10px] text-[#8B7CF6] font-semibold mt-1 block">
                Индекс восстановления: {Math.round(Math.max(30, Math.min(100, sleepHours * 10 + 15)))}/100
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Sleep Stages Timeline */}
        <Card className="border-none bg-card">
          <CardContent className="p-4 space-y-3">
            <div className="flex justify-between items-center text-xs font-mono font-semibold text-muted-foreground uppercase">
              <span>Фазы сна</span>
              {lastSleepWithStages && (
                <span className="normal-case">
                  {format(new Date(lastSleepWithStages.startedAt), 'd MMM', { locale: ru })}
                </span>
              )}
            </div>
            {lastSleepWithStages ? (
              <SleepStagesTimeline sleep={lastSleepWithStages} />
            ) : (
              <div className="text-center py-4 text-xs text-muted-foreground">
                Нет данных о фазах сна
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sleep Simulator Slider */}
        <Card className="bg-card">
          <CardContent className="p-4 space-y-2">
            <span className="text-xs font-mono font-semibold text-muted-foreground uppercase block">Регулировка часов сна</span>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground font-mono">Общий хронометраж</span>
                <span className="font-mono font-bold text-[#8B7CF6]">{sleepHours.toFixed(1)} часов</span>
              </div>
              <input 
                type="range" min="3" max="11" step="0.1" 
                value={sleepHours} 
                onChange={(e) => {
                  const val = Number(e.target.value)
                  setSleepHours(val)
                  localStorage.setItem('vitals_sleep', val.toString())
                }}
                className="w-full accent-[#8B7CF6] h-1.5 rounded bg-secondary cursor-pointer"
              />
            </div>
          </CardContent>
        </Card>

        {/* Recommendation Box */}
        <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/20 text-[#8B7CF6] text-[10px] leading-relaxed">
          💤 <strong>Рекомендация коуча:</strong> Глубокий сон способствует физическому восстановлению мышц и секреции гормона роста. Старайтесь засыпать до полуночи в темной и прохладной комнате.
        </div>

        {/* Week chart */}
        {chartData.length > 0 ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">История за неделю</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={chartData}>
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="#444" />
                  <YAxis domain={[0, 12]} tick={{ fontSize: 10 }} stroke="#444" />
                  <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid #2d2d44', borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="hours" fill="#8c78f0" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground text-sm">Нет данных о сне за неделю</p>
              <p className="text-xs text-muted-foreground mt-1">Потяните вниз для синхронизации</p>
            </CardContent>
          </Card>
        )}

        {/* Tips list */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Советы по гигиене сна</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {tips.map((tip) => (
              <p key={tip} className="text-sm text-muted-foreground leading-relaxed">• {tip}</p>
            ))}
          </CardContent>
        </Card>
      </div>
    </PullToRefresh>
  )
}