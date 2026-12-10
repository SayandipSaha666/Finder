import { afterAll, describe, expect, it } from 'vitest'
import { PrismaClient } from '@prisma/client'
import request from 'supertest'
import { createApp } from '../src/app.js'

const databaseUrl = process.env.TEST_DATABASE_URL
const isolated = Boolean(databaseUrl && databaseUrl === process.env.DATABASE_URL &&
  new URL(databaseUrl).hostname === 'localhost' && (new URL(databaseUrl).port || '5432') === '5432' &&
  new URL(databaseUrl).pathname === '/finder_phase2_test')
const db = isolated ? new PrismaClient({ datasources: { db: { url: databaseUrl } } }) : null
const app = createApp({ database: { health: async () => ({ database: true }) }, token: 'test-service-token' })
const auth = { Authorization: 'Bearer test-service-token' }

const profile = {
  fullName: 'Test Candidate', headline: 'Backend developer', experienceSummary: 'Builds APIs',
  yearsExperience: 2, preferredLocations: ['Remote'], preferredEmploymentTypes: ['full-time'],
  workModes: ['remote'], includeKeywords: ['TypeScript'], excludeKeywords: ['senior'],
  roles: [{ roleName: 'Backend Engineer', priority: 1 }, { roleName: 'API Developer', priority: 2 }],
  skills: [{ skillName: 'TypeScript', skillType: 'primary', proficiency: 'advanced' }],
  organizations: [{ organizationName: 'Example Company', priority: 1 }],
}

afterAll(async () => {
  if (!db) return
  await db.candidateProfile.deleteMany({ where: { id: 'singleton' } })
  await db.$disconnect()
})

describe.skipIf(!isolated)('Phase 2 profile API', () => {
  it('rejects anonymous profile access', async () => {
    expect((await request(app).get('/api/profile')).status).toBe(401)
    expect((await request(app).put('/api/profile').send(profile)).status).toBe(401)
  })

  it('serves an empty profile before the first save', async () => {
    await db!.candidateProfile.deleteMany({ where: { id: 'singleton' } })
    const response = await request(app).get('/api/profile').set(auth)
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ profile: null })
  })

  it('stores the complete profile and returns it from an independent client', async () => {
    const saved = await request(app).put('/api/profile').set(auth).send(profile)
    expect(saved.status).toBe(200)
    const response = await request(app).get('/api/profile').set(auth)
    expect(response.status).toBe(200)
    expect(response.body.profile).toMatchObject(profile)
    const persisted = await db!.candidateProfile.findUnique({ where: { id: 'singleton' }, include: { roles: true, skills: true, organizations: true } })
    expect(persisted?.roles.map((role) => role.roleName)).toEqual(profile.roles.map((role) => role.roleName))
  })

  it('rejects invalid fields without changing the saved profile', async () => {
    expect((await request(app).put('/api/profile').set(auth).send(profile)).status).toBe(200)
    const invalid = await request(app).put('/api/profile').set(auth).send({ ...profile, yearsExperience: -1 })
    expect(invalid.status).toBe(400)
    const saved = await db!.candidateProfile.findUnique({ where: { id: 'singleton' } })
    expect(saved?.yearsExperience).toBe(2)
  })

  it('serves structured profile preferences from the same saved profile', async () => {
    expect((await request(app).put('/api/profile').set(auth).send(profile)).status).toBe(200)
    const response = await request(app).get('/api/profile/preferences').set(auth)
    expect(response.status).toBe(200)
    expect(response.body.preferences).toMatchObject({ roles: profile.roles, skills: profile.skills, organizations: profile.organizations })
  })

  it('updates preferences through the documented endpoint', async () => {
    expect((await request(app).put('/api/profile').set(auth).send(profile)).status).toBe(200)
    const next = { ...profile, preferredLocations: ['Bengaluru'], roles: [{ roleName: 'Platform Engineer', priority: 1 }] }
    const response = await request(app).put('/api/profile/preferences').set(auth).send({ preferredLocations: next.preferredLocations })
    expect(response.status).toBe(200)
    const saved = await db!.candidateProfile.findUnique({ where: { id: 'singleton' }, include: { roles: true, skills: true } })
    expect(saved?.preferredLocations).toEqual(['Bengaluru'])
    expect(saved?.roles).toHaveLength(2)
    expect(saved?.skills).toHaveLength(1)
  })

  it('replaces child records on update without duplicating them', async () => {
    expect((await request(app).put('/api/profile').set(auth).send(profile)).status).toBe(200)
    const edited = { ...profile, roles: [{ roleName: 'Updated Role', priority: 1 }], skills: [], organizations: [] }
    expect((await request(app).put('/api/profile').set(auth).send(edited)).status).toBe(200)
    const saved = await db!.candidateProfile.findUnique({ where: { id: 'singleton' }, include: { roles: true, skills: true, organizations: true } })
    expect(saved?.roles.map((role) => role.roleName)).toEqual(['Updated Role'])
    expect(saved?.skills).toHaveLength(0)
    expect(saved?.organizations).toHaveLength(0)
  })
})
