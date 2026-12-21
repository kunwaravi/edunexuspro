/**
 * P7-003 — Legacy student reset / archive migration (OWNER-GATED).
 *
 * Preserves every User account (id, email, password hash, name, role, createdAt)
 * and resets learning/business entitlements, archiving prior state into the
 * restricted `archive` schema before deleting live legacy rows.
 *
 * DEFAULT = DRY RUN (writes nothing, prints counts/sums/digests only).
 * APPLY requires ALL explicit technical gates:
 *   --apply --confirm=RESET_LEGACY_ENTITLEMENTS \
 *   --backup-ref=<verified backup id/path> --approved-by="<owner name/ref>"
 *
 * Never run --apply on production without the written owner approval, verified
 * backup + restore test, and a reviewed dry run (docs/database/DATA-MIGRATION-PLAN.md).
 *
 * Usage:
 *   ts-node --transpile-only scripts/reset_legacy_entitlements.ts             # dry run
 *   ts-node --transpile-only scripts/reset_legacy_entitlements.ts --dry-run
 */
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

const RUN_KEY = 'reset_legacy_entitlements_v1';
const CONFIRM_TOKEN = 'RESET_LEGACY_ENTITLEMENTS';

// User activity / entitlement tables, ordered children-before-parents so FK
// constraints are satisfied when live rows are removed after archiving.
const RESET_TABLES = [
  'AssignmentSubmissionAttempt',
  'ProjectSubmissionAttempt',
  'ForumReport',
  'CertificateRecord',
  'Internship',
  'InternshipApplication',
  'ForumComment',
  'Discussion',
  'ProjectSubmission',
  'AssignmentSubmission',
  'TopicProgress',
  'ModuleProgress',
  'CourseProgress',
  'ChallengeProgress',
  'PracticeAttempt',
  'FinalExamAttempt',
  'QuizResult',
  'WorkshopStepProgress',
  'PointLedger',
  'Notification',
  'UploadedFile',
  'CouponRedemption',
  'Payment',
  'Coupon',
  'Enrollment',
] as const;

// Content/config/ops tables that must remain byte-count identical.
const PRESERVED_TABLES = [
  'User', 'Course', 'Module', 'Topic', 'QuizQuestion', 'Category', 'Challenge',
  'PracticeQuestion', 'FinalExamQuestion', 'Project', 'ContactMessage', 'Setting',
  'InternshipProgram', 'LearningPath', 'LearningPathCourse', 'WorkshopStep',
  'Lab', 'AssignmentBrief', 'ProjectBrief', 'AdminAuditLog',
] as const;

type Counts = Record<string, number>;

const args = process.argv.slice(2);
const argValue = (name: string): string | null => {
  const prefix = `--${name}=`;
  const found = args.find((a) => a.startsWith(prefix));
  if (found) return found.slice(prefix.length);
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] && !args[idx + 1].startsWith('--') ? args[idx + 1] : null;
};

const apply = args.includes('--apply');
const dryRun = !apply;
const confirm = argValue('confirm');
const backupRef = argValue('backup-ref');
const approvedBy = argValue('approved-by');

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

async function tableExists(db: PrismaClient | any, name: string, schema = 'public'): Promise<boolean> {
  const rows = await db.$queryRawUnsafe<Array<{ exists: boolean }>>(
    `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = $2) AS exists`,
    schema,
    name,
  );
  return Boolean(rows[0]?.exists);
}

async function countTable(db: any, table: string): Promise<number> {
  const rows = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
    `SELECT count(*)::bigint AS count FROM ${quoteIdent(table)}`,
  );
  return Number(rows[0]?.count ?? 0);
}

async function collectCounts(db: any, tables: readonly string[], missing?: string[]): Promise<Counts> {
  const out: Counts = {};
  for (const t of tables) {
    if (!(await tableExists(db, t))) {
      out[t] = 0;
      if (missing) missing.push(t);
      continue;
    }
    out[t] = await countTable(db, t);
  }
  return out;
}

