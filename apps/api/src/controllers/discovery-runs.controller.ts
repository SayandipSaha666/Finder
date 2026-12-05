import { Request, Response } from 'express'
import { discoveryRunRepository, jobSourceRepository } from '../repositories/database.repository.js'
import { ApiError } from '../errors/api-error.js'
import { generateUUID } from '../lib/uuid.js'

export const createDiscoveryRunsController = () => {
  // POST /api/internal/discovery-runs - Start a new discovery run
  const startRun = async (req: Request, res: Response): Promise<void> => {
    const sourceKey = req.body.sourceKey as string
    const trigger = (req.body.trigger as string) || 'manual'

    if (trigger !== 'manual' && trigger !== 'scheduled') {
      throw new ApiError(400, 'INVALID_TRIGGER', `Invalid trigger: ${trigger}. Must be 'manual' or 'scheduled'.`)
    }

    // Find the source
    const source = await jobSourceRepository.findByKey(sourceKey)
    if (!source) {
      throw new ApiError(404, 'SOURCE_NOT_FOUND', `Source not found: ${sourceKey}`)
    }

    // Check if source is enabled
    if (!source.enabled) {
      throw new ApiError(400, 'SOURCE_DISABLED', `Source is disabled: ${sourceKey}`)
    }

    // Check for an existing running run
    const existingRun = await discoveryRunRepository.findRunningBySource(source.id)
    if (existingRun) {
      res.json({ runId: existingRun.id })
      return
    }

    // Create the new run
    const run = await discoveryRunRepository.create({
      id: generateUUID(),
      sourceId: source.id,
      trigger,
      status: 'running',
      startedAt: new Date(),
      jobsFound: 0,
      jobsInserted: 0,
      jobsUpdated: 0,
      duplicatesSkipped: 0,
      invalidSkipped: 0,
    })

    res.json({ runId: run.id })
  }

  // PATCH /api/internal/discovery-runs/:id - Update a run's status
  const updateRun = async (req: Request, res: Response): Promise<void> => {
    const id = req.params.id as string
    const { status, summary } = req.body

    const run = await discoveryRunRepository.findById(id)
    if (!run) {
      throw new ApiError(404, 'RUN_NOT_FOUND', `Discovery run not found: ${id}`)
    }

    // Validate status transition
    const validTransitions: Record<string, string[]> = {
      running: ['success', 'partial', 'failed'],
      success: [],
      partial: [],
      failed: [],
    }

    const allowed = validTransitions[run.status as string] || []
    if (!allowed.includes(status)) {
      throw new ApiError(400, 'INVALID_STATUS_TRANSITION', `Cannot transition from ${run.status} to ${status}`)
    }

    const updates: Partial<typeof run> = { status }
    if (status !== 'running') {
      updates.endedAt = new Date()
    }
    if (summary) {
      updates.errorSummary = summary.errorSummary || null
      updates.jobsFound = summary.jobsFound ?? run.jobsFound
      updates.jobsInserted = summary.jobsInserted ?? run.jobsInserted
      updates.jobsUpdated = summary.jobsUpdated ?? run.jobsUpdated
      updates.duplicatesSkipped = summary.duplicatesSkipped ?? run.duplicatesSkipped
      updates.invalidSkipped = summary.invalidSkipped ?? run.invalidSkipped
    }

    const updatedRun = await discoveryRunRepository.update(id, updates)
    res.json({ run: updatedRun })
  }

  // GET /api/internal/discovery-runs - List discovery runs
  const listRuns = async (req: Request, res: Response): Promise<void> => {
    const { page = 1, limit = 20 } = req.query
    const { runs, total } = await discoveryRunRepository.findMany(
      undefined,
      { page: Number(page), limit: Number(limit) }
    )

    res.json({
      runs,
      pagination: { total, page: Number(page), limit: Number(limit) },
    })
  }

  return {
    startRun,
    updateRun,
    listRuns,
  }
}
