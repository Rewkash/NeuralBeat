import { Health, type HealthDataType } from '@capgo/capacitor-health'
import { Capacitor } from '@capacitor/core'

export interface DailyAggregated {
  /** ISO date string (YYYY-MM-DD) — the start of the day bucket */
  date: string
  /** Aggregated value for the day (average for HR/HRV/SpO2/temp, sum for steps) */
  value: number
}

export interface HealthData {
  heartRates: { bpm: number; recordedAt: Date; source: string }[]
  steps: { count: number; recordedAt: Date; source: string }[]
  sleep: { 
    startedAt: Date; 
    endedAt: Date; 
    durationHours: number; 
    source: string;
    hasStageData?: boolean;
    stages?: {
      startDate: string;
      endDate: string;
      stage: 'inBed' | 'asleep' | 'awake' | 'rem' | 'deep' | 'light';
      duration: number;
    }[]
  }[]
  workouts: {
    type: string
    startedAt: Date
    endedAt: Date | null
    durationMinutes: number | null
    caloriesBurned: number | null
    avgHeartRate: number | null
    source: string
  }[]
  oxygenSat: { value: number; recordedAt: Date; source: string }[]
  bloodPressures: { systolic: number; diastolic: number; recordedAt: Date; source: string }[]
  hrv: { value: number; recordedAt: Date; source: string }[]
  bodyTemp: { value: number; recordedAt: Date; source: string }[]
  /** Aggregated daily averages — populated by readAggregatedDataForDays */
  dailyHeartRate: DailyAggregated[]
  dailySteps: DailyAggregated[]
  dailyOxygenSat: DailyAggregated[]
  dailyHRV: DailyAggregated[]
  dailyBodyTemp: DailyAggregated[]
}

class HealthConnectService {
  private isAvailable = Capacitor.isNativePlatform()

  /** Check if Health Connect is available on device */
  async isHealthAvailable(): Promise<boolean> {
    if (!this.isAvailable) return false
    try {
      const result = await Health.isAvailable()
      return result.available
    } catch {
      return false
    }
  }

  /** Request permissions to read health data */
  async requestPermissions(): Promise<boolean> {
    if (!this.isAvailable) return false

    try {
      const status = await Health.requestAuthorization({
        read: ['heartRate', 'steps', 'sleep', 'workouts', 'oxygenSaturation', 'bloodPressure', 'heartRateVariability', 'bodyTemperature'] as HealthDataType[],
        requestHistoryAccess: true,
      })
      console.log('[HealthConnect] Auth status:', JSON.stringify(status))
      return status.readAuthorized.length > 0
    } catch (err) {
      console.error('[HealthConnect] Permission error:', err)
      return false
    }
  }

  /** Check if permissions are already granted */
  async checkPermissions(): Promise<boolean> {
    if (!this.isAvailable) return false

    try {
      const status = await Health.checkAuthorization({
        read: ['heartRate', 'steps', 'sleep', 'workouts', 'oxygenSaturation', 'bloodPressure', 'heartRateVariability', 'bodyTemperature'] as HealthDataType[],
      })
      return status.readAuthorized.length > 0
    } catch {
      return false
    }
  }

