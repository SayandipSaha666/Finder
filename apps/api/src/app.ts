import express, { Express } from 'express'
import { errorHandler } from './middleware/error-handler.js'
import { serviceAuth } from './middleware/service-auth.js'
import { createHealthRoutes } from './routes/health.routes.js'
import { createConfigRoutes } from './routes/config.routes.js'
import { createProfileRoutes } from './routes/profile.routes.js'
import { createDiscoveryRunsRoutes } from './routes/discovery-runs.routes.js'
import { createIngestionRoutes } from './routes/ingestion.routes.js'
import { createJobsRoutes } from './routes/jobs.routes.js'
import type { Database } from './repositories/database.repository.js'

export interface AppDependencies {
  database: Database
  token: string
}

export const createApp = (dependencies: AppDependencies): Express => {
  const { database, token } = dependencies

  const app = express()

  // Middleware
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))

  // Public routes (no auth required)
  createHealthRoutes(app, database)

  // Protected routes (auth required)
  const authMiddleware = serviceAuth(token)
  app.use(authMiddleware)

  // Configuration routes
  const configRouter = express.Router()
  createConfigRoutes(configRouter)
  app.use('/api', configRouter)

  const profileRouter = express.Router()
  createProfileRoutes(profileRouter)
  app.use('/api', profileRouter)

  // Discovery runs routes
  const discoveryRunsRouter = express.Router()
  createDiscoveryRunsRoutes(discoveryRunsRouter)
  app.use('/api', discoveryRunsRouter)

  // Ingestion routes
  const ingestionRouter = express.Router()
  createIngestionRoutes(ingestionRouter)
  app.use('/api', ingestionRouter)

  // Jobs query routes
  const jobsRouter = express.Router()
  createJobsRoutes(jobsRouter)
  app.use('/api', jobsRouter)

  // Error handler must be last
  app.use(errorHandler)

  return app
}

// For testing only - default export for legacy compatibility
export default createApp
