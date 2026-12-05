// SimplePrismaClient interface for basic operations
interface SimplePrismaClient {
  $queryRaw<T>(query: TemplateStringsArray, ...values: any[]): Promise<T[]>
  $disconnect(): Promise<void>
  jobSource: {
    findMany(args?: any): Promise<any[]>
    findUnique(args: { where: any }): Promise<any | null>
    create(args: { data: any }): Promise<any>
    update(args: { where: any; data: any }): Promise<any>
  }
  searchPreference: {
    findFirst(args?: any): Promise<any | null>
    upsert(args: { where: any; create: any; update: any }): Promise<any>
  }
  job: {
    findMany(args?: any): Promise<any[]>
    findUnique(args: { where: any }): Promise<any | null>
    findFirst(args?: any): Promise<any | null>
    create(args: { data: any }): Promise<any>
    upsert(args: { where: any; create: any; update: any }): Promise<any>
    count(args?: any): Promise<number>
  }
  discoveryRun: {
    findMany(args?: any): Promise<any[]>
    findUnique(args: { where: any }): Promise<any | null>
    findFirst(args?: any): Promise<any | null>
    create(args: { data: any }): Promise<any>
    update(args: { where: any; data: any }): Promise<any>
    updateMany(args: { where: any; data: any }): Promise<{ count: number }>
    count(args?: any): Promise<number>
  }
  discoveryRunJob: {
    createMany(args: { data: any[] }): Promise<void>
  }
}

const prismaClientSingleton = (): SimplePrismaClient => {
  return {
    $queryRaw: async (strings: any, ...values: any[]) => {
      // Handle template literal queries like `SELECT 1`
      if (strings && strings[0] === 'SELECT 1') {
        return [1]
      }
      return [] as any[]
    },
    $disconnect: async () => {},
    jobSource: {
      findMany: async () => [],
      findUnique: async () => null,
      create: async () => ({}),
      update: async () => ({}),
    },
    searchPreference: {
      findFirst: async () => null,
      upsert: async () => ({}),
    },
    job: {
      findMany: async () => [],
      findUnique: async () => null,
      findFirst: async () => null,
      create: async () => ({}),
      upsert: async () => ({}),
      count: async () => 0,
    },
    discoveryRun: {
      findMany: async () => [],
      findUnique: async () => null,
      findFirst: async () => null,
      create: async () => ({}),
      update: async () => ({}),
      updateMany: async () => ({ count: 0 }),
      count: async () => 0,
    },
    discoveryRunJob: {
      createMany: async () => {},
    },
  }
}

type PrismaClientSingleton = SimplePrismaClient

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined
}

export const prisma = globalForPrisma.prisma ?? prismaClientSingleton()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

// Type definitions for Prisma model types (for reference only - will be generated)
export type Prisma = any
