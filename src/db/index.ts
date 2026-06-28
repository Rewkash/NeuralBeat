import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from './schema'

const connectionString = import.meta.env.VITE_NEON_CONNECTION_STRING!

export const sql = neon(connectionString)
export const db = drizzle(sql, { schema })