  /** Read health data for a given time range */
  /** Read health data for a given time range (with automatic pagination for large ranges) */
  async readData(startDate: Date, endDate: Date): Promise<HealthData> {
    if (!this.isAvailable) {
      console.log('[HealthConnect] NOT native platform, returning empty data')
      return this.getEmptyData()
    }

    console.log('[HealthConnect] readData range:', startDate.toISOString(), '→', endDate.toISOString())

    const result: HealthData = this.getEmptyData()
    const PAGE = 5000

    // Helper: paginated readSamples — keeps fetching until no more data
    const readAllSamples = async (dataType: HealthDataType): Promise<any[]> => {
      const all: any[] = []
      let cursor = startDate.toISOString()
      const end = endDate.toISOString()

      for (let page = 0; page < 100; page++) { // safety cap at 100 pages
        const batch = await Health.readSamples({
          dataType,
          startDate: cursor,
          endDate: end,
          limit: PAGE,
          ascending: true,
        })
        const samples = batch?.samples ?? []
        if (samples.length === 0) break

        all.push(...samples)
        console.log(`[HealthConnect] ${dataType} page ${page}: ${samples.length} samples (total: ${all.length})`)

        if (samples.length < PAGE) break // last page

        // Move cursor past the last sample's endDate to avoid duplicates
        const lastEnd = samples[samples.length - 1].endDate
        const nextCursor = new Date(new Date(lastEnd).getTime() + 1).toISOString()
        if (nextCursor >= end) break
        cursor = nextCursor
      }

      return all
    }

    // 1. Heart rate
    try {
      const samples = await readAllSamples('heartRate' as HealthDataType)
      result.heartRates = samples.map((s: any) => ({
        bpm: s.value ?? 0,
        recordedAt: new Date(s.startDate),
        source: s.sourceName ?? 'health_connect',
      }))
    } catch (e) { console.error('[HealthConnect] Failed to read HR:', e) }

    // 2. Steps
    try {
      const samples = await readAllSamples('steps' as HealthDataType)
      result.steps = samples.map((s: any) => ({
        count: s.value ?? 0,
        recordedAt: new Date(s.startDate),
        source: s.sourceName ?? 'health_connect',
      }))
    } catch (e) { console.error('[HealthConnect] Failed to read steps:', e) }

    // 3. Sleep
    try {
      const samples = await readAllSamples('sleep' as HealthDataType)
      result.sleep = samples.map((s: any) => {
        const start = new Date(s.startDate)
        const end = new Date(s.endDate)
        return {
          startedAt: start,
          endedAt: end,
          durationHours: (end.getTime() - start.getTime()) / 3600_000,
          source: s.sourceName ?? 'health_connect',
          hasStageData: s.hasStageData ?? false,
          stages: (s.stages ?? []).map((st: any) => ({
            startDate: st.startDate,
            endDate: st.endDate,
            stage: st.stage,
            duration: st.duration
          }))
        }
      })
    } catch (e) { console.error('[HealthConnect] Failed to read sleep:', e) }

    // 4. Workouts (different API, also paginate)
    try {
      const allWorkouts: any[] = []
      let cursor = startDate.toISOString()
      const end = endDate.toISOString()

      for (let page = 0; page < 100; page++) {
        const batch = await Health.queryWorkouts({
          startDate: cursor,
          endDate: end,
          limit: PAGE,
          ascending: true,
        })
        const workouts = batch?.workouts ?? []
        if (workouts.length === 0) break

        allWorkouts.push(...workouts)
        console.log(`[HealthConnect] workouts page ${page}: ${workouts.length} (total: ${allWorkouts.length})`)

        if (workouts.length < PAGE) break

        const lastEnd = workouts[workouts.length - 1].endDate
        const nextCursor = new Date(new Date(lastEnd).getTime() + 1).toISOString()
        if (nextCursor >= end) break
        cursor = nextCursor
      }

      result.workouts = allWorkouts.map((w: any) => ({
        type: w.workoutType ?? 'general',
        startedAt: new Date(w.startDate),
        endedAt: w.endDate ? new Date(w.endDate) : null,
        durationMinutes: w.duration != null ? Math.round(w.duration / 60) : null,
        caloriesBurned: w.totalEnergyBurned ?? null,
        avgHeartRate: null,
        source: w.sourceName ?? 'health_connect',
      }))
    } catch (e) { console.error('[HealthConnect] Failed to read workouts:', e) }

    // 5. SpO2
    try {
      const samples = await readAllSamples('oxygenSaturation' as HealthDataType)
      result.oxygenSat = samples.map((s: any) => ({
        value: s.value ? Math.round(s.value * 100) : 0,
        recordedAt: new Date(s.startDate),
        source: s.sourceName ?? 'health_connect',
      }))
    } catch (e) { console.error('[HealthConnect] Failed to read SpO2:', e) }

    // 6. Blood Pressure
    try {
      const samples = await readAllSamples('bloodPressure' as HealthDataType)
      result.bloodPressures = samples.map((s: any) => ({
        systolic: s.systolic ?? 120,
        diastolic: s.diastolic ?? 80,
        recordedAt: new Date(s.startDate),
        source: s.sourceName ?? 'health_connect',
      }))
    } catch (e) { console.error('[HealthConnect] Failed to read BP:', e) }

    // 7. HRV
    try {
      const samples = await readAllSamples('heartRateVariability' as HealthDataType)
      result.hrv = samples.map((s: any) => ({
        value: s.value ?? 60,
        recordedAt: new Date(s.startDate),
        source: s.sourceName ?? 'health_connect',
      }))
    } catch (e) { console.error('[HealthConnect] Failed to read HRV:', e) }

    // 8. Body Temp
    try {
      const samples = await readAllSamples('bodyTemperature' as HealthDataType)
      result.bodyTemp = samples.map((s: any) => ({
        value: s.value ?? 36.6,
        recordedAt: new Date(s.startDate),
        source: s.sourceName ?? 'health_connect',
      }))
    } catch (e) { console.error('[HealthConnect] Failed to read body temp:', e) }

    console.log(`[HealthConnect] Read: ${result.heartRates.length} HR, ${result.steps.length} steps, ${result.sleep.length} sleep, ${result.workouts.length} workouts, ${result.oxygenSat.length} SpO2, ${result.bloodPressures.length} BP, ${result.hrv.length} HRV, ${result.bodyTemp.length} Temp`)

    return result
  }

