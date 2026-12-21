/**
 * seed_workshops_labs.ts — idempotent seed for sample workshop + lab (P3-006).
 * Finds/creates topics in existing Python module week 1; skips if missing.
 * Run: `npx ts-node --transpile-only prisma/seed_workshops_labs.ts`
 */
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { workshopSeed, labSeed } from './workshopLabSeedData';

dotenv.config();
const prisma = new PrismaClient();

async function ensureTopic(courseId: string, week: number, topicDef: { title: string; text: string; note: string; code?: string | null; order: number; kind: string }) {
  const mod = await prisma.module.findUnique({ where: { courseId_week: { courseId, week } } });
  if (!mod) {
    console.log(`Skipping "${topicDef.title}": module ${courseId} W${week} not found`);
    return null;
  }
  const existing = await prisma.topic.findFirst({ where: { moduleId: mod.id, title: topicDef.title } });
  if (existing) {
    return prisma.topic.update({
      where: { id: existing.id },
      data: { text: topicDef.text, note: topicDef.note, code: topicDef.code ?? null, order: topicDef.order, kind: topicDef.kind },
    });
  }
  return prisma.topic.create({
    data: {
      moduleId: mod.id,
      title: topicDef.title,
      text: topicDef.text,
      note: topicDef.note,
      code: topicDef.code ?? null,
      order: topicDef.order,
      kind: topicDef.kind,
    },
  });
}

async function main() {
  const wTopic = await ensureTopic(workshopSeed.courseId, workshopSeed.moduleWeek, workshopSeed.topic);
  if (wTopic) {
    for (const step of workshopSeed.steps) {
      await prisma.workshopStep.upsert({
        where: { topicId_order: { topicId: wTopic.id, order: step.order } },
        update: { ...step },
        create: { topicId: wTopic.id, ...step },
      });
    }
    console.log(`Workshop seeded on topic ${wTopic.id} (${workshopSeed.steps.length} steps)`);
  }

  const lTopic = await ensureTopic(labSeed.courseId, labSeed.moduleWeek, labSeed.topic);
  if (lTopic) {
    await prisma.lab.upsert({
      where: { topicId: lTopic.id },
      update: { ...labSeed.lab },
      create: { topicId: lTopic.id, ...labSeed.lab },
    });
    console.log(`Lab seeded on topic ${lTopic.id}`);
  }
}

main()
  .catch((err) => { console.error(err); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
