/**
 * Public catalog query builder (search + category + difficulty filters).
 * Pure helper so filtering semantics can be unit-tested without a database.
 */

export interface CatalogFilterInput {
  categorySlug?: string;
  search?: string;
  difficulty?: string;
}

export const buildCatalogWhere = ({ categorySlug, search, difficulty }: CatalogFilterInput) => {
  const where: Record<string, unknown> = { isPublished: true };

  if (categorySlug) {
    where.category = { slug: categorySlug };
  }

  if (difficulty) {
    where.difficulty = { equals: difficulty, mode: 'insensitive' };
  }

  const q = search?.trim();
  if (q) {
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { shortTitle: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { shortDescription: { contains: q, mode: 'insensitive' } },
      { tags: { has: q } },
    ];
  }

  return where;
};

export const normalizeCatalogPaging = (pageRaw?: string, limitRaw?: string) => {
  const parsedPage = parseInt(pageRaw || '1', 10);
  const parsedLimit = parseInt(limitRaw || '12', 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 50) : 12;
  return { page, limit, skip: (page - 1) * limit };
};
