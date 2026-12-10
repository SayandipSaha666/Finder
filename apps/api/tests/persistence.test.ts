import { afterAll, describe, expect, it } from 'vitest'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { prisma } from '../src/lib/prisma.js'

const testUrl = process.env.TEST_DATABASE_URL
const testDatabaseConfigured = Boolean(testUrl && process.env.DATABASE_URL === testUrl &&
  new URL(testUrl).hostname === 'localhost' && (new URL(testUrl).port || '5432') === '5432' &&
  new URL(testUrl).pathname === '/finder_phase2_test')
const reader = testDatabaseConfigured ? new PrismaClient({ datasources: { db: { url: testUrl } } }) : null
const preferenceId = `phase2-persistence-${randomUUID()}`

afterAll(async () => {
  if (!reader) return
  await reader.candidateProfile.deleteMany({ where: { id: preferenceId } })
  await reader.searchPreference.deleteMany({ where: { id: preferenceId } })
  await reader.$disconnect()
})

// Run explicitly with both DATABASE_URL and TEST_DATABASE_URL set to the isolated database.
// Never let this test write to the personal database during a normal npm test run.
describe.skipIf(!testDatabaseConfigured)('PostgreSQL persistence foundation', () => {
  it('stores a complete candidate profile with ordered roles, skills and organizations', async () => {
    const profile = await reader!.candidateProfile.create({
      data: {
        id: preferenceId,
        experienceSummary: 'Backend development',
        yearsExperience: 2,
        preferredLocations: ['Remote'],
        preferredEmploymentTypes: ['full-time'],
        roles: { create: [{ roleName: 'Engineer', priority: 1 }] },
        skills: { create: [{ skillName: 'TypeScript', skillType: 'primary' }] },
        organizations: { create: [{ organizationName: 'Example Co', priority: 1 }] },
      },
      include: { roles: true, skills: true, organizations: true },
    })
    expect(profile.roles[0].roleName).toBe('Engineer')
    expect(profile.skills[0].skillName).toBe('TypeScript')
    expect(profile.organizations[0].organizationName).toBe('Example Co')
  })

  it('saves a preference through the application client for an independent client to read', async () => {
    await prisma.searchPreference.upsert({
      where: { id: preferenceId },
      create: {
        id: preferenceId,
        roles: ['Backend Engineer'],
        locations: ['Remote'],
        workModes: [],
        employmentTypes: [],
        experienceLevels: [],
      },
      update: { roles: ['Backend Engineer'], locations: ['Remote'] },
    })

    const saved = await reader.searchPreference.findUnique({ where: { id: preferenceId } })
    expect(saved).toMatchObject({ roles: ['Backend Engineer'], locations: ['Remote'] })
  })
})
