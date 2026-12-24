-- Buzon confidencial RRHH (linea segura 2 vias Empleado <-> RRHH/ADMIN)

DO $$ BEGIN
    CREATE TYPE "HrInboxCategory" AS ENUM ('SUGERENCIA', 'CONSULTA', 'REPORTE', 'OTRO');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "HrInboxStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "HrInboxSenderType" AS ENUM ('EMPLOYEE', 'HR');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "HrInboxThread" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "category" "HrInboxCategory" NOT NULL DEFAULT 'SUGERENCIA',
    "subject" TEXT NOT NULL,
    "status" "HrInboxStatus" NOT NULL DEFAULT 'OPEN',
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "employeeUnreadCount" INTEGER NOT NULL DEFAULT 0,
    "hrUnreadCount" INTEGER NOT NULL DEFAULT 0,
    "closedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HrInboxThread_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "HrInboxMessage" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "senderType" "HrInboxSenderType" NOT NULL,
    "senderUserId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HrInboxMessage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "HrInboxThread_code_key" ON "HrInboxThread"("code");
CREATE INDEX IF NOT EXISTS "HrInboxThread_employeeId_lastMessageAt_idx" ON "HrInboxThread"("employeeId", "lastMessageAt");
CREATE INDEX IF NOT EXISTS "HrInboxThread_status_lastMessageAt_idx" ON "HrInboxThread"("status", "lastMessageAt");
CREATE INDEX IF NOT EXISTS "HrInboxThread_hrUnreadCount_idx" ON "HrInboxThread"("hrUnreadCount");
CREATE INDEX IF NOT EXISTS "HrInboxMessage_threadId_createdAt_idx" ON "HrInboxMessage"("threadId", "createdAt");

DO $$ BEGIN
    ALTER TABLE "HrInboxThread" ADD CONSTRAINT "HrInboxThread_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "HrInboxThread" ADD CONSTRAINT "HrInboxThread_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "HrInboxMessage" ADD CONSTRAINT "HrInboxMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "HrInboxThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "HrInboxMessage" ADD CONSTRAINT "HrInboxMessage_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