  /** Read today's health data */
  async readTodayData(): Promise<HealthData> {
    const now = new Date()
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    return this.readData(startOfDay, now)
  }

  /** Find the earliest date that has any health data by probing aggregated monthly buckets */
  private async findEarliestDataDate(): Promise<Date | null> {
    if (!this.isAvailable) return null

    const now = new Date()
    const tenYearsAgo = new Date(now.getFullYear() - 10, now.getMonth(), now.getDate())

    // Probe multiple data types with monthly buckets — very cheap, one request per type
    const dataTypes: HealthDataType[] = [
      'heartRate', 'steps', 'oxygenSaturation', 'heartRateVariability', 'bodyTemperature',
    ]

    let earliest: Date | null = null

    for (const dt of dataTypes) {
      try {
        const agg = await Health.queryAggregated({
          dataType: dt,
          startDate: tenYearsAgo.toISOString(),
          endDate: now.toISOString(),
          bucket: 'month',
          aggregation: 'sum',
        })
        if (agg.samples && agg.samples.length > 0) {
          // samples are sorted ascending — first one is the oldest bucket
          const firstDate = new Date(agg.samples[0].startDate)
          if (!earliest || firstDate < earliest) {
            earliest = firstDate
          }
        }
      } catch (e) {
        console.warn(`[HealthConnect] Failed to probe ${dt}:`, e)
      }
    }

    // Also check workouts (different API)
    try {
      const workouts = await Health.queryWorkouts({
        startDate: tenYearsAgo.toISOString(),
        endDate: now.toISOString(),
        limit: 1,
        ascending: true,
      })
      if (workouts.workouts && workouts.workouts.length > 0) {
        const firstWorkout = new Date(workouts.workouts[0].startDate)
        if (!earliest || firstWorkout < earliest) {
          earliest = firstWorkout
        }
      }
    } catch (e) {
      console.warn('[HealthConnect] Failed to probe workouts:', e)
    }

    // Also check sleep
    try {
      const sleepResult = await Health.readSamples({
        dataType: 'sleep' as HealthDataType,
        startDate: tenYearsAgo.toISOString(),
        endDate: now.toISOString(),
        limit: 1,
        ascending: true,
      })
      if (sleepResult.samples && sleepResult.samples.length > 0) {
        const firstSleep = new Date(sleepResult.samples[0].startDate)
        if (!earliest || firstSleep < earliest) {
          earliest = firstSleep
        }
      }
    } catch (e) {
      console.warn('[HealthConnect] Failed to probe sleep:', e)
    }

    console.log('[HealthConnect] Earliest data date:', earliest?.toISOString() ?? 'none found')
    return earliest
  }

  /** Read ALL historical data from Health Connect — auto-detects the earliest date */
  async readAllData(): Promise<HealthData> {
    if (!this.isAvailable) {
      console.log('[HealthConnect] NOT native platform, returning empty data')
      return this.getEmptyData()
    }

    // Step 1: Find earliest date with data
    console.log('[HealthConnect] Detecting earliest data date...')
    const earliest = await this.findEarliestDataDate()

    if (!earliest) {
      console.log('[HealthConnect] No historical data found at all')
      return this.getEmptyData()
    }

    // Step 2: Set start to the beginning of the earliest day
    const startDate = new Date(earliest.getFullYear(), earliest.getMonth(), earliest.getDate(), 0, 0, 0, 0)
    const endDate = new Date()

    const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / 86_400_000)
    console.log(`[HealthConnect] Syncing ${totalDays} days: ${startDate.toDateString()} → ${endDate.toDateString()}`)

    // Step 3: Read all data in one shot for the full range
    const result = await this.readData(startDate, endDate)

