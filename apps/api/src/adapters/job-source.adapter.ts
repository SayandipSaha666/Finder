import { z } from 'zod'

// Adapter contract for all job source connectors
export interface JobSourceAdapter {
  readonly key: string
  readonly name: string
  readonly transport: string

  /**
   * Fetch jobs from the source with optional filters
   * @param params - Optional filtering parameters
   * @returns Array of normalized job records
   */
  fetchJobs(params?: FetchJobsParams): Promise<NormalizedJobRecord[]>

  /**
   * Get rate limit information for this source
   */
  getRateLimit(): RateLimitInfo

  /**
   * Validate a job record from this source
   */
  validateJob(record: unknown): boolean
}

export interface FetchJobsParams {
  limit?: number
  page?: number
  search?: string
  location?: string
  workMode?: string
  employmentType?: string
}

export interface RateLimitInfo {
  maxRequests: number
  periodMs: number
  remaining?: number
  resetAt?: string
}

export interface NormalizedJobRecord {
  sourceKey: string
  externalId?: string | null
  sourceJobUrl: string
  applicationUrl?: string | null
  companyName: string
  jobTitle: string
  description?: string | null
  location?: string | null
  employmentType?: string | null
  workMode?: string | null
  experienceLevel?: string | null
  requiredSkills?: string | null
  preferredSkills?: string | null
  postedAt?: string | null
  sourceUpdatedAt?: string | null
  sourceExpiresAt?: string | null
  closingAt?: string | null
  rawSourceData?: unknown
}

// Validation schema
export const normalizedJobSchema = z.object({
  sourceKey: z.string().min(1),
  externalId: z.string().nullable().optional(),
  sourceJobUrl: z.string().url(),
  applicationUrl: z.string().url().optional().nullable(),
  companyName: z.string().min(1),
  jobTitle: z.string().min(1),
  description: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  employmentType: z.string().optional().nullable(),
  workMode: z.string().optional().nullable(),
  experienceLevel: z.string().optional().nullable(),
  requiredSkills: z.string().optional().nullable(),
  preferredSkills: z.string().optional().nullable(),
  postedAt: z.string().optional().nullable(),
  sourceUpdatedAt: z.string().optional().nullable(),
  sourceExpiresAt: z.string().optional().nullable(),
  closingAt: z.string().optional().nullable(),
  rawSourceData: z.unknown().optional(),
})

export type NormalizedJobInput = z.infer<typeof normalizedJobSchema>
