import { Request, Response } from 'express'
import { jobRepository } from '../repositories/database.repository.js'

export const createJobsController = () => {
  // GET /api/jobs - List jobs with pagination and filters
  const listJobs = async (req: Request, res: Response): Promise<void> => {
    const { page = 1, limit = 20, sourceId, workMode, employmentType } = req.query

    const jobs = await jobRepository.findMany(
      {
        sourceId: sourceId as string | undefined,
        workMode: workMode as string | undefined,
        employmentType: employmentType as string | undefined,
      },
      { page: Number(page), limit: Number(limit) }
    )

    res.json({
      jobs: jobs.jobs,
      pagination: {
        total: jobs.total,
        page: jobs.page,
        limit: jobs.limit,
      },
    })
  }

  // GET /api/jobs/:id - Get a specific job
  const getJob = async (req: Request, res: Response): Promise<void> => {
    const id = req.params.id as string
    const job = await jobRepository.findById(id)
    if (!job) {
      res.status(404).json({ error: 'Job not found' })
      return
    }
    res.json({ job })
  }

  return {
    listJobs,
    getJob,
  }
}
