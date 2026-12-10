import { prisma } from '../lib/prisma.js'
import type { ProfileInput } from '../schema/profile.schema.js'

const profileId = 'singleton'
const withChildren = {
  roles: { orderBy: [{ priority: 'asc' as const }, { id: 'asc' as const }] },
  skills: { orderBy: { id: 'asc' as const } },
  organizations: { orderBy: [{ priority: 'asc' as const }, { id: 'asc' as const }] },
}

export const profileRepository = {
  find: () => prisma.candidateProfile.findUnique({ where: { id: profileId }, include: withChildren }),
  save: async (input: ProfileInput) => prisma.$transaction(async (tx) => {
    const { roles, skills, organizations, ...fields } = input
    return tx.candidateProfile.upsert({
      where: { id: profileId },
      create: {
        id: profileId, ...fields,
        roles: { create: roles }, skills: { create: skills }, organizations: { create: organizations },
      },
      update: {
        ...fields,
        roles: { deleteMany: {}, create: roles },
        skills: { deleteMany: {}, create: skills },
        organizations: { deleteMany: {}, create: organizations },
      },
      include: withChildren,
    })
  }),
}
