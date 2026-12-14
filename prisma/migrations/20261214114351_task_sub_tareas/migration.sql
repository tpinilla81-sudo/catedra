-- AlterTable
ALTER TABLE "StatAction" ALTER COLUMN "extras" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "subTareaId" TEXT;

-- CreateTable
CREATE TABLE "TaskSubTarea" (
    "id" TEXT NOT NULL,
    "clubId" TEXT,
    "family" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskSubTarea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TaskSubTarea_clubId_idx" ON "TaskSubTarea"("clubId");

-- CreateIndex
CREATE INDEX "TaskSubTarea_family_idx" ON "TaskSubTarea"("family");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_subTareaId_fkey" FOREIGN KEY ("subTareaId") REFERENCES "TaskSubTarea"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskSubTarea" ADD CONSTRAINT "TaskSubTarea_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE CASCADE ON UPDATE CASCADE;
