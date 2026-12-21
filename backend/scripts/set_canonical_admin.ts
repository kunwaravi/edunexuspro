/**
 * set_canonical_admin.ts — OWNER-GATED single shared admin replacement.
 *
 * Creates/replaces the one canonical ADMIN account and removes admin access
 * from every other ADMIN account:
 *   - old ADMIN rows are preserved (never deleted) but demoted to USER and
 *     their password hash is replaced with an unguessable random bcrypt hash,
 *     so their old admin credentials no longer work anywhere;
 *   - any password-reset/verification tokens on those accounts are cleared.
 *
 * DEFAULT = DRY RUN (read-only; lists current admins + planned actions).
 * APPLY requires ALL gates:
 *   --apply --confirm=REPLACE_ADMIN_ACCOUNT
 *   NEW_ADMIN_PASSWORD=<new strong password> (min 12 chars)
 *   --email=<new admin email>
 *
 * Usage (from backend/):
 *   ts-node --transpile-only scripts/set_canonical_admin.ts --email=admin@example.com
 *   NEW_ADMIN_PASSWORD='...' ts-node --transpile-only scripts/set_canonical_admin.ts \
 *     --email=admin@example.com --name="EduNexus Admin" --apply --confirm=REPLACE_ADMIN_ACCOUNT
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

const CONFIRM_TOKEN = 'REPLACE_ADMIN_ACCOUNT';
const BCRYPT_ROUNDS = 10;

const argValue = (name: string, fallback = ''): string => {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length).trim() : fallback;
};

const hasFlag = (name: string): boolean => process.argv.includes(`--${name}`);

const normalizeEmail = (value: string): string => value.trim().toLowerCase();

const isValidEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

async function main() {
  const apply = hasFlag('apply');
  const confirm = argValue('confirm');
  const email = normalizeEmail(argValue('email', process.env.ADMIN_EMAIL || ''));
  const name = argValue('name', 'EduNexus Admin').trim() || 'EduNexus Admin';
  const password = process.env.NEW_ADMIN_PASSWORD || '';
  const promoteExisting = hasFlag('promote-existing');

  if (apply) {
    if (confirm !== CONFIRM_TOKEN) {
      throw new Error(`Refusing --apply: pass --confirm=${CONFIRM_TOKEN}`);
    }
    if (!isValidEmail(email)) {
      throw new Error('Refusing --apply: pass a valid --email=<address>');
    }
    if (password.length < 12) {
      throw new Error('Refusing --apply: NEW_ADMIN_PASSWORD must be at least 12 characters');
    }
  }

  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    orderBy: { id: 'asc' },
    select: { id: true, email: true, name: true, createdAt: true },
  });

  console.log(`Current ADMIN accounts: ${admins.length}`);
  for (const a of admins) {
    console.log(`  #${a.id} ${a.email} (${a.name}) created ${a.createdAt.toISOString()}`);
  }

  if (!apply) {
    if (email) {
      console.log(`Planned canonical admin: ${email}`);
    } else {
      console.log('Planned canonical admin: pass --email=<address>');
    }
    console.log('Planned old-admin action: preserve rows, demote to USER + lock password (only on --apply)');
    console.log('DRY RUN — no changes. Re-run with --apply --confirm=REPLACE_ADMIN_ACCOUNT and NEW_ADMIN_PASSWORD.');
    return;
  }

  if (admins.some((a) => normalizeEmail(a.email) === email)) {
    // Reusing an existing admin's email is fine; no non-admin collision to check.
  } else {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true, email: true },
    });
    if (existing && existing.role !== 'ADMIN' && !promoteExisting) {
      throw new Error(
        `Refusing --apply: ${email} already belongs to non-admin user #${existing.id}; use another email or pass --promote-existing intentionally.`
      );
    }
  }

  // Hash outside the transaction (bcrypt is CPU-bound; keep DB locks short).
  const newPasswordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  // Random, never-revealed lockout hash for demoted old admins.
  const lockoutHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), BCRYPT_ROUNDS);

  const result = await prisma.$transaction(async (tx) => {
    // Serialize against concurrent admin changes / resets.
    await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('set_canonical_admin_v1'))`);

    const txAdmins = await tx.user.findMany({
      where: { role: 'ADMIN' },
      orderBy: { id: 'asc' },
      select: { id: true, email: true },
    });

    const keeperExisting = txAdmins.find((a) => normalizeEmail(a.email) === email);
    const oldAdmins = txAdmins.filter((a) => normalizeEmail(a.email) !== email);

    for (const old of oldAdmins) {
      await tx.user.update({
        where: { id: old.id },
        data: {
          role: 'USER',
          password: lockoutHash,
          resetToken: null,
          resetTokenExpires: null,
          verificationToken: null,
        },
      });
    }

    if (keeperExisting) {
      await tx.user.update({
        where: { id: keeperExisting.id },
        data: {
          email,
          password: newPasswordHash,
          name,
          role: 'ADMIN',
          isVerified: true,
          resetToken: null,
          resetTokenExpires: null,
          verificationToken: null,
        },
      });
    } else {
      await tx.user.create({
        data: {
          email,
          password: newPasswordHash,
          name,
          role: 'ADMIN',
          isVerified: true,
        },
      });
    }

    const finalAdmins = await tx.user.findMany({
      where: { role: 'ADMIN' },
      select: { id: true, email: true, name: true },
    });
    if (finalAdmins.length !== 1 || normalizeEmail(finalAdmins[0].email) !== email) {
      throw new Error(`Post-check failed: expected exactly 1 ADMIN (${email}), found ${finalAdmins.length}`);
    }
    return { demoted: oldAdmins.map((a) => `#${a.id} ${a.email}`), finalAdmin: finalAdmins[0] };
  });

  console.log(`Demoted + locked old ADMIN accounts: ${result.demoted.length}`);
  for (const d of result.demoted) console.log(`  ${d}`);
  console.log(`Canonical ADMIN ready: #${result.finalAdmin.id} ${result.finalAdmin.email}`);
  console.log('Password hash updated; password value is not printed by this script.');
}

main()
  .catch((err) => {
    console.error(err?.message || err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
