import { Router } from 'express'
import { jobRepository } from '../repositories/database.repository.js'

export const createJobsRoutes = (router: Router) => {
  // GET /api/jobs - List jobs with pagination and filters
  router.get('/jobs', async (req, res) => {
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
  })
}
