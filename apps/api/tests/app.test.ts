import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app.js'

const database = {
  health: vi.fn().mockResolvedValue({ database: true }),
  listJobs: vi.fn().mockResolvedValue({ jobs: [], total: 0 }),
  startRun: vi.fn(),
  finishRun: vi.fn(),
  ingest: vi.fn(),
}

const app = createApp({ database, token: 'test-service-token' })

describe('API boundaries', () => {
  it('reports database health', async () => {
    const response = await request(app).get('/api/health')
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok', database: 'ok' })
  })

  it('rejects ingestion without a service token', async () => {
    const response = await request(app).post('/api/internal/jobs/bulk-ingest').send({ jobs: [] })
    expect(response.status).toBe(401)
    expect(database.ingest).not.toHaveBeenCalled()
  })

  it('rejects an invalid job URL before database access', async () => {
    const response = await request(app)
      .post('/api/internal/jobs/bulk-ingest')
      .set('Authorization', 'Bearer test-service-token')
      .send({ runId: '5ba143ec-fd26-49d4-84f3-a0659e589810', jobs: [{ sourceKey: 'remotive', sourceJobUrl: 'http://localhost/', companyName: 'Test', jobTitle: 'Engineer' }] })
    expect(response.status).toBe(400)
    expect(database.ingest).not.toHaveBeenCalled()
  })

  it('rejects anonymous job listings', async () => {
    const response = await request(app).get('/api/jobs')
    expect(response.status).toBe(401)
  })
})
