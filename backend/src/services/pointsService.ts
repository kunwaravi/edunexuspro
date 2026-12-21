import prisma from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';

export interface AwardInput {
  userId: number;
  points: number;
  sourceType: string;
  sourceId: string | number;
  badge?: string | null;
  badges?: string[];
}

export interface AwardResult {
  awarded: boolean;
  duplicate: boolean;
  pointsAwarded: number;
  badgesAdded: string[];
}

/**
 * Centralized, idempotent, transactional points/badge award (P3-007).
 *
 * `client` must be a Prisma client or interactive transaction client. A unique
 * PointLedger row on (userId, sourceType, sourceId) makes repeated calls for
 * the same source a safe no-op (Prisma P2002). Points use an atomic increment
 * and badges are unioned without duplicates.
 */
export const awardPointsWithClient = async (client: any, input: AwardInput): Promise<AwardResult> => {
  const { userId, points, sourceType, sourceId } = input;
  const requestedBadges = [
    ...(input.badge ? [input.badge] : []),
    ...(Array.isArray(input.badges) ? input.badges : []),
  ].filter((b): b is string => typeof b === 'string' && b.length > 0);
  const uniqueRequested = [...new Set(requestedBadges)];
  const safePoints = Number.isFinite(points) && points > 0 ? Math.floor(points) : 0;

  if (safePoints === 0 && uniqueRequested.length === 0) {
    return { awarded: false, duplicate: false, pointsAwarded: 0, badgesAdded: [] };
  }

  try {
    await client.pointLedger.create({
      data: {
        userId,
        sourceType,
        sourceId: String(sourceId),
        points: safePoints,
        badge: uniqueRequested[0] ?? null,
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return { awarded: false, duplicate: true, pointsAwarded: 0, badgesAdded: [] };
    }
    throw err;
  }

  const user = await client.user.findUnique({
    where: { id: userId },
    select: { badges: true },
  });
  if (!user) throw new AppError('User not found for points award.', 404);

  const currentBadges: string[] = Array.isArray(user.badges) ? user.badges : [];
  const badgesAdded = uniqueRequested.filter((b) => !currentBadges.includes(b));
  const data: Record<string, unknown> = {};
  if (safePoints > 0) data.points = { increment: safePoints };
  if (badgesAdded.length > 0) data.badges = [...currentBadges, ...badgesAdded];

  if (Object.keys(data).length > 0) {
    await client.user.update({ where: { id: userId }, data });
  }

  return { awarded: true, duplicate: false, pointsAwarded: safePoints, badgesAdded };
};

/** Convenience wrapper using the global Prisma client (own transaction). */
export const awardPoints = async (input: AwardInput): Promise<AwardResult> => {
  return prisma.$transaction((tx) => awardPointsWithClient(tx, input));
};

/** Compute total points from the ledger (useful for audits/reconciliation). */
export const getLedgerTotal = async (userId: number, client: any = prisma): Promise<number> => {
  const rows = await client.pointLedger.findMany({
    where: { userId },
    select: { points: true },
  });
  return rows.reduce((sum: number, r: { points: number }) => sum + (r.points || 0), 0);
};