async function financialSummary(db: any): Promise<{ paymentCount: number; paymentTotal: number; statusBreakdown: Array<{ status: string; count: number; total: number }> }> {
  if (!(await tableExists(db, 'Payment'))) {
    return { paymentCount: 0, paymentTotal: 0, statusBreakdown: [] };
  }
  const rows = await db.$queryRawUnsafe<Array<{ status: string; count: bigint; total: bigint | null }>>(
    `SELECT status, count(*)::bigint AS count, coalesce(sum(amount), 0)::bigint AS total
     FROM "Payment" GROUP BY status ORDER BY status`,
  );
  const breakdown = rows.map((r) => ({ status: r.status, count: Number(r.count), total: Number(r.total ?? 0) }));
  return {
    paymentCount: breakdown.reduce((s, r) => s + r.count, 0),
    paymentTotal: breakdown.reduce((s, r) => s + r.total, 0),
    statusBreakdown: breakdown,
  };
}

async function identitySnapshot(db: any): Promise<{ users: number; admins: number; bcryptHashes: number; identityDigest: string }> {
  const rows = await db.$queryRawUnsafe<Array<{ users: bigint; admins: bigint; bcrypt_hashes: bigint; digest: string | null }>>(
    `SELECT count(*)::bigint AS users,
            count(*) FILTER (WHERE role = 'ADMIN')::bigint AS admins,
            count(*) FILTER (WHERE password LIKE '$2%')::bigint AS bcrypt_hashes,
            md5(string_agg(id::text || '|' || email || '|' || password, ',' ORDER BY id)) AS digest
     FROM "User"`,
  );
  const r = rows[0];
  return {
    users: Number(r?.users ?? 0),
    admins: Number(r?.admins ?? 0),
    bcryptHashes: Number(r?.bcrypt_hashes ?? 0),
    identityDigest: r?.digest ?? '',
  };
}

async function migrationAlreadyApplied(db: any): Promise<{ applied: boolean; row?: any }> {
  if (!(await tableExists(db, 'data_migration_runs', 'archive'))) return { applied: false };
  const rows = await db.$queryRawUnsafe<Array<any>>(
    `SELECT run_key, status, backup_ref, approved_by, counts, financial, identity_digest, finished_at
     FROM archive.data_migration_runs WHERE run_key = $1 LIMIT 1`,
    RUN_KEY,
  );
  const row = rows[0];
  return { applied: Boolean(row && row.status === 'APPLIED'), row };
}

async function ensureArchiveSchema(tx: any): Promise<void> {
  await tx.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS archive`);
  await tx.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS archive.legacy_rows (
      archive_run_id TEXT NOT NULL,
      table_name TEXT NOT NULL,
      source_pk TEXT NOT NULL,
      row_snapshot JSONB NOT NULL,
      archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (archive_run_id, table_name, source_pk)
    )`);
  await tx.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS archive.user_reset_snapshots (
      archive_run_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      before_values JSONB NOT NULL,
      archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (archive_run_id, user_id)
    )`);
  await tx.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS archive.data_migration_runs (
      run_key TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      dry_run BOOLEAN NOT NULL DEFAULT false,
      backup_ref TEXT,
      approved_by TEXT,
      counts JSONB NOT NULL,
      financial JSONB,
      identity_digest TEXT,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      finished_at TIMESTAMPTZ
    )`);
}

