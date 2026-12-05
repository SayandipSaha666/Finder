import { z } from 'zod'
import { jobSchema, normalizeJobUrl } from '../schema/job.schema.js'

export { jobSchema, normalizeJobUrl }

// Create content hash for deduplication
export function createContentHash(job: z.infer<typeof jobSchema>): string {
  const content = JSON.stringify({
    sourceKey: job.sourceKey,
    externalId: job.externalId,
    sourceJobUrl: job.sourceJobUrl,
    companyName: job.companyName,
    jobTitle: job.jobTitle,
    description: job.description,
    location: job.location,
    employmentType: job.employmentType,
    workMode: job.workMode,
    experienceLevel: job.experienceLevel,
    requiredSkills: job.requiredSkills,
    preferredSkills: job.preferredSkills,
  })
  return createHash(content)
}

// Simple hash function (not cryptographic - for content deduplication)
function createHash(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16)
}
