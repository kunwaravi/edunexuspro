/**
 * validate-content.ts — P2-007 content validation pipeline.
 * Loads every curriculum content file under prisma/content and validates
 * sections/topics/quizzes + per-topic quiz map key coverage.
 *
 * Run: `npm run validate:content` (from backend/)
 * Exit code 1 when any content file has validation errors.
 */
import fs from 'fs';
import path from 'path';
import { validateCourseContent, type QuizShape, type SectionShape } from '../src/lib/contentValidation';

const CONTENT_DIR = path.join(__dirname, '..', 'prisma', 'content');

const findSectionsExport = (mod: any): { name: string; value: SectionShape[] } | null => {
  for (const [name, value] of Object.entries(mod)) {
    if (
      Array.isArray(value) &&
      value.length > 0 &&
      value.every((v: any) => v && typeof v === 'object' && 'week' in v && Array.isArray(v.topics))
    ) {
      return { name, value: value as SectionShape[] };
    }
  }
  return null;
};

const findTopicQuizExport = (mod: any): { name: string; value: Record<string, QuizShape[]> } | null => {
  for (const [name, value] of Object.entries(mod)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const values = Object.values(value as Record<string, unknown>);
    if (values.length === 0) continue;
    if (values.every((v) => Array.isArray(v) && v.every((q) => q && typeof q === 'object' && 'text' in q && 'options' in q))) {
      return { name, value: value as Record<string, QuizShape[]> };
    }
  }
  return null;
};

const main = () => {
  const files = fs
    .readdirSync(CONTENT_DIR)
    .filter((f) => f.endsWith('.ts'))
    .filter((f) => !f.endsWith('_topic_quizzes.ts'))
    .filter((f) => f !== 'types.ts' && !f.startsWith('cadd_bim_practice'))
    .sort();

  let totalErrors = 0;
  let filesChecked = 0;

  for (const file of files) {
    const base = file.replace(/\.ts$/, '');
    const fullPath = path.join(CONTENT_DIR, file);
    let mod: any;
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      mod = require(fullPath);
    } catch (err: any) {
      console.log(`FAIL  ${base}: failed to load (${err?.message || err})`);
      totalErrors++;
      continue;
    }

    const sectionsExport = findSectionsExport(mod);
    if (!sectionsExport) {
      console.log(`SKIP  ${base}: no sections export found`);
      continue;
    }

    let topicMap: Record<string, QuizShape[]> | null = null;
    const quizFilePath = path.join(CONTENT_DIR, `${base}_topic_quizzes.ts`);
    if (fs.existsSync(quizFilePath)) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const quizMod = require(quizFilePath);
        topicMap = findTopicQuizExport(quizMod)?.value ?? null;
      } catch (err: any) {
        console.log(`FAIL  ${base}: failed to load topic quizzes (${err?.message || err})`);
        totalErrors++;
        continue;
      }
    } else {
      topicMap = findTopicQuizExport(mod)?.value ?? null;
    }

    const result = validateCourseContent(sectionsExport.value, topicMap, {
      label: base,
      requireTopicQuizzes: true,
      requireSectionQuizzes: true,
    });
    filesChecked++;
    if (result.errors.length === 0) {
      console.log(
        `PASS  ${base}: ${result.stats.sections} sections, ${result.stats.topics} topics, ` +
        `${result.stats.sectionQuizzes} section quizzes, ${result.stats.topicQuizzes} topic quizzes`
      );
    } else {
      totalErrors += result.errors.length;
      console.log(`FAIL  ${base}: ${result.errors.length} error(s)`);
      result.errors.slice(0, 10).forEach((e) => console.log(`  - ${e}`));
      if (result.errors.length > 10) console.log(`  ... and ${result.errors.length - 10} more`);
    }
  }

  console.log(`\nContent validation complete: ${filesChecked} course files checked, ${totalErrors} error(s).`);
  if (totalErrors > 0) process.exit(1);
};

main();
