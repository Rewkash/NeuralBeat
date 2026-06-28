import { useState, useEffect } from 'react'
import { useAIAnalysis } from '@/hooks/useAI'
import { useDashboardStats } from '@/hooks/useDB'
import { Card, CardContent } from '@/components/ui/card'
import { Sparkles, RefreshCw } from 'lucide-react'

export default function AIPage() {
  const { data: stats } = useDashboardStats()
  const analyze = useAIAnalysis()

  // Local state matching Lovable reference
  const [userNotes, setUserNotes] = useState<string>('')
  const [loadingStep, setLoadingStep] = useState<string>('')

  // Steps for loading indicator
  const loadingSteps = [
    'Анализ ЧСС...',
    'Расчет фаз сна...',
    'Анализ энергии...',
    'Поиск аномалий...',
    'Генерация рекомендаций...'
  ]

  // Simulating loading steps progression while mutations is running
  useEffect(() => {
    let interval: any
    if (analyze.isPending) {
      let index = 0
      setLoadingStep(loadingSteps[0])
      interval = setInterval(() => {
        if (index < loadingSteps.length - 1) {
          index++
          setLoadingStep(loadingSteps[index])
        }
      }, 900)
    } else {
      setLoadingStep('')
    }
    return () => clearInterval(interval)
  }, [analyze.isPending])

  function runAnalysis() {
    // Read persisted vital parameters from localStorage to send to Gemini
    const systolic = localStorage.getItem('vitals_systolic') ?? '120'
    const diastolic = localStorage.getItem('vitals_diastolic') ?? '80'
    const hrv = localStorage.getItem('vitals_hrv') ?? '64'
    const sleep = localStorage.getItem('vitals_sleep') ?? (stats?.sleepHours ?? 7.2).toString()
    
    // Concat notes with simulation parameters
    const completeInputSummary = `
      [Пользовательские примечания]: ${userNotes}
      [Давление]: ${systolic}/${diastolic} мм рт. ст.
      [HRV]: ${hrv} мс
      [Настроенный сон]: ${sleep} ч.
    `

    analyze.mutate({
      avgHeartRate: stats?.heartRate ?? 72,
      sleepHours: Number(sleep),
      stepsToday: stats?.stepsToday ?? 0,
      workoutsThisWeek: stats?.workoutsWeek ?? 0,
      workoutTypes: stats?.workoutTypes ?? ['general'],
      customQuery: completeInputSummary
    })
  }

  return (
    <div className="space-y-5 pb-6">
      <div className="flex items-center gap-2">
        <Sparkles className="w-6 h-6 text-[#22D3C3]" />
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#F4F5F7]">ИИ-Коуч</h2>
          <p className="text-xs text-muted-foreground">Персональный спортивный анализ</p>
        </div>
      </div>

      {/* Context Form */}
      <Card className="bg-card">
        <CardContent className="p-4 space-y-3">
          <span className="text-xs font-mono text-muted-foreground uppercase block">Контекст здоровья</span>
          <textarea
            value={userNotes}
            onChange={(e) => setUserNotes(e.target.value)}
            placeholder="Опишите ваше самочувствие, боли в мышцах, усталость или цели на тренировку..."
            rows={3}
            className="w-full text-xs bg-background rounded-lg p-2.5 text-foreground placeholder:text-muted-foreground border border-border focus:border-[#22D3C3] focus:outline-none transition-colors resize-none"
          />

          <button
            onClick={runAnalysis}
            disabled={analyze.isPending}
            className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#22D3C3] to-[#8B7CF6] font-bold text-slate-950 text-xs active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
          >
            {analyze.isPending ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Анализ ({loadingStep})</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Рассчитать ИИ-анализ</span>
              </>
            )}
          </button>
        </CardContent>
      </Card>

      {/* Output Panel */}
      <div className="bg-background/40 rounded-xl border border-border p-4 min-h-[180px] flex flex-col justify-between">
        {analyze.isPending && (
          <div className="my-auto text-center py-6 space-y-2">
            <div className="w-8 h-8 border-2 border-[#22D3C3] border-t-transparent animate-spin mx-auto rounded-full" />
            <p className="text-xs text-[#22D3C3] animate-pulse font-mono">{loadingStep}</p>
          </div>
        )}

        {analyze.isError && (
          <div className="my-auto text-center py-6 space-y-1.5">
            <p className="text-[#FF5C72] text-xs font-mono">⚠ Ошибка анализа</p>
            <p className="text-[10px] text-muted-foreground leading-relaxed max-w-[240px] mx-auto">
              Пожалуйста, убедитесь, что API ключ настроен корректно или повторите запрос позже.
            </p>
          </div>
        )}

        {!analyze.data && !analyze.isPending && !analyze.isError && (
          <div className="my-auto text-center py-6 space-y-2 max-w-[240px] mx-auto">
            <Sparkles className="w-6 h-6 text-muted-foreground mx-auto" />
            <p className="text-xs text-foreground font-semibold">Готов к запуску ИИ</p>
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              Gemini сопоставит ваши шаги, сон, тренировки, пульс, вариабельность и выдаст конкретные советы по спортивной медицине.
            </p>
          </div>
        )}

        {analyze.data && !analyze.isPending && (
          <div className="space-y-3">
            <div className="flex justify-between items-center pb-2 border-b border-border">
              <span className="text-[10px] font-mono text-[#22D3C3] uppercase tracking-wider">Заключение ИИ готово</span>
              <span className="text-[9px] text-muted-foreground font-mono">Gemini 3.5</span>
            </div>

            <div className="text-xs text-muted-foreground leading-relaxed font-sans space-y-1 max-h-[180px] overflow-y-auto pr-1 whitespace-pre-wrap">
              {analyze.data.recommendation}
            </div>

            <div className="pt-2 border-t border-border flex justify-between items-center text-[9px] text-muted-foreground">
              <span>NeuralBeat Clinical Core</span>
              <button 
                onClick={() => navigator.clipboard.writeText(analyze.data?.recommendation ?? '')}
                className="px-2 py-1 rounded bg-secondary hover:bg-secondary/80 text-foreground font-mono transition-colors border border-border text-[9px]"
              >
                Копировать
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}