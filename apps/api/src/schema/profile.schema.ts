import { z } from 'zod'

const named = z.string().trim().min(1).max(200)
const words = z.array(named).max(100)
const priority = z.number().int().min(1).max(100)

export const profileSchema = z.strictObject({
  fullName: named.nullish(),
  headline: named.nullish(),
  experienceSummary: z.string().trim().max(10000),
  yearsExperience: z.number().min(0).max(80).nullable(),
  preferredLocations: words,
  preferredEmploymentTypes: words,
  workModes: words,
  includeKeywords: words,
  excludeKeywords: words,
  roles: z.array(z.strictObject({ roleName: named, priority })).max(100),
  skills: z.array(z.strictObject({ skillName: named, skillType: z.enum(['primary', 'secondary', 'learning']), proficiency: named.nullish() })).max(100),
  organizations: z.array(z.strictObject({ organizationName: named, priority })).max(100),
})

export type ProfileInput = z.infer<typeof profileSchema>
