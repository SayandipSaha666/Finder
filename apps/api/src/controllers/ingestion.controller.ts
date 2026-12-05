import { Request, Response } from 'express'
import { jobRepository, jobSourceRepository, discoveryRunRepository, discoveryRunJobRepository } from '../repositories/database.repository.js'
import { createContentHash, normalizeJobUrl } from '../services/ingestion.service.js'
import { ApiError } from '../errors/api-error.js'

export const createIngestionController = () => {
  // POST /api/internal/jobs/bulk-ingest - Ingest jobs for a run
  const bulkIngest = async (req: Request, res: Response): Promise<void> => {
    const { runId, jobs } = req.body as {
      runId: string
      jobs: Array<{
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
      }>
    }

    if (!runId || typeof runId !== 'string') {
      throw new ApiError(400, 'INVALID_RUN_ID', 'runId is required and must be a string')
    }

    if (!Array.isArray(jobs) || jobs.length === 0) {
      throw new ApiError(400, 'INVALID_JOBS', 'jobs must be a non-empty array')
    }

    if (jobs.length > 50) {
      throw new ApiError(400, 'BATCH_TOO_LARGE', 'Maximum batch size is 50 jobs')
    }

    // Find the run
    const run = await discoveryRunRepository.findById(runId)
    if (!run) {
      throw new ApiError(404, 'RUN_NOT_FOUND', `Discovery run not found: ${runId}`)
    }

    if (run.status !== 'running') {
      throw new ApiError(400, 'RUN_NOT_RUNNING', `Run is not running (status: ${run.status})`)
    }

    // Process jobs
    const results = {
      jobsFound: jobs.length,
      jobsInserted: 0,
      jobsUpdated: 0,
      duplicatesSkipped: 0,
      invalidSkipped: 0,
      errors: [] as Array<{ index: number; message: string }>,
    }

    const validJobs = []
    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i]

      // Validate required fields
      if (!job.sourceKey || !job.companyName || !job.jobTitle || !job.sourceJobUrl) {
        results.errors.push({ index: i, message: 'Missing required field (sourceKey, companyName, jobTitle, sourceJobUrl)' })
        results.invalidSkipped++
        continue
      }

      // Validate URL
      try {
        const parsed = new URL(job.sourceJobUrl)
        if (parsed.protocol !== 'https:') {
          results.errors.push({ index: i, message: 'sourceJobUrl must use https protocol' })
          results.invalidSkipped++
          continue
        }
        if (parsed.username || parsed.password) {
          results.errors.push({ index: i, message: 'URL must not contain credentials' })
          results.invalidSkipped++
          continue
        }
      } catch {
        results.errors.push({ index: i, message: 'Invalid URL format' })
        results.invalidSkipped++
        continue
      }

      validJobs.push(job)
    }

    if (validJobs.length === 0) {
      res.json({
        jobsFound: results.jobsFound,
        jobsInserted: 0,
        jobsUpdated: 0,
        duplicatesSkipped: 0,
        invalidSkipped: results.invalidSkipped,
        errors: results.errors,
      })
      return
    }

    // Ingest valid jobs
    const sourceJobs = new Map<string, string>()
    const jobIdsToLink = []

    for (const job of validJobs) {
      let sourceId = sourceJobs.get(job.sourceKey)
      if (!sourceId) {
        const source = await jobSourceRepository.findByKey(job.sourceKey)
        if (!source) {
          results.errors.push({ index: validJobs.indexOf(job), message: `Unknown source: ${job.sourceKey}` })
          results.invalidSkipped++
          continue
        }
        sourceId = source.id
        sourceJobs.set(job.sourceKey, sourceId)
      }

      const normalizedUrl = normalizeJobUrl(job.sourceJobUrl)

      let existingJob = null
      if (job.externalId) {
        existingJob = await jobRepository.findBySourceAndExternalId(sourceId, job.externalId)
      }
      if (!existingJob) {
        existingJob = await jobRepository.findBySourceAndUrl(sourceId, normalizedUrl)
      }

      const now = new Date()
      const contentHash = createContentHash({
        sourceKey: job.sourceKey,
        externalId: job.externalId || null,
        sourceJobUrl: normalizedUrl,
        companyName: job.companyName,
        jobTitle: job.jobTitle,
        description: job.description || null,
        location: job.location || null,
        employmentType: job.employmentType || null,
        workMode: job.workMode || null,
        experienceLevel: job.experienceLevel || null,
        requiredSkills: job.requiredSkills || null,
        preferredSkills: job.preferredSkills || null,
      })

      const jobData = {
        sourceId,
        externalId: job.externalId || null,
        sourceJobUrl: normalizedUrl,
        applicationUrl: job.applicationUrl || null,
        companyName: job.companyName,
        jobTitle: job.jobTitle,
        description: job.description || null,
        location: job.location || null,
        employmentType: job.employmentType || null,
        workMode: job.workMode || null,
        experienceLevel: job.experienceLevel || null,
        requiredSkills: job.requiredSkills || null,
        preferredSkills: job.preferredSkills || null,
        postedAt: job.postedAt ? new Date(job.postedAt) : null,
        sourceUpdatedAt: job.sourceUpdatedAt ? new Date(job.sourceUpdatedAt) : null,
        sourceExpiresAt: job.sourceExpiresAt ? new Date(job.sourceExpiresAt) : null,
        closingAt: job.closingAt ? new Date(job.closingAt) : null,
        firstDiscoveredAt: existingJob ? existingJob.firstDiscoveredAt : now,
        lastSeenAt: now,
        isActive: true,
        contentHash,
      }

      if (existingJob) {
        if (existingJob.contentHash !== contentHash) {
          await jobRepository.upsert(
            { sourceId_sourceJobUrl: { sourceId, sourceJobUrl: normalizedUrl } },
            jobData
          )
          results.jobsUpdated++
        } else {
          await jobRepository.upsert(
            { sourceId_sourceJobUrl: { sourceId, sourceJobUrl: normalizedUrl } },
            { lastSeenAt: now }
          )
          results.duplicatesSkipped++
        }
      } else {
        const newJob = await jobRepository.create(jobData)
        jobIdsToLink.push(newJob.id)
        results.jobsInserted++
      }
    }

    if (jobIdsToLink.length > 0) {
      await discoveryRunJobRepository.createMany(runId, jobIdsToLink)
    }

    res.json({
      jobsFound: results.jobsFound,
      jobsInserted: results.jobsInserted,
      jobsUpdated: results.jobsUpdated,
      duplicatesSkipped: results.duplicatesSkipped,
      invalidSkipped: results.invalidSkipped,
      errors: results.errors,
    })
  }

  return {
    bulkIngest,
  }
}
