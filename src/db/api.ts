import { sql } from './index'

export interface DashboardStats {
  heartRate: number | null
  stepsToday: number | null
  sleepHours: number | null
  workoutsWeek: number
  workoutTypes: string[]
  latestInsight: string | null
}

export async function getDashboardStats(userId: string): Promise<DashboardStats> {
  const hr = await sql`
    SELECT bpm FROM heart_rates 
    WHERE user_id = ${userId} 
    ORDER BY recorded_at DESC 
    LIMIT 1
  `
  
  const stp = await sql`
    SELECT count FROM steps 
    WHERE user_id = ${userId} 
    ORDER BY recorded_at DESC 
    LIMIT 1
  `
  
  const slp = await sql`
    SELECT duration_hours FROM sleep_sessions 
    WHERE user_id = ${userId} 
    ORDER BY started_at DESC 
    LIMIT 1
  `
  
  const workouts = await sql`
    SELECT type FROM workouts 
    WHERE user_id = ${userId} 
    AND started_at >= NOW() - INTERVAL '7 days'
  `

  const latestInsight = await sql`
    SELECT recommendation FROM ai_insights
    WHERE user_id = ${userId}
    ORDER BY analyzed_at DESC
    LIMIT 1
  `

  return {
    heartRate: (hr[0] as any)?.bpm ?? null,
    stepsToday: (stp[0] as any)?.count ?? null,
    sleepHours: (slp[0] as any)?.duration_hours ?? null,
    workoutsWeek: workouts.length,
    workoutTypes: (workouts as any[]).map((w: any) => w.type as string),
    latestInsight: (latestInsight[0] as any)?.recommendation ?? null,
  }
}

export async function insertHeartRate(userId: string, bpm: number, recordedAt?: string, source: string = 'health_connect') {
  const rTime = recordedAt || new Date().toISOString()
  await sql`
    INSERT INTO heart_rates (user_id, bpm, recorded_at, source)
    SELECT ${userId}, ${bpm}, ${rTime}, ${source}
    WHERE NOT EXISTS (
      SELECT 1 FROM heart_rates 
      WHERE user_id = ${userId} AND recorded_at = ${rTime}
    )
  `
}

export async function insertSteps(userId: string, count: number, recordedAt?: string, source: string = 'health_connect') {
  const rTime = recordedAt || new Date().toISOString()
  await sql`
    INSERT INTO steps (user_id, count, recorded_at, source)
    SELECT ${userId}, ${count}, ${rTime}, ${source}
    WHERE NOT EXISTS (
      SELECT 1 FROM steps 
      WHERE user_id = ${userId} AND recorded_at = ${rTime}
    )
  `
}

export async function insertSleep(
  userId: string,
  startedAt: string,
  endedAt: string,
  durationHours: number,
  source: string = 'health_connect'
) {
  await sql`
    INSERT INTO sleep_sessions (user_id, started_at, ended_at, duration_hours, source)
    SELECT ${userId}, ${startedAt}, ${endedAt}, ${durationHours}, ${source}
    WHERE NOT EXISTS (
      SELECT 1 FROM sleep_sessions 
      WHERE user_id = ${userId} AND started_at = ${startedAt}
    )
  `
}

export async function insertWorkout(
  userId: string,
  type: string,
  startedAt: string,
  endedAt: string | null,
  durationMinutes: number | null,
  caloriesBurned: number | null,
  avgHeartRate: number | null,
  source: string = 'health_connect'
) {
  await sql`
    INSERT INTO workouts (user_id, type, started_at, ended_at, duration_minutes, calories_burned, avg_heart_rate, source)
    SELECT ${userId}, ${type}, ${startedAt}, ${endedAt}, ${durationMinutes}, ${caloriesBurned}, ${avgHeartRate}, ${source}
    WHERE NOT EXISTS (
      SELECT 1 FROM workouts 
      WHERE user_id = ${userId} AND started_at = ${startedAt}
    )
  `
}

export async function insertAIInsight(
  userId: string,
  model: string,
  inputSummary: string,
  recommendation: string
) {
  await sql`
    INSERT INTO ai_insights (user_id, model, input_summary, recommendation)
    VALUES (${userId}, ${model}, ${inputSummary}, ${recommendation})
  `
}

export async function getDatabaseCounts(userId: string) {
  // Count unique calendar days with records (all time)
  const hr = await sql`SELECT COUNT(DISTINCT TO_CHAR(recorded_at, 'YYYY-MM-DD'))::int as count FROM heart_rates WHERE user_id = ${userId}`
  const stp = await sql`SELECT COUNT(DISTINCT TO_CHAR(recorded_at, 'YYYY-MM-DD'))::int as count FROM steps WHERE user_id = ${userId}`
  const slp = await sql`SELECT COUNT(DISTINCT TO_CHAR(started_at, 'YYYY-MM-DD'))::int as count FROM sleep_sessions WHERE user_id = ${userId}`
  const wrk = await sql`SELECT COUNT(DISTINCT TO_CHAR(started_at, 'YYYY-MM-DD'))::int as count FROM workouts WHERE user_id = ${userId}`

  return {
    heartRates: hr[0]?.count ?? 0,
    steps: stp[0]?.count ?? 0,
    sleep: slp[0]?.count ?? 0,
    workouts: wrk[0]?.count ?? 0,
  }
}

export async function cleanDatabaseDuplicates(userId: string) {
  // 1. Clean heart rates
  await sql`
    DELETE FROM heart_rates a USING heart_rates b 
    WHERE a.id < b.id AND a.user_id = b.user_id AND a.user_id = ${userId} AND a.recorded_at = b.recorded_at
  `
  // 2. Clean steps
  await sql`
    DELETE FROM steps a USING steps b 
    WHERE a.id < b.id AND a.user_id = b.user_id AND a.user_id = ${userId} AND a.recorded_at = b.recorded_at
  `
  // 3. Clean sleep
  await sql`
    DELETE FROM sleep_sessions a USING sleep_sessions b 
    WHERE a.id < b.id AND a.user_id = b.user_id AND a.user_id = ${userId} AND a.started_at = b.started_at
  `
  // 4. Clean workouts
  await sql`
    DELETE FROM workouts a USING workouts b 
    WHERE a.id < b.id AND a.user_id = b.user_id AND a.user_id = ${userId} AND a.started_at = b.started_at
  `
}

export async function deleteAllUserData(userId: string) {
  await sql`DELETE FROM heart_rates WHERE user_id = ${userId}`
  await sql`DELETE FROM steps WHERE user_id = ${userId}`
  await sql`DELETE FROM sleep_sessions WHERE user_id = ${userId}`
  await sql`DELETE FROM workouts WHERE user_id = ${userId}`
  await sql`DELETE FROM ai_insights WHERE user_id = ${userId}`
}
