import type { Request, Response } from 'express'
import { profileSchema } from '../schema/profile.schema.js'
import { profileService } from '../services/profile.service.js'
import { ValidationError } from '../errors/api-error.js'

const preferences = (profile: Awaited<ReturnType<typeof profileService.get>>) => profile && ({
  roles: profile.roles.map(({ roleName, priority }) => ({ roleName, priority })),
  skills: profile.skills.map(({ skillName, skillType, proficiency }) => ({ skillName, skillType, proficiency })),
  organizations: profile.organizations.map(({ organizationName, priority }) => ({ organizationName, priority })),
  preferredLocations: profile.preferredLocations,
  preferredEmploymentTypes: profile.preferredEmploymentTypes,
  workModes: profile.workModes,
  includeKeywords: profile.includeKeywords,
  excludeKeywords: profile.excludeKeywords,
})

export const profileController = {
  get: async (_req: Request, res: Response): Promise<void> => {
    res.json({ profile: await profileService.get() })
  },
  save: async (req: Request, res: Response): Promise<void> => {
    const parsed = profileSchema.safeParse(req.body)
    if (!parsed.success) throw new ValidationError('Invalid profile input')
    res.json({ profile: await profileService.save(parsed.data) })
  },
  getPreferences: async (_req: Request, res: Response): Promise<void> => {
    res.json({ preferences: preferences(await profileService.get()) })
  },
  savePreferences: async (req: Request, res: Response): Promise<void> => {
    const current = await profileService.get()
    const parsed = profileSchema.safeParse({
      fullName: current?.fullName ?? null,
      headline: current?.headline ?? null,
      experienceSummary: current?.experienceSummary ?? '',
      yearsExperience: current?.yearsExperience ?? null,
      preferredLocations: current?.preferredLocations ?? [],
      preferredEmploymentTypes: current?.preferredEmploymentTypes ?? [],
      workModes: current?.workModes ?? [],
      includeKeywords: current?.includeKeywords ?? [],
      excludeKeywords: current?.excludeKeywords ?? [],
      roles: current?.roles.map(({ roleName, priority }) => ({ roleName, priority })) ?? [],
      skills: current?.skills.map(({ skillName, skillType, proficiency }) => ({ skillName, skillType, proficiency })) ?? [],
      organizations: current?.organizations.map(({ organizationName, priority }) => ({ organizationName, priority })) ?? [],
      ...req.body,
    })
    if (!parsed.success) throw new ValidationError('Invalid preferences input')
    res.json({ preferences: preferences(await profileService.save(parsed.data)) })
  },
}
