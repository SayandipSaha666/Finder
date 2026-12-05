import { JobSourceAdapter, FetchJobsParams, NormalizedJobRecord, RateLimitInfo } from './job-source.adapter.js'

// Remotive API response types
interface RemotiveJob {
  id: number
  title: string
  company_name: string
  company_url: string | null
  company_url_has_ssl: boolean
  description: string
  city: string | null
  state: string | null
  country: string
  country_iso: string
  full_address: string | null
  remote: boolean
  type: string
  salary: string | null
  tags: string[]
  publication_date: string
  referral_program: boolean
  salary_currency: string | null
  salary_minimum: number | null
  salary_maximum: number | null
  salary_interval: string | null
  work_hours: string | null
}

interface RemotiveResponse {
  jobs: RemotiveJob[]
  total: number
  page: number
  per_page: number
  last_page: number
}

// Rate limits per Remotive docs: ~4 polls/day advised
const REMOTIVE_RATE_LIMIT: RateLimitInfo = {
  maxRequests: 4,
  periodMs: 24 * 60 * 60 * 1000, // 24 hours
}

export class RemotiveAdapter implements JobSourceAdapter {
  readonly key = 'remotive'
  readonly name = 'Remotive'
  readonly transport = 'rest_api'
  private readonly baseUrl = 'https://remotive.com/api/remote-jobs'

  async fetchJobs(params?: FetchJobsParams): Promise<NormalizedJobRecord[]> {
    const searchParams = new URLSearchParams()

    if (params?.search) {
      searchParams.append('search', params.search)
    }
    if (params?.limit) {
      searchParams.append('limit', params.limit.toString())
    }

    const url = `${this.baseUrl}?${searchParams.toString()}`

    // Create AbortController for timeout (Node.js fetch doesn't support timeout directly)
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 30000)

    try {
      const response = await fetch(url, { signal: controller.signal })

      if (!response.ok) {
        throw new Error(`Remotive API error: ${response.status} ${response.statusText}`)
      }

      const data: RemotiveResponse = await response.json()
      return data.jobs.map(this.mapToNormalizedJob)
    } finally {
      clearTimeout(timeoutId)
    }
  }

  private mapToNormalizedJob(job: RemotiveJob): NormalizedJobRecord {
    // Remotive pubDate is without timezone - leave as null per spec
    const rawDate = job.publication_date

    // Determine work mode: remote if remote flag is true, otherwise full_address might indicate location
    const workMode = job.remote ? 'remote' : 'onsite'

    return {
      sourceKey: this.key,
      externalId: job.id.toString(),
      sourceJobUrl: `https://remotive.com/job/${job.id}`,
      applicationUrl: job.company_url || null,
      companyName: job.company_name,
      jobTitle: job.title,
      description: job.description,
      location: job.full_address || (job.state && job.country ? `${job.state}, ${job.country}` : job.country),
      employmentType: this.mapEmploymentType(job.type),
      workMode: workMode,
      experienceLevel: null, // Not provided by API
      requiredSkills: job.tags.length > 0 ? job.tags.join(', ') : null,
      preferredSkills: null,
      postedAt: null, // No timezone in response, per spec leave null
      sourceUpdatedAt: null,
      sourceExpiresAt: null,
      closingAt: null,
      rawSourceData: job,
    }
  }

  private mapEmploymentType(type: string): string | null {
    const normalized = type.toLowerCase()
    if (normalized.includes('full') || normalized.includes('permanent')) {
      return 'full-time'
    }
    if (normalized.includes('part')) {
      return 'part-time'
    }
    if (normalized.includes('contract') || normalized.includes('freelance')) {
      return 'contract'
    }
    if (normalized.includes('intern')) {
      return 'internship'
    }
    if (normalized.includes('temporary')) {
      return 'temporary'
    }
    return null
  }

  getRateLimit(): RateLimitInfo {
    return { ...REMOTIVE_RATE_LIMIT }
  }

  validateJob(record: unknown): boolean {
    if (typeof record !== 'object' || record === null) return false
    const r = record as Record<string, unknown>
    return (
      typeof r.id === 'number' &&
      typeof r.title === 'string' &&
      typeof r.company_name === 'string' &&
      typeof r.description === 'string' &&
      typeof r.country === 'string' &&
      typeof r.remote === 'boolean' &&
      typeof r.publication_date === 'string'
    )
  }
}