    console.log(`[HealthConnect] Sync summary: ${result.heartRates.length} HR, ${result.steps.length} steps, ${result.sleep.length} sleep, ${result.workouts.length} workouts`)
    return result
  }

  /** Read data for the last N days */
  async readDataForDays(days: number): Promise<HealthData> {
    const now = new Date()
    const startDate = new Date(now)
    startDate.setDate(startDate.getDate() - days)
    return this.readData(startDate, now)
  }

  /** Read aggregated daily averages/sums for the last N days.
   *  Uses queryAggregated (bucket='day') which has no 100-record limit
   *  and is much more efficient for chart rendering. */
  async readAggregatedDataForDays(days: number): Promise<Pick<HealthData, 'dailyHeartRate' | 'dailySteps' | 'dailyOxygenSat' | 'dailyHRV' | 'dailyBodyTemp'>> {
    if (!this.isAvailable) {
      return { dailyHeartRate: [], dailySteps: [], dailyOxygenSat: [], dailyHRV: [], dailyBodyTemp: [] }
    }

    const now = new Date()
    const startDate = new Date(now)
    startDate.setDate(startDate.getDate() - days)

    const fmt = (d: Date) => d.toISOString()
    const toDaily = (samples: Array<{ startDate: string; value: number }>): DailyAggregated[] =>
      samples.map(s => ({
        date: new Date(s.startDate).toISOString().slice(0, 10), // YYYY-MM-DD
        value: s.value,
      }))

    const empty = { dailyHeartRate: [], dailySteps: [], dailyOxygenSat: [], dailyHRV: [], dailyBodyTemp: [] }

    try {
      const [hrAgg, stepsAgg, spo2Agg, hrvAgg, tempAgg] = await Promise.all([
        Health.queryAggregated({ dataType: 'heartRate', startDate: fmt(startDate), endDate: fmt(now), bucket: 'day', aggregation: 'average' }).catch(() => ({ samples: [] })),
        Health.queryAggregated({ dataType: 'steps', startDate: fmt(startDate), endDate: fmt(now), bucket: 'day', aggregation: 'sum' }).catch(() => ({ samples: [] })),
        Health.queryAggregated({ dataType: 'oxygenSaturation', startDate: fmt(startDate), endDate: fmt(now), bucket: 'day', aggregation: 'average' }).catch(() => ({ samples: [] })),
        Health.queryAggregated({ dataType: 'heartRateVariability', startDate: fmt(startDate), endDate: fmt(now), bucket: 'day', aggregation: 'average' }).catch(() => ({ samples: [] })),
        Health.queryAggregated({ dataType: 'bodyTemperature', startDate: fmt(startDate), endDate: fmt(now), bucket: 'day', aggregation: 'average' }).catch(() => ({ samples: [] })),
      ])

      console.log('[HealthConnect] Aggregated daily:', {
        hr: hrAgg.samples?.length ?? 0,
        steps: stepsAgg.samples?.length ?? 0,
        spo2: spo2Agg.samples?.length ?? 0,
        hrv: hrvAgg.samples?.length ?? 0,
        temp: tempAgg.samples?.length ?? 0,
      })

      return {
        dailyHeartRate: toDaily((hrAgg as any).samples ?? []),
        dailySteps: toDaily((stepsAgg as any).samples ?? []),
        dailyOxygenSat: toDaily((spo2Agg as any).samples ?? []).map(d => ({
          ...d,
          value: d.value < 1 ? Math.round(d.value * 100) : d.value, // SpO2 may come as ratio 0.98
        })),
        dailyHRV: toDaily((hrvAgg as any).samples ?? []),
        dailyBodyTemp: toDaily((tempAgg as any).samples ?? []),
      }
    } catch (e) {
      console.error('[HealthConnect] Aggregated read failed:', e)
      return empty
    }
  }

  /** Get aggregated data (steps, calories, etc.) */
  async getAggregated(
    dataType: HealthDataType,
    startDate: Date,
    endDate: Date,
    bucket?: 'hour' | 'day'
  ) {
    if (!this.isAvailable) return { samples: [] }
    try {
      return await Health.queryAggregated({
        dataType,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        bucket: bucket ?? 'day',
      })
    } catch {
      return { samples: [] }
    }
  }

  private getEmptyData(): HealthData {
    return {
      heartRates: [],
      steps: [],
      sleep: [],
      workouts: [],
      oxygenSat: [],
      bloodPressures: [],
      hrv: [],
      bodyTemp: [],
      dailyHeartRate: [],
      dailySteps: [],
      dailyOxygenSat: [],
      dailyHRV: [],
      dailyBodyTemp: [],
    }
  }
}

export const healthConnect = new HealthConnectService()
