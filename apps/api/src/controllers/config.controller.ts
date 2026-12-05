import { Request, Response } from 'express'
import { jobSourceRepository, searchPreferenceRepository } from '../repositories/database.repository.js'

export const createConfigController = () => {
  // GET /api/internal/sources - List all sources
  const listSources = async (req: Request, res: Response): Promise<void> => {
    const sources = await jobSourceRepository.findAll()
    res.json({ sources })
  }

  // GET /api/internal/sources/:key - Get a specific source
  const getSource = async (req: Request, res: Response): Promise<void> => {
    const key = req.params.key as string
    const source = await jobSourceRepository.findByKey(key)
    if (!source) {
      res.status(404).json({ error: 'Source not found' })
      return
    }
    res.json({ source })
  }

  // PUT /api/internal/sources/:key - Enable/disable a source
  const updateSource = async (req: Request, res: Response): Promise<void> => {
    const key = req.params.key as string
    const { enabled } = req.body

    const source = await jobSourceRepository.findByKey(key)
    if (!source) {
      res.status(404).json({ error: 'Source not found' })
      return
    }

    const updatedSource = await jobSourceRepository.update(source.id, { enabled })
    res.json({ source: updatedSource })
  }

  // GET /api/internal/profile - Get user preferences
  const getProfile = async (req: Request, res: Response): Promise<void> => {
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
  }

  // PUT /api/internal/profile - Update user preferences
  const updateProfile = async (req: Request, res: Response): Promise<void> => {
    const { roles, locations, workModes, employmentTypes, experienceLevels } = req.body

    const preference = await searchPreferenceRepository.upsert({
      roles: roles || [],
      locations: locations || [],
      workModes: workModes || [],
      employmentTypes: employmentTypes || [],
      experienceLevels: experienceLevels || [],
    })

    res.json({ preferences: preference })
  }

  return {
    listSources,
    getSource,
    updateSource,
    getProfile,
    updateProfile,
  }
}
