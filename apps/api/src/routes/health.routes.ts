import { Express } from 'express'
import type { Database } from '../repositories/database.repository.js'

export const createHealthRoutes = (app: Express, database: Database): void => {
  app.get('/api/health', async (req, res) => {
    const health = await database.health()
    res.json({
      status: 'ok',
      database: health.database ? 'ok' : 'unavailable',
    })
  })
}
