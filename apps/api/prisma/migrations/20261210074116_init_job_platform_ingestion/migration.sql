-- CreateTable
CREATE TABLE "job_sources" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "transport" TEXT NOT NULL DEFAULT 'rest_api',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "endpoint" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "job_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_preferences" (
    "id" TEXT NOT NULL,
    "roles" TEXT[],
    "locations" TEXT[],
    "workModes" TEXT[],
    "employmentTypes" TEXT[],
    "experienceLevels" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "search_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jobs" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "external_id" TEXT,
    "source_job_url" TEXT NOT NULL,
    "application_url" TEXT,
    "company_name" TEXT NOT NULL,
    "job_title" TEXT NOT NULL,
    "description" TEXT,
    "location" TEXT,
    "employment_type" TEXT,
    "work_mode" TEXT,
    "experience_level" TEXT,
    "required_skills" TEXT,
    "preferred_skills" TEXT,
    "posted_at" TIMESTAMP(3),
    "source_updated_at" TIMESTAMP(3),
    "source_expires_at" TIMESTAMP(3),
    "closing_at" TIMESTAMP(3),
    "first_discovered_at" TIMESTAMP(3) NOT NULL,
    "last_seen_at" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "content_hash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discovery_runs" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT,
    "trigger" TEXT NOT NULL DEFAULT 'manual',
    "status" TEXT NOT NULL DEFAULT 'running',
    "started_at" TIMESTAMP(3) NOT NULL,
    "ended_at" TIMESTAMP(3),
    "jobs_found" INTEGER NOT NULL DEFAULT 0,
    "jobs_inserted" INTEGER NOT NULL DEFAULT 0,
    "jobs_updated" INTEGER NOT NULL DEFAULT 0,
    "duplicates_skipped" INTEGER NOT NULL DEFAULT 0,
    "invalid_skipped" INTEGER NOT NULL DEFAULT 0,
    "error_summary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discovery_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discovery_run_jobs" (
    "discovery_run_id" TEXT NOT NULL,
    "job_id" TEXT NOT NULL,

    CONSTRAINT "discovery_run_jobs_pkey" PRIMARY KEY ("discovery_run_id","job_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "job_sources_key_key" ON "job_sources"("key");

-- CreateIndex
CREATE UNIQUE INDEX "jobs_sourceId_external_id_key" ON "jobs"("sourceId", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "jobs_sourceId_source_job_url_key" ON "jobs"("sourceId", "source_job_url");

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "job_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovery_runs" ADD CONSTRAINT "discovery_runs_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "job_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovery_run_jobs" ADD CONSTRAINT "discovery_run_jobs_discovery_run_id_fkey" FOREIGN KEY ("discovery_run_id") REFERENCES "discovery_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovery_run_jobs" ADD CONSTRAINT "discovery_run_jobs_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
