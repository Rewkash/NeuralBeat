import { useState } from 'react'
import { useDashboardStats, useHealthDataForDays, useHealthConnectAvailable, useSyncHealthToDB, useInsertWorkout } from '@/hooks/useDB'
import { Card, CardContent } from '@/components/ui/card'
import { Dumbbell, Flame, Clock, Plus } from 'lucide-react'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { PullToRefresh } from '@/components/ui/pull-to-refresh'
import { useQueryClient } from '@tanstack/react-query'

const workoutIcons: Record<string, string> = {
  running: '🏃',
  strength: '🏋️',
  yoga: '🧘',
  cycling: '🚴',
  swimming: '🏊',
  general: '💪',
  walking: '🚶',
  hiking: '🥾',
  hiit: '⚡',
}

const workoutSelectOptions = [
  { value: 'running', label: '🏃 Бег' },
  { value: 'strength', label: '🏋️ Кроссфит' },
  { value: 'cycling', label: '🚴 Велоспорт' },
  { value: 'swimming', label: '🏊 Плавание' },
  { value: 'yoga', label: '🧘 Йога' },
]

export default function WorkoutsPage() {
  const qc = useQueryClient()
  const syncHealth = useSyncHealthToDB()
  const isNative = useHealthConnectAvailable()
  const { data: stats } = useDashboardStats()
  const { data: healthData } = useHealthDataForDays(7)
  const insertWorkout = useInsertWorkout()

  // Local state for simulator
  const [newType, setNewType] = useState<string>('running')
  const [newDuration, setNewDuration] = useState<number>(30)
  const [newCalories, setNewCalories] = useState<number>(220)

  async function handleRefresh() {
    if (isNative) {
      await syncHealth.mutateAsync()
    }
    await qc.invalidateQueries({ queryKey: ['health'] })
    await qc.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const workouts = healthData?.workouts ?? []
  const totalCalories = workouts.reduce((s, w) => s + (w.caloriesBurned ?? 0), 0)
  const totalMinutes = workouts.reduce((s, w) => s + (w.durationMinutes ?? 0), 0)
  const wrkCount = stats?.workoutsWeek ?? workouts.length

  const handleAddWorkout = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newType) return

    const now = new Date()
    const endedAt = new Date(now.getTime() + newDuration * 60_000)

    insertWorkout.mutate(
      {
        type: newType,
        startedAt: now.toISOString(),
        endedAt: endedAt.toISOString(),
        durationMinutes: newDuration,
        caloriesBurned: newCalories,
        avgHeartRate: 120, // default placeholder HR
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ['health'] })
          qc.invalidateQueries({ queryKey: ['dashboard'] })
        },
      }
    )
  }

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="space-y-5 pb-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Dumbbell className="h-6 w-6 text-yellow-400" /> Тренировки
        </h2>

        {/* Summary Card */}
        <Card className="bg-secondary/50 border-none">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                <Dumbbell className="h-3.5 w-3.5" />
                <span className="text-xs uppercase tracking-wider font-semibold">Всего</span>
              </div>
              <span className="text-xl font-bold">{wrkCount || '—'}</span>
            </div>

            <div className="w-px h-10 bg-border" />

            <div className="flex flex-col items-center">
              <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                <Clock className="h-3.5 w-3.5" />
                <span className="text-xs uppercase tracking-wider font-semibold">Минуты</span>
              </div>
              <span className="text-xl font-bold">{totalMinutes || '—'}</span>
            </div>

            <div className="w-px h-10 bg-border" />

            <div className="flex flex-col items-center">
              <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                <span className="text-xs uppercase tracking-wider font-semibold text-orange-400">Ккал</span>
              </div>
              <span className="text-xl font-bold">{totalCalories > 0 ? totalCalories.toLocaleString() : '—'}</span>
            </div>
          </CardContent>
        </Card>

        {/* Quick Launch / Simulator Form */}
        <Card className="bg-card">
          <CardContent className="p-4 space-y-3">
            <span className="text-xs font-mono font-semibold text-muted-foreground uppercase block">Быстрый запуск тренировки</span>
            
            <form onSubmit={handleAddWorkout} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className="text-xs bg-background rounded-lg p-2 text-foreground border border-border focus:outline-none"
                >
                  {workoutSelectOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>

                <div className="flex items-center bg-background rounded-lg border border-border px-2 text-xs">
                  <input
                    type="number"
                    min="1"
                    value={newDuration}
                    onChange={(e) => setNewDuration(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-transparent py-1.5 focus:outline-none text-foreground font-semibold"
                  />
                  <span className="text-[10px] text-muted-foreground ml-1">мин</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center bg-background rounded-lg border border-border px-2 text-xs">
                  <input
                    type="number"
                    min="1"
                    value={newCalories}
                    onChange={(e) => setNewCalories(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-transparent py-1.5 focus:outline-none text-foreground font-semibold"
                  />
                  <span className="text-[10px] text-muted-foreground ml-1">ккал</span>
                </div>

                <button
                  type="submit"
                  disabled={insertWorkout.isPending}
                  className="py-1.5 rounded-lg bg-accent text-accent-foreground font-bold text-[11px] active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  Зарегистрировать
                </button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* History */}
        {workouts.length > 0 ? (
          <div className="space-y-3 mt-6">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Недавние тренировки</h3>
            <div className="space-y-2">
              {workouts.slice(0, 7).map((w, i) => (
                <Card key={i} className="border-none shadow-sm hover:bg-secondary/20 transition-colors">
                  <CardContent className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-xl shrink-0">
                        {workoutIcons[w.type] ?? '💪'}
                      </div>
                      <div>
                        <p className="text-sm font-semibold capitalize">{w.type}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {format(new Date(w.startedAt), 'd MMM, HH:mm', { locale: ru })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      {w.durationMinutes && (
                        <p className="text-sm font-medium">{w.durationMinutes} мин</p>
                      )}
                      {w.caloriesBurned && (
                        <p className="text-[11px] text-orange-400 font-medium">{w.caloriesBurned} ккал</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ) : (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground text-sm">Нет тренировок</p>
              <p className="text-xs text-muted-foreground mt-1">Синхронизируй Health Connect (потяни вниз)</p>
            </CardContent>
          </Card>
        )}
      </div>
    </PullToRefresh>
  )
}