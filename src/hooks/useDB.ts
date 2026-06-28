import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { healthConnect } from '@/services/health-connect'
import {
  getDashboardStats,
  insertHeartRate,
  insertSteps,
  insertSleep,
  insertWorkout,
  insertAIInsight,
  getDatabaseCounts,
  cleanDatabaseDuplicates,
  deleteAllUserData,
} from '@/db/api'
import { Capacitor } from '@capacitor/core'

// Default user ID — replace with Neon Auth later
const USER_ID = 'ced34c48-8be6-4784-b8aa-0310749adcb7'
const isNative = Capacitor.isNativePlatform()

/** Request Health Connect permissions */
export function useRequestHealthPermissions() {
  return useMutation({
    mutationFn: () => healthConnect.requestPermissions(),
  })
}

/** Check if Health Connect is available */
export function useHealthConnectAvailable() {
  return isNative
}

/** Read today's health data from Health Connect */
export function useHealthTodayData() {
  return useQuery({
    queryKey: ['health', 'today'],
    queryFn: () => healthConnect.readTodayData(),
    enabled: isNative,
    staleTime: 60_000,
  })
}

/** Read last N days from Health Connect (samples + daily aggregated) */
export function useHealthDataForDays(days: number) {
  return useQuery({
    queryKey: ['health', 'days', days],
    queryFn: async () => {
      const [samples, aggregated] = await Promise.all([
        healthConnect.readDataForDays(days),
        healthConnect.readAggregatedDataForDays(days),
      ])
      // Merge aggregated daily data into the samples result
      return { ...samples, ...aggregated }
    },
    enabled: isNative,
    staleTime: 5 * 60_000,
  })
}

/** Sync Health Connect data → Neon DB */
export function useSyncHealthToDB() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const data = await healthConnect.readAllData()
      const results: string[] = []

      // Helper to process array in parallel chunks of 25 items
      const runInChunks = async <T>(array: T[], size: number, fn: (item: T) => Promise<void>) => {
        for (let i = 0; i < array.length; i += size) {
          const chunk = array.slice(i, i + size)
          await Promise.all(chunk.map(fn))
        }
      }

      // 1. Sync Heart Rates in chunks
      await runInChunks(data.heartRates, 25, async (hr) => {
        await insertHeartRate(USER_ID, hr.bpm, hr.recordedAt.toISOString(), hr.source)
        results.push(`HR: ${hr.bpm}`)
      })

      // 2. Sync Steps in chunks
      await runInChunks(data.steps, 25, async (stp) => {
        await insertSteps(USER_ID, stp.count, stp.recordedAt.toISOString(), stp.source)
        results.push(`Steps: ${stp.count}`)
      })

      // 3. Sync Sleep in chunks
      await runInChunks(data.sleep, 25, async (slp) => {
        await insertSleep(
          USER_ID,
          slp.startedAt.toISOString(),
          slp.endedAt.toISOString(),
          slp.durationHours,
          slp.source
        )
        results.push(`Sleep: ${slp.durationHours}h`)
      })

      // 4. Sync Workouts in chunks
      await runInChunks(data.workouts, 25, async (wrk) => {
        await insertWorkout(
          USER_ID,
          wrk.type,
          wrk.startedAt.toISOString(),
          wrk.endedAt?.toISOString() ?? null,
          wrk.durationMinutes,
          wrk.caloriesBurned,
          wrk.avgHeartRate,
          wrk.source
        )
        results.push(`Workout: ${wrk.type}`)
      })

      return results
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['health'] })
    },
  })
}

/** Dashboard stats from Neon DB */
export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard', USER_ID],
    queryFn: () => getDashboardStats(USER_ID),
  })
}

/** Write operations */
export function useInsertHeartRate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (bpm: number) => insertHeartRate(USER_ID, bpm),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard'] }),
  })
}

export function useInsertSteps() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (count: number) => insertSteps(USER_ID, count),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard'] }),
  })
}

export function useInsertSleep() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (params: { startedAt: string; endedAt: string; durationHours: number }) =>
      insertSleep(USER_ID, params.startedAt, params.endedAt, params.durationHours),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard'] }),
  })
}

export function useInsertWorkout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (params: {
      type: string
      startedAt: string
      endedAt: string | null
      durationMinutes: number | null
      caloriesBurned: number | null
      avgHeartRate: number | null
    }) =>
      insertWorkout(
        USER_ID, params.type, params.startedAt, params.endedAt,
        params.durationMinutes, params.caloriesBurned, params.avgHeartRate
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard'] }),
  })
}

export function useInsertAIInsight() {
  return useMutation({
    mutationFn: (params: { model: string; inputSummary: string; recommendation: string }) =>
      insertAIInsight(USER_ID, params.model, params.inputSummary, params.recommendation),
  })
}

export function useDatabaseCounts() {
  return useQuery({
    queryKey: ['db', 'counts', USER_ID],
    queryFn: () => getDatabaseCounts(USER_ID),
  })
}

export function useCleanDuplicates() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => cleanDatabaseDuplicates(USER_ID),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['db', 'counts'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['health'] })
    }
  })
}

export function useDeleteAllData() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => deleteAllUserData(USER_ID),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['db', 'counts'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['health'] })
    }
  })
}
