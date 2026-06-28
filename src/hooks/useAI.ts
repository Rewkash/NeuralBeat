import { useMutation } from '@tanstack/react-query'
import { aiService } from '@/services/ai'

export function useAIAnalysis() {
  return useMutation({
    mutationFn: (data: {
      avgHeartRate: number
      sleepHours: number
      stepsToday: number
      workoutsThisWeek: number
      workoutTypes: string[]
      customQuery?: string
    }) => aiService.analyzeHealthData(data),
  })
}
