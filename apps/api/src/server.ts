import { env } from './config/env.js'
import { logger } from './config/logger.js'
import { prisma } from './lib/prisma.js'
import { PrismaDatabase } from './repositories/database.repository.js'
import { createApp } from './app.js'

const port = env.PORT
const host = env.HOST

const database = new PrismaDatabase()
const app = createApp({
  database,
  token: env.AGENT_INGEST_TOKEN,
})

const server = app.listen(port, host, async () => {
  logger.info(`Server listening on ${host}:${port}`)

  // Verify database connection on startup
  try {
    const health = await database.health()
    if (!health.database) {
      logger.warn('Database connection unavailable')
    } else {
      logger.info('Database connection established')
    }
  } catch (err) {
    logger.error(`Database health check failed: ${err}`)
  }
})

const gracefulShutdown = async (signal: string) => {
  logger.info(`${signal} received. Shutting down gracefully...`)
  server.close(async () => {
    await prisma.$disconnect()
    logger.info('Server closed')
    process.exit(0)
  })
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
process.on('SIGINT', () => gracefulShutdown('SIGINT'))

export default server
