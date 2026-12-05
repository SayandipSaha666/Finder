import { prisma } from '../lib/prisma.js'
// Prisma types are defined in lib/prisma.ts for now - they'll be auto-generated from Prisma schema

export interface HealthCheck {
  database: boolean
}

export interface Database {
  health(): Promise<HealthCheck>
}

export class PrismaDatabase implements Database {
  async health(): Promise<HealthCheck> {
    try {
      await prisma.$queryRaw`SELECT 1`
      return { database: true }
    } catch {
      return { database: false }
    }
  }
}

// Repository interfaces for Phase 1

export interface JobSource {
  id: string
  key: string
  transport: string
  enabled: boolean
  endpoint: string | null
  notes: string | null
  createdAt: Date
  updatedAt: Date
}

export interface SearchPreference {
  id: string
  roles: string[]
  locations: string[]
  workModes: string[]
  employmentTypes: string[]
  experienceLevels: string[]
  createdAt: Date
  updatedAt: Date
}

export interface Job {
  id: string
  sourceId: string
  externalId: string | null
  sourceJobUrl: string
  applicationUrl: string | null
  companyName: string
  jobTitle: string
  description: string | null
  location: string | null
  employmentType: string | null
  workMode: string | null
  experienceLevel: string | null
  requiredSkills: string | null
  preferredSkills: string | null
  postedAt: Date | null
  sourceUpdatedAt: Date | null
  sourceExpiresAt: Date | null
  closingAt: Date | null
  firstDiscoveredAt: Date
  lastSeenAt: Date
  isActive: boolean
  contentHash: string
  createdAt: Date
  updatedAt: Date
}

export interface DiscoveryRun {
  id: string
  sourceId: string | null
  trigger: string
  status: string
  startedAt: Date
  endedAt: Date | null
  jobsFound: number
  jobsInserted: number
  jobsUpdated: number
  duplicatesSkipped: number
  invalidSkipped: number
  errorSummary: string | null
  createdAt: Date
  updatedAt: Date
}

// JobSource repository
export const jobSourceRepository = {
  findAll: async (): Promise<JobSource[]> => {
    return prisma.jobSource.findMany({
      orderBy: { key: 'asc' },
    })
  },

  findById: async (id: string): Promise<JobSource | null> => {
    return prisma.jobSource.findUnique({ where: { id } })
  },

  findByKey: async (key: string): Promise<JobSource | null> => {
    return prisma.jobSource.findUnique({ where: { key } })
  },

  create: async (data: {
    key: string
    transport?: string
    enabled?: boolean
    endpoint?: string | null
    notes?: string | null
  }): Promise<JobSource> => {
    return prisma.jobSource.create({ data })
  },

  update: async (id: string, data: Partial<JobSource>): Promise<JobSource> => {
    return prisma.jobSource.update({ where: { id }, data })
  },
}

// SearchPreference repository (singleton)
export const searchPreferenceRepository = {
  findFirst: async (): Promise<SearchPreference | null> => {
    return prisma.searchPreference.findFirst({
      orderBy: { createdAt: 'asc' },
    })
  },

  upsert: async (data: {
    roles: string[]
    locations: string[]
    workModes: string[]
    employmentTypes: string[]
    experienceLevels: string[]
  }): Promise<SearchPreference> => {
    return prisma.searchPreference.upsert({
      where: { id: 'singleton' },
      update: data,
      create: { id: 'singleton', ...data },
    })
  },
}

// Job repository
export const jobRepository = {
  findMany: async (
    filter?: {
      sourceId?: string
      workMode?: string
      employmentType?: string
    },
    pagination?: { page: number; limit: number }
  ) => {
    const page = pagination?.page ?? 1
    const limit = pagination?.limit ?? 20
    const skip = (page - 1) * limit

    const where: any = {}
    if (filter?.sourceId) where.sourceId = filter.sourceId
    if (filter?.workMode) where.workMode = filter.workMode
    if (filter?.employmentType) where.employmentType = filter.employmentType

    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where,
        orderBy: { lastSeenAt: 'desc', createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.job.count({ where }),
    ])

    return { jobs, total, page, limit }
  },

  findById: async (id: string): Promise<Job | null> => {
    return prisma.job.findUnique({ where: { id } })
  },

  create: async (data: any): Promise<Job> => {
    return prisma.job.create({ data })
  },

  upsert: async (
    where: any,
    data: any
  ): Promise<Job> => {
    return prisma.job.upsert({ where, create: data, update: data })
  },

  // Get jobs by source and external ID
  findBySourceAndExternalId: async (
    sourceId: string,
    externalId: string
  ): Promise<Job | null> => {
    return prisma.job.findUnique({
      where: { sourceId_externalId: { sourceId, externalId } },
    })
  },

  // Get jobs by source and canonical URL
  findBySourceAndUrl: async (
    sourceId: string,
    sourceJobUrl: string
  ): Promise<Job | null> => {
    return prisma.job.findUnique({
      where: { sourceId_sourceJobUrl: { sourceId, sourceJobUrl } },
    })
  },

  // Get job by canonical URL only (for ID-less records)
  findByUrlOnly: async (sourceJobUrl: string): Promise<Job | null> => {
    return prisma.job.findFirst({
      where: { sourceJobUrl, externalId: null },
      orderBy: { createdAt: 'asc' },
    })
  },
}

// DiscoveryRun repository
export const discoveryRunRepository = {
  findMany: async (
    filter?: { sourceId?: string },
    pagination?: { page: number; limit: number }
  ) => {
    const page = pagination?.page ?? 1
    const limit = pagination?.limit ?? 20
    const skip = (page - 1) * limit

    const where: any = {}
    if (filter?.sourceId) where.sourceId = filter.sourceId

    const [runs, total] = await Promise.all([
      prisma.discoveryRun.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.discoveryRun.count({ where }),
    ])

    return { runs, total, page, limit }
  },

  findById: async (id: string): Promise<DiscoveryRun | null> => {
    return prisma.discoveryRun.findUnique({ where: { id } })
  },

  findRunningBySource: async (sourceId: string): Promise<DiscoveryRun | null> => {
    return prisma.discoveryRun.findFirst({
      where: { sourceId, status: 'running' },
      orderBy: { startedAt: 'desc' },
    })
  },

  create: async (data: any): Promise<DiscoveryRun> => {
    return prisma.discoveryRun.create({ data })
  },

  update: async (
    id: string,
    data: Partial<DiscoveryRun>
  ): Promise<DiscoveryRun> => {
    return prisma.discoveryRun.update({ where: { id }, data })
  },

  // Mark expired running runs as failed
  markExpiredAsFailed: async (deadline: Date): Promise<number> => {
    const result = await prisma.discoveryRun.updateMany({
      where: {
        status: 'running',
        startedAt: { lte: deadline },
      },
      data: {
        status: 'failed',
        errorSummary: 'Discovery run expired and marked as failed',
      },
    })
    return result.count
  },
}

// DiscoveryRunJob join table repository
export const discoveryRunJobRepository = {
  createMany: async (
    runId: string,
    jobIds: string[]
  ): Promise<void> => {
    if (jobIds.length === 0) return

    await prisma.discoveryRunJob.createMany({
      data: jobIds.map((jobId) => ({
        discoveryRunId: runId,
        jobId,
      })),
    })
  },
}
