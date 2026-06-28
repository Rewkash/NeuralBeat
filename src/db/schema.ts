import { pgTable, text, timestamp, integer, real, uuid } from 'drizzle-orm/pg-core'

// ── Users (Neon Auth syncs here) ──
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

// ── Heart rate readings ──
export const heartRates = pgTable('heart_rates', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  bpm: integer('bpm').notNull(),
  recordedAt: timestamp('recorded_at').notNull(),
  source: text('source').default('health_connect'), // health_connect | manual
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

// ── Sleep sessions ──
export const sleepSessions = pgTable('sleep_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  startedAt: timestamp('started_at').notNull(),
  endedAt: timestamp('ended_at').notNull(),
  durationHours: real('duration_hours').notNull(),
  quality: integer('quality'), // 1-5 optional rating
  source: text('source').default('health_connect'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

// ── Step counts ──
export const steps = pgTable('steps', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  count: integer('count').notNull(),
  recordedAt: timestamp('recorded_at').notNull(),
  source: text('source').default('health_connect'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

// ── Workouts ──
export const workouts = pgTable('workouts', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  type: text('type').notNull(), // running, strength, yoga, etc.
  startedAt: timestamp('started_at').notNull(),
  endedAt: timestamp('ended_at'),
  durationMinutes: integer('duration_minutes'),
  caloriesBurned: integer('calories_burned'),
  avgHeartRate: integer('avg_heart_rate'),
  notes: text('notes'),
  source: text('source').default('health_connect'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

// ── AI Analysis results ──
export const aiInsights = pgTable('ai_insights', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  model: text('model').notNull(), // nvidia/gemini/etc
  inputSummary: text('input_summary').notNull(),
  recommendation: text('recommendation').notNull(),
  analyzedAt: timestamp('analyzed_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})
