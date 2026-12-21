import test from 'node:test';
import assert from 'node:assert/strict';
import { submitContactMessage, SUPPORT_EMAIL } from '../../src/services/contactService';

const makeDb = (recent: any = null, contactSetting: string | null = null) => {
  const created: any[] = [];
  const db: any = {
    contactMessage: {
      findFirst: async () => recent,
      create: async ({ data }: any) => {
        const row = { id: created.length + 1, ...data, createdAt: new Date() };
        created.push(row);
        return row;
      },
    },
    setting: {
      findUnique: async () => (contactSetting ? { key: 'CONTACT_EMAIL', value: contactSetting } : null),
    },
  };
  return { db, created };
};

test('delivers contact message to the official support inbox and escapes HTML', async () => {
  const { db, created } = makeDb();
  const sent: any[] = [];
  const mailer = async (opts: any) => {
    sent.push(opts);
    return { sent: true as const, messageId: 'm1' };
  };
  const res = await submitContactMessage(
    { name: 'Asha <script>', email: 'Asha@Example.com', subject: 'Course query', message: 'Hello <b>there</b>' },
    { db, mailer: mailer as any }
  );
  assert.equal(res.status, 'sent');
  assert.equal(created.length, 1);
  assert.equal(created[0].email, 'asha@example.com');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, SUPPORT_EMAIL);
  assert.equal(sent[0].replyTo, 'asha@example.com');
  assert.ok(!sent[0].html.includes('<script>'));
  assert.ok(sent[0].html.includes('&lt;script&gt;'));
});

test('uses CONTACT_EMAIL setting when configured', async () => {
  const { db } = makeDb(null, 'support@edunexus.test');
  const sent: any[] = [];
  const mailer = async (opts: any) => { sent.push(opts); return { sent: true as const, messageId: 'm2' }; };
  const res = await submitContactMessage({ name: 'A', email: 'a@b.com', message: 'Hi' }, { db, mailer: mailer as any });
  assert.equal(res.status, 'sent');
  assert.equal(sent[0].to, 'support@edunexus.test');
});

test('reports not_configured and failed truthfully (never claims success)', async () => {
  const { db } = makeDb();
  const notConfigured = await submitContactMessage(
    { name: 'A', email: 'a@b.com', message: 'Hello' },
    { db, mailer: (async () => ({ sent: false as const, reason: 'NOT_CONFIGURED' as const })) as any }
  );
  assert.equal(notConfigured.status, 'not_configured');

  const failed = await submitContactMessage(
    { name: 'A', email: 'a@b.com', message: 'Hello again' },
    { db, mailer: (async () => ({ sent: false as const, reason: 'SEND_FAILED' as const })) as any }
  );
  assert.equal(failed.status, 'failed');
});

test('rejects duplicate submissions and honeypot spam', async () => {
  const { db: dupDb } = makeDb({ id: 99 });
  const dup = await submitContactMessage(
    { name: 'A', email: 'a@b.com', message: 'Hello' },
    { db: dupDb, mailer: (async () => ({ sent: true as const, messageId: 'x' })) as any }
  );
  assert.equal(dup.status, 'duplicate');

  const { db, created } = makeDb();
  let sends = 0;
  const spam = await submitContactMessage(
    { name: 'Bot', email: 'bot@spam.test', message: 'Buy now', website: 'http://spam.test' },
    { db, mailer: (async () => { sends++; return { sent: true as const, messageId: 'x' }; }) as any }
  );
  assert.equal(spam.status, 'spam');
  assert.equal(sends, 0);
  assert.equal(created.length, 0);
});
