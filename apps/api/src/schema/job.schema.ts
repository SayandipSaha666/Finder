import { z } from 'zod'

// Normalize URL - remove tracking parameters but preserve job identity
export function normalizeJobUrl(url: string): string {
  try {
    const parsed = new URL(url)
    // Remove common tracking parameters
    parsed.searchParams.delete('utm_source')
    parsed.searchParams.delete('utm_medium')
    parsed.searchParams.delete('utm_campaign')
    parsed.searchParams.delete('utm_term')
    parsed.searchParams.delete('utm_content')
    parsed.searchParams.delete('ref')

    // Return cleaned URL
    return parsed.toString()
  } catch {
    // Return original if parsing fails
    return url
  }
}

// Job schema with validation rules from tests
export const jobSchema = z.object({
  sourceKey: z.string().min(1),
  externalId: z.string().nullish(),
  sourceJobUrl: z.string().url().refine((url) => {
    try {
      const parsed = new URL(url)
      return !parsed.username && !parsed.password
    } catch {
      return false
    }
  }),
  applicationUrl: z.string().url().nullish(),
  companyName: z.string().min(1),
  jobTitle: z.string().min(1),
  description: z.string().nullish(),
  location: z.string().nullish(),
  employmentType: z.string().nullish(),
  workMode: z.string().nullish(),
  experienceLevel: z.string().nullish(),
  requiredSkills: z.string().nullish(),
  preferredSkills: z.string().nullish(),
  postedAt: z.string().datetime().nullish().transform((value) => value ?? null),
  sourceUpdatedAt: z.string().datetime().nullish(),
  sourceExpiresAt: z.string().datetime().nullish(),
  closingAt: z.string().datetime().nullish().transform((value) => value ?? null),
})

// Extract the inferred type
export type JobInput = z.infer<typeof jobSchema>
