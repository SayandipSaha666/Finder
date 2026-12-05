import { describe, expect, it } from 'vitest'
import { normalizeJobUrl } from '../src/services/ingestion.service.js'
import { jobSchema } from '../src/schema/job.schema.js'

describe('job ingestion contract', () => {
  it('removes tracking parameters without discarding job identity', () => {
    expect(normalizeJobUrl('https://example.test/jobs/123?utm_source=news&id=42'))
      .toBe('https://example.test/jobs/123?id=42')
  })

  it('preserves unknown dates as null', () => {
    const job = jobSchema.parse({ sourceKey: 'remotive', sourceJobUrl: 'https://remotive.com/job/1', companyName: 'Test', jobTitle: 'Engineer' })
    expect(job.postedAt).toBeNull()
    expect(job.closingAt).toBeNull()
  })
})
