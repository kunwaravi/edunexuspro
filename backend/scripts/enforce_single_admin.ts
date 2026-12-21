/**
 * enforce_single_admin.ts — P5-004 single shared admin check.
 * Default: DRY RUN (read-only). Requires --apply to demote extra ADMIN rows
 * (keeps ADMIN_EMAIL if set, otherwise the earliest ADMIN id) — owner approval
 * required before running with --apply. Never deletes accounts.
 */
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();
const prisma = new PrismaClient();
const apply = process.argv.includes('--apply');

async function main() {
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    orderBy: { id: 'asc' },
    select: { id: true, email: true, name: true, createdAt: true },
  });
  console.log(`ADMIN accounts: ${admins.length}`);
  admins.forEach((a) => console.log(`  #${a.id} ${a.email} (${a.name}) created ${a.createdAt.toISOString()}`));
  if (admins.length <= 1) {
    console.log('Single-admin invariant OK.');
    return;
  }
  const keeperEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const keeper = admins.find((a) => a.email.toLowerCase() === keeperEmail) || admins[0];
  const extras = admins.filter((a) => a.id !== keeper.id);
  console.log(`Keeper: #${keeper.id} ${keeper.email}`);
  console.log(`Extras to demote to USER: ${extras.map((e) => `#${e.id} ${e.email}`).join(', ')}`);
  if (!apply) {
    console.log('DRY RUN — no changes. Re-run with --apply after owner approval.');
    return;
  }
  for (const extra of extras) {
    await prisma.user.update({ where: { id: extra.id }, data: { role: 'USER' } });
    console.log(`Demoted #${extra.id} ${extra.email} to USER`);
  }
}

main().catch((err) => { console.error(err); process.exit(1); }).finally(() => prisma.$disconnect());