async function main() {
  if (apply) {
    const missing: string[] = [];
    if (confirm !== CONFIRM_TOKEN) missing.push(`--confirm=${CONFIRM_TOKEN}`);
    if (!backupRef || !backupRef.trim()) missing.push('--backup-ref=<verified backup reference>');
    if (!approvedBy || !approvedBy.trim()) missing.push('--approved-by="<owner name / approval reference>"');
    if (missing.length > 0) {
      console.error('✗ REFUSING TO APPLY — missing required gates:');
      for (const m of missing) console.error(`   - ${m}`);
      console.error('\nDry run is the default: run without --apply (or with --dry-run).');
      process.exit(1);
    }
  }

  console.log(`=== Legacy student reset ${dryRun ? '(DRY RUN — no writes)' : '(APPLY — owner-approved)'} ===`);
  console.log(`Run key: ${RUN_KEY}`);

  const existing = await migrationAlreadyApplied(prisma);
  if (existing.applied) {
    console.log('✓ Already APPLIED for this run key — nothing to do (idempotent no-op).');
    console.log(JSON.stringify({ counts: existing.row.counts, financial: existing.row.financial, identityDigest: existing.row.identity_digest, finishedAt: existing.row.finished_at }));
    return;
  }

  const missingReset: string[] = [];
  const missingPreserved: string[] = [];
  const resetCounts = await collectCounts(prisma, RESET_TABLES, missingReset);
  const preservedBefore = await collectCounts(prisma, PRESERVED_TABLES, missingPreserved);
  const financial = await financialSummary(prisma);
  const identity = await identitySnapshot(prisma);
  const legacyRegistryReady = await tableExists(prisma, 'LegacyCertificateRecord');

  if (apply && (missingReset.length > 0 || missingPreserved.length > 0 || !legacyRegistryReady)) {
    console.error('✗ REFUSING TO APPLY — database schema is missing expected tables (pending migrations not applied):');
    for (const t of [...missingReset, ...missingPreserved]) console.error(`   - ${t}`);
    if (!legacyRegistryReady) console.error('   - LegacyCertificateRecord (SD-015 legacy verification registry)');
    console.error('Apply pending migrations first, then re-run the dry run before --apply.');
    process.exit(1);
  }

  console.log('\nPlanned archive + delete counts (live rows):');
  for (const t of RESET_TABLES) console.log(`  ${t.padEnd(28)} ${resetCounts[t]}`);
  if (missingReset.length > 0 || missingPreserved.length > 0) {
    console.log(`\nTables not present yet (pending migrations; counted as 0): ${[...missingReset, ...missingPreserved].join(', ')}`);
  }
  console.log(`\nSD-015 legacy verification registry: ${legacyRegistryReady ? 'ready' : 'ABSENT (pending migration 20261222120000_legacy_certificate_registry)'}`);
  console.log(`\nPayments before: count=${financial.paymentCount} totalAmount=${financial.paymentTotal} byStatus=${JSON.stringify(financial.statusBreakdown)}`);
  console.log(`Identity before: users=${identity.users} admins=${identity.admins} bcryptHashes=${identity.bcryptHashes} digest=${identity.identityDigest}`);
  console.log('User fields to reset: points, badges, grade, progress, courseType, streak, lastActiveAt, certificate dates, referral/referralBy/referredBy, reset/verification tokens, isVerified, avatar/bio/father/college/branch profiles, emailNotificationsEnabled. Preserved: id, email, password, name, role, createdAt.');

  if (dryRun) {
    console.log('\n✓ DRY RUN complete — no database writes performed.');
    return;
  }

  await prisma.$transaction(async (tx: any) => {
    await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext($1))`, RUN_KEY);
    await ensureArchiveSchema(tx);

    const appliedInside = await tx.$queryRawUnsafe<Array<{ status: string }>>(
      `SELECT status FROM archive.data_migration_runs WHERE run_key = $1 LIMIT 1`, RUN_KEY,
    );
    if (appliedInside[0]?.status === 'APPLIED') {
      console.log('✓ Already APPLIED inside transaction — no-op.');
      return;
    }

    // 1. Snapshot reset-field values per user (never includes password/email).
    await tx.$executeRawUnsafe(
      `INSERT INTO archive.user_reset_snapshots (archive_run_id, user_id, before_values)
       SELECT $1, "id", jsonb_build_object(
         'points', "points", 'badges', "badges", 'grade', "grade", 'progress', "progress",
         'courseType', "courseType", 'streak', "streak", 'lastActiveAt', "lastActiveAt",
         'certificateStartDate', "certificateStartDate", 'certificateEndDate', "certificateEndDate",
         'referralCode', "referralCode", 'referredBy', "referredBy",
         'resetToken', "resetToken", 'resetTokenExpires', "resetTokenExpires",
         'verificationToken', "verificationToken", 'isVerified', "isVerified",
         'avatarUrl', "avatarUrl", 'avatarUploadId', "avatarUploadId", 'bio', "bio",
         'fatherName', "fatherName", 'collegeName', "collegeName", 'branchName', "branchName",
         'emailNotificationsEnabled', "emailNotificationsEnabled"
       )
       FROM "User"
       ON CONFLICT (archive_run_id, user_id) DO NOTHING`,
      RUN_KEY,
    );

    // 1b. SD-015: preserve public verification data for legacy certificates
    // BEFORE deleting CertificateRecord/Internship rows and clearing User
    // profile fields. The snapshot lives in public.LegacyCertificateRecord and
    // grants no new-platform entitlement.
    const legacyCountBefore = legacyRegistryReady ? await countTable(tx, 'LegacyCertificateRecord') : 0;
    const certLiveCount = await countTable(tx, 'CertificateRecord');
    if (certLiveCount > 0) {
      if (!legacyRegistryReady) {
        throw new Error('LegacyCertificateRecord table is missing — apply pending migrations before reset.');
      }
      const { CertificateService } = await import('../src/services/certificateService');
      const snapshotRows = await CertificateService.snapshotLegacyCertificates(tx);
      const legacyCountAfter = await countTable(tx, 'LegacyCertificateRecord');
      if (snapshotRows !== certLiveCount || legacyCountAfter - legacyCountBefore !== certLiveCount) {
        throw new Error(
          `Legacy certificate snapshot mismatch: live=${certLiveCount} snapshotted=${snapshotRows} newRows=${legacyCountAfter - legacyCountBefore}`,
        );
      }
      console.log(`SD-015 legacy certificates snapshotted before archive: ${snapshotRows}`);
    }

    // 2. Archive every reset table row as a full JSONB snapshot, verify count, then delete only archived keys.
    for (const table of RESET_TABLES) {
      const liveCount = await countTable(tx, table);
      if (liveCount === 0) continue;
      await tx.$executeRawUnsafe(
        `INSERT INTO archive.legacy_rows (archive_run_id, table_name, source_pk, row_snapshot)
         SELECT $1, $2, t."id"::text, to_jsonb(t) FROM ${quoteIdent(table)} t
         ON CONFLICT (archive_run_id, table_name, source_pk) DO NOTHING`,
        RUN_KEY,
        table,
      );
      const archivedRows = await tx.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT count(*)::bigint AS count FROM archive.legacy_rows WHERE archive_run_id = $1 AND table_name = $2`,
        RUN_KEY,
        table,
      );
      const archivedCount = Number(archivedRows[0]?.count ?? 0);
      if (archivedCount !== liveCount) {
        throw new Error(`Archive count mismatch for ${table}: live=${liveCount} archived=${archivedCount}`);
      }
      const deleted = await tx.$executeRawUnsafe(
        `DELETE FROM ${quoteIdent(table)} t
         WHERE EXISTS (
           SELECT 1 FROM archive.legacy_rows a
           WHERE a.archive_run_id = $1 AND a.table_name = $2 AND a.source_pk = t."id"::text
         )`,
        RUN_KEY,
        table,
      );
      if (Number(deleted) !== liveCount) {
        throw new Error(`Delete count mismatch for ${table}: expected=${liveCount} deleted=${Number(deleted)}`);
      }
      const remaining = await countTable(tx, table);
      if (remaining !== 0) throw new Error(`Rows still remain in ${table}: ${remaining}`);
    }

    // 3. Reset User fields (identity columns untouched).
    await tx.$executeRawUnsafe(
      `UPDATE "User" SET
         "points" = 0,
         "badges" = ARRAY[]::TEXT[],
         "grade" = 'N/A',
         "progress" = 0,
         "courseType" = 'Electronics',
         "streak" = 0,
         "lastActiveAt" = NULL,
         "certificateStartDate" = NULL,
         "certificateEndDate" = NULL,
         "referralCode" = NULL,
         "referredBy" = NULL,
         "resetToken" = NULL,
         "resetTokenExpires" = NULL,
         "verificationToken" = NULL,
         "isVerified" = false,
         "avatarUrl" = NULL,
         "avatarUploadId" = NULL,
         "bio" = NULL,
         "fatherName" = NULL,
         "collegeName" = NULL,
         "branchName" = NULL,
         "emailNotificationsEnabled" = true`,
    );

    // 4. Post-checks: identity + preserved content unchanged; reset tables empty; archive payment sum matches.
    const resetAfter = await collectCounts(tx, RESET_TABLES);
    for (const t of RESET_TABLES) {
      if (resetAfter[t] !== 0) throw new Error(`Post-check failed: ${t} still has ${resetAfter[t]} rows`);
    }
    const preservedAfter = await collectCounts(tx, PRESERVED_TABLES);
    for (const t of PRESERVED_TABLES) {
      if (preservedAfter[t] !== preservedBefore[t]) {
        throw new Error(`Preserved table changed: ${t} before=${preservedBefore[t]} after=${preservedAfter[t]}`);
      }
    }
    const identityAfter = await identitySnapshot(tx);
    if (
      identityAfter.users !== identity.users ||
      identityAfter.admins !== identity.admins ||
      identityAfter.bcryptHashes !== identity.bcryptHashes ||
      identityAfter.identityDigest !== identity.identityDigest
    ) {
      throw new Error('Identity invariant failed: user ids/emails/password hashes changed during reset');
    }
    const archivedPayment = await tx.$queryRawUnsafe<Array<{ count: bigint; total: bigint | null }>>(
      `SELECT count(*)::bigint AS count, coalesce(sum((row_snapshot->>'amount')::int), 0)::bigint AS total
       FROM archive.legacy_rows WHERE archive_run_id = $1 AND table_name = 'Payment'`,
      RUN_KEY,
    );
    const aCount = Number(archivedPayment[0]?.count ?? 0);
    const aTotal = Number(archivedPayment[0]?.total ?? 0);
    if (aCount !== financial.paymentCount || aTotal !== financial.paymentTotal) {
      throw new Error(`Archived payment reconciliation failed: live count/sum ${financial.paymentCount}/${financial.paymentTotal} vs archive ${aCount}/${aTotal}`);
    }

    // 5. Ledger row.
    await tx.$executeRawUnsafe(
      `INSERT INTO archive.data_migration_runs
         (run_key, status, dry_run, backup_ref, approved_by, counts, financial, identity_digest, finished_at)
       VALUES ($1, 'APPLIED', false, $2, $3, $4::jsonb, $5::jsonb, $6, NOW())
       ON CONFLICT (run_key) DO UPDATE SET
         status = 'APPLIED', dry_run = false, backup_ref = EXCLUDED.backup_ref,
         approved_by = EXCLUDED.approved_by, counts = EXCLUDED.counts,
         financial = EXCLUDED.financial, identity_digest = EXCLUDED.identity_digest,
         finished_at = NOW()`,
      RUN_KEY,
      backupRef,
      approvedBy,
      JSON.stringify(resetCounts),
      JSON.stringify(financial),
      identity.identityDigest,
    );
  }, { timeout: 180000, maxWait: 15000 });

  const after = await identitySnapshot(prisma);
  console.log('\n✓ APPLY complete. Legacy rows archived to `archive` schema and removed from live tables.');
  console.log(`Identity after: users=${after.users} admins=${after.admins} bcryptHashes=${after.bcryptHashes} digest=${after.identityDigest}`);
  console.log(`Archived payments: count=${financial.paymentCount} totalAmount=${financial.paymentTotal}`);
}

main()
  .catch((err) => {
    console.error('✗ Reset failed (transaction rolled back where applicable):', err?.message || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
