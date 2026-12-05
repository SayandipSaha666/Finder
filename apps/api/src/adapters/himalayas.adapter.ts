import { JobSourceAdapter, FetchJobsParams, NormalizedJobRecord, RateLimitInfo } from './job-source.adapter.js'

// Himalayas API response types
interface HimalayasJob {
  id: string
  title: string
  company_name: string
  company_logo_url: string | null
  job_url: string
  application_url: string | null
  location: string | null
  work_mode: string
  employment_type: string
  salary: string | null
  description: string
  posted_at: string
  expires_at: string | null
  skills: string[]
  tags: string[]
  seniority_level: string | null
}

interface HimalayasSearchResponse {
  jobs: HimalayasJob[]
  page: number
  per_page: number
  total: number
  has_more: boolean
}

// Rate limits based on Himalayas docs
const HIMALAYAS_RATE_LIMIT: RateLimitInfo = {
  maxRequests: 10,
  periodMs: 60 * 60 * 1000, // 1 hour
}

export class HimalayasAdapter implements JobSourceAdapter {
  readonly key = 'himalayas'
  readonly name = 'Himalayas'
  readonly transport = 'rest_api'
  private readonly baseUrl = 'https://himalayas.app/api'

  async fetchJobs(params?: FetchJobsParams): Promise<NormalizedJobRecord[]> {
    const jobs: HimalayasJob[] = []
    let page = params?.page || 1
    const perPage = params?.limit || 50

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 30000)

    try {
      while (true) {
        const url = `${this.baseUrl}/jobs/api/search`
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({
            query: params?.search || '',
            location: params?.location || '',
            work_mode: params?.workMode || '',
            employment_type: params?.employmentType || '',
            page,
            per_page: perPage,
          }),
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`Himalayas API error: ${response.status} ${response.statusText}`)
        }

        const data: HimalayasSearchResponse = await response.json()

        // Extend jobs array with results
        jobs.push(...data.jobs)

        // Stop if no more pages
        if (!data.has_more || jobs.length >= (params?.limit || Infinity)) {
          break
        }

        page++
      }
    } finally {
      clearTimeout(timeoutId)
    }

    // Apply limit after collection (not server-side filtering)
    const limitedJobs = jobs.slice(0, params?.limit || jobs.length)
    return limitedJobs.map(this.mapToNormalizedJob)
  }

  private mapToNormalizedJob(job: HimalayasJob): NormalizedJobRecord {
    // Himalayas pubDate is documented as last-update time, NOT posted time
    // Per spec: retain as sourceUpdatedAt, not postedAt
    // expiryDate is not a closing deadline - retain as sourceExpiresAt

    return {
      sourceKey: this.key,
      externalId: job.id,
      sourceJobUrl: job.job_url,
      applicationUrl: job.application_url || null,
      companyName: job.company_name,
      jobTitle: job.title,
      description: job.description,
      location: job.location,
      employmentType: this.mapEmploymentType(job.employment_type),
      workMode: this.mapWorkMode(job.work_mode),
      experienceLevel: this.mapExperienceLevel(job.seniority_level),
      requiredSkills: job.skills.length > 0 ? job.skills.join(', ') : null,
      preferredSkills: job.tags.length > 0 ? job.tags.join(', ') : null,
      postedAt: null, // Use sourceUpdatedAt instead per spec
      sourceUpdatedAt: job.posted_at,
      sourceExpiresAt: job.expires_at || null,
      closingAt: null, // Himalayas expiryDate is not a guaranteed closing deadline
      rawSourceData: job,
    }
  }

  private mapEmploymentType(type: string): string | null {
    const normalized = type.toLowerCase()
    if (normalized.includes('full')) {
      return 'full-time'
    }
    if (normalized.includes('part')) {
      return 'part-time'
    }
    if (normalized.includes('contract')) {
      return 'contract'
    }
    if (normalized.includes('intern')) {
      return 'internship'
    }
    return null
  }

  private mapWorkMode(mode: string): string | null {
    const normalized = mode.toLowerCase()
    if (normalized.includes('remote')) {
      return 'remote'
    }
    if (normalized.includes('hybrid')) {
      return 'hybrid'
    }
    if (normalized.includes('onsite') || normalized.includes('office')) {
      return 'onsite'
    }
    return null
  }

  private mapExperienceLevel(level: string | null): string | null {
    if (!level) return null
    const normalized = level.toLowerCase()
    if (normalized.includes('entry') || normalized.includes('junior') || normalized.includes('beginner')) {
      return 'entry'
    }
    if (normalized.includes('mid') || normalized.includes('intermediate')) {
      return 'mid'
    }
    if (normalized.includes('senior') || normalized.includes('lead') || normalized.includes('principal')) {
      return 'senior'
    }
    if (normalized.includes('exec') || normalized.includes('director') || normalized.includes('vp')) {
      return 'executive'
    }
    return null
  }

  getRateLimit(): RateLimitInfo {
    return { ...HIMALAYAS_RATE_LIMIT }
  }

  validateJob(record: unknown): boolean {
    if (typeof record !== 'object' || record === null) return false
    const r = record as Record<string, unknown>
    return (
      typeof r.id === 'string' &&
      typeof r.title === 'string' &&
      typeof r.company_name === 'string' &&
      typeof r.job_url === 'string' &&
      typeof r.posted_at === 'string'
    )
  }
}
