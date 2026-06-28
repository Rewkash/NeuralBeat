import { neon } from '@neondatabase/serverless'

const connectionString = import.meta.env.VITE_NEON_CONNECTION_STRING

if (!connectionString) {
  console.warn('VITE_NEON_CONNECTION_STRING not set — DB will not work')
}

export const sql = connectionString
  ? neon(connectionString)
  : neon('postgresql://placeholder') // fallback — queries will fail but app compiles
