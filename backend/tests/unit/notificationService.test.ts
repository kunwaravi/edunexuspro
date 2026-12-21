import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotification } from '../../src/services/notificationService';

const makeDb = (userEmail: string | null = 'student@example.com') => {
  const rows: any[] = [];
  let seq = 1;
  const db: any = {
    user: {
      findUnique: async () => (userEmail ? { email: userEmail, name: 'Student', emailNotificationsEnabled: true } : null),
    },
    notification: {
      findFirst: async ({ where }: any) =>
        rows.find((r) => r.userId === where.userId && (where.dedupeKey === undefined || r.dedupeKey === where.dedupeKey)) || null,
      create: async ({ data }: any) => {
        const row = { id: seq++, ...data };
        rows.push(row);
        return row;
      },
      count: async ({ where }: any) => rows.filter((r) => r.userId === where.userId && (where.readAt === null ? !r.readAt : true)).length,
      findMany: async ({ where }: any) => rows.filter((r) => r.userId === where.userId),
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        rows.forEach((r) => { if (r.userId === where.userId && (where.readAt === null ? !r.readAt : true)) { Object.assign(r, data); count++; } });
        return { count };
      },
      update: async ({ where, data }: any) => {
        const row = rows.find((r) => r.id === where.id);
        Object.assign(row, data);
        return row;
      },
      deleteMany: async ({ where }: any) => {
        const before = rows.length;
        for (let i = rows.length - 1; i >= 0; i--) {
          if (rows[i].id === where.id && rows[i].userId === where.userId) rows.splice(i, 1);
        }
        return { count: before - rows.length };
      },
    },
  };
  return { db, rows };
};

test('creates an in-app notification and sends email when requested', async () => {
  const { db, rows } = makeDb();
  const sent: any[] = [];
  const mailer = async (opts: any) => { sent.push(opts); return { sent: true as const, messageId: 'm1' }; };
  const n = await createNotification(
    { userId: 1, type: 'PAYMENT_VERIFIED', title: 'Payment verified', message: 'Your payment is verified.', link: '/dashboard', sendEmail: true },
    { db, mailer: mailer as any }
  );
  assert.equal(rows.length, 1);
  assert.equal(n.emailStatus, 'SENT');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'student@example.com');
});

test('email failure is recorded and notification is still created', async () => {
  const { db, rows } = makeDb();
  const failingMailer = async () => { throw new Error('smtp down'); };
  const n = await createNotification(
    { userId: 1, type: 'TEST', title: 'Hi', message: 'Body', sendEmail: true },
    { db, mailer: failingMailer as any }
  );
  assert.equal(rows.length, 1);
  assert.equal(n.emailStatus, 'FAILED');
});

test('dedupeKey prevents duplicate notifications and emails', async () => {
  const { db, rows } = makeDb();
  let sends = 0;
  const mailer = async () => { sends++; return { sent: false as const, reason: 'NOT_CONFIGURED' as const }; };
  const first = await createNotification(
    { userId: 2, type: 'CERT', title: 'Verified', message: 'Done', dedupeKey: 'cert:1', sendEmail: true },
    { db, mailer: mailer as any }
  );
  const second = await createNotification(
    { userId: 2, type: 'CERT', title: 'Verified', message: 'Done', dedupeKey: 'cert:1', sendEmail: true },
    { db, mailer: mailer as any }
  );
  assert.equal(rows.length, 1);
  assert.equal(first.id, second.id);
  assert.equal(sends, 1);
  assert.equal(first.emailStatus, 'NOT_CONFIGURED');
});

test('email preference disabled suppresses email but keeps in-app notification', async () => {
  const { db, rows } = makeDb();
  db.user.findUnique = async () => ({ email: 'student@example.com', name: 'Student', emailNotificationsEnabled: false });
  let sends = 0;
  const mailer = async () => { sends++; return { sent: true as const, messageId: 'x' }; };
  const n = await createNotification(
    { userId: 1, type: 'TEST', title: 'Hi', message: 'Body', sendEmail: true },
    { db, mailer: mailer as any }
  );
  assert.equal(rows.length, 1);
  assert.equal(n.emailStatus, 'NOT_SENT');
  assert.equal(sends, 0);
});
