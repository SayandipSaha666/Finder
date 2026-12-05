import { Router } from 'express'
import { jobSourceRepository, searchPreferenceRepository } from '../repositories/database.repository.js'

export const createConfigRoutes = (router: Router) => {
  // GET /api/internal/sources - List all sources
  router.get('/internal/sources', async (req, res) => {
    const sources = await jobSourceRepository.findAll()
    res.json({ sources })
  })

  // GET /api/internal/sources/:key - Get a specific source
  router.get('/internal/sources/:key', async (req, res) => {
    const { key } = req.params
    const source = await jobSourceRepository.findByKey(key)
    if (!source) {
      res.status(404).json({ error: 'Source not found' })
      return
    }
    res.json({ source })
  })

  // PUT /api/internal/sources/:key - Enable/disable a source
  router.put('/internal/sources/:key', async (req, res) => {
    const { key } = req.params
    const { enabled } = req.body

    const source = await jobSourceRepository.findByKey(key)
    if (!source) {
      res.status(404).json({ error: 'Source not found' })
      return
    }

    const updatedSource = await jobSourceRepository.update(source.id, { enabled })
    res.json({ source: updatedSource })
  })

  // GET /api/internal/profile - Get user preferences
  router.get('/internal/profile', async (req, res) => {
    const preference = await searchPreferenceRepository.findFirst()
    res.json({
      preferences: preference || {
        id: 'singleton',
        roles: [],
        locations: [],
        workModes: [],
        employmentTypes: [],
        experienceLevels: [],
      },
    })
  })

  // PUT /api/internal/profile - Update user preferences
  router.put('/internal/profile', async (req, res) => {
    const { roles, locations, workModes, employmentTypes, experienceLevels } = req.body

    const preference = await searchPreferenceRepository.upsert({
      roles: roles || [],
      locations: locations || [],
      workModes: workModes || [],
      employmentTypes: employmentTypes || [],
      experienceLevels: experienceLevels || [],
    })

    res.json({ preferences: preference })
  })
}
