/**
 * seed_learning_paths.ts — idempotent seed for structured learning paths
 * (P2-003). Links only courses that already exist in the DB (so it is safe on
 * any environment); existing path rows are updated by slug, and their course
 * links are rebuilt to the defined order. All paths are free to learn.
 *
 * Run: `npx ts-node --transpile-only prisma/seed_learning_paths.ts`
 */
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();
const prisma = new PrismaClient();

interface PathDef {
  slug: string;
  title: string;
  description: string;
  level?: string;
  duration?: string;
  sortOrder: number;
  /** Candidate course IDs in recommended order; missing courses are skipped. */
  courseIds: string[];
}

const PATHS: PathDef[] = [
  {
    slug: 'web-development',
    title: 'Web Development',
    description: 'Go from your first webpage to full-stack MERN apps — HTML/CSS, JavaScript, React and Node.js.',
    level: 'Beginner',
    duration: 'Self-paced',
    sortOrder: 1,
    courseIds: ['FullStackWeb', 'HTMLCSS', 'JavaScript', 'React', 'NodeJS'],
  },
  {
    slug: 'html',
    title: 'HTML',
    description: 'Learn semantic HTML and build accessible webpage structure from scratch.',
    level: 'Beginner',
    sortOrder: 2,
    courseIds: ['HTMLCSS'],
  },
  {
    slug: 'css',
    title: 'CSS',
    description: 'Style responsive, modern layouts with CSS — from selectors and box model to flexbox and grid.',
    level: 'Beginner',
    sortOrder: 3,
    courseIds: ['HTMLCSS'],
  },
  {
    slug: 'javascript',
    title: 'JavaScript',
    description: 'Master JavaScript fundamentals — variables, functions, DOM, async and modern ES features.',
    level: 'Beginner',
    sortOrder: 4,
    courseIds: ['JavaScript'],
  },
  {
    slug: 'react',
    title: 'React',
    description: 'Build modern component-driven interfaces with React.',
    level: 'Intermediate',
    sortOrder: 5,
    courseIds: ['React'],
  },
  {
    slug: 'nodejs',
    title: 'Node.js',
    description: 'Create backend APIs and services with Node.js and JavaScript.',
    level: 'Intermediate',
    sortOrder: 6,
    courseIds: ['NodeJS'],
  },
  {
    slug: 'c-programming',
    title: 'C Programming',
    description: 'Learn procedural programming, memory management, pointers and systems fundamentals in C.',
    level: 'Beginner',
    sortOrder: 7,
    courseIds: ['C'],
  },
  {
    slug: 'cpp',
    title: 'C++',
    description: 'Object-oriented and systems programming with modern C++.',
    level: 'Intermediate',
    sortOrder: 8,
    courseIds: ['C++'],
  },
  {
    slug: 'python',
    title: 'Python',
    description: 'Python from first principles to practical scripting and problem solving.',
    level: 'Beginner',
    sortOrder: 9,
    courseIds: ['Python'],
  },
  {
    slug: 'sql',
    title: 'SQL',
    description: 'Model relational databases and write practical SQL queries.',
    level: 'Beginner',
    sortOrder: 10,
    courseIds: ['SQL'],
  },
  {
    slug: 'computer-fundamentals',
    title: 'Computer Fundamentals',
    description: 'Computer, internet and tooling basics for beginners.',
    level: 'Beginner',
    sortOrder: 11,
    courseIds: ['ComputerFundamentals'],
  },
  {
    slug: 'embedded-systems',
    title: 'Embedded Systems',
    description: 'Microcontrollers, embedded C, RTOS concepts and hands-on firmware projects.',
    level: 'Beginner',
    sortOrder: 12,
    courseIds: ['Embedded', 'EmbeddedC', 'Microcontrollers', 'Arduino', 'ESP32'],
  },
  {
    slug: 'electronics',
    title: 'Electronics',
    description: 'Analog and digital electronics, circuits, Arduino prototyping and PCB design.',
    level: 'Beginner',
    sortOrder: 13,
    courseIds: ['BasicElectronics', 'DigitalElectronics', 'Arduino', 'PCBDesign'],
  },
  {
    slug: 'iot',
    title: 'IoT',
    description: 'Connect sensors, microcontrollers and the cloud with IoT and ESP32 projects.',
    level: 'Intermediate',
    sortOrder: 14,
    courseIds: ['IoT', 'ESP32', 'Arduino'],
  },
];

async function main() {
  let linked = 0;
  let skipped = 0;
  for (const def of PATHS) {
    const path = await prisma.learningPath.upsert({
      where: { slug: def.slug },
      update: {
        title: def.title,
        description: def.description,
        level: def.level ?? null,
        duration: def.duration ?? null,
        sortOrder: def.sortOrder,
        isPublished: true,
      },
      create: {
        slug: def.slug,
        title: def.title,
        description: def.description,
        level: def.level ?? null,
        duration: def.duration ?? null,
        sortOrder: def.sortOrder,
        isPublished: true,
      },
    });

    const existing = await prisma.course.findMany({
      where: { id: { in: def.courseIds } },
      select: { id: true },
    });
    const existingSet = new Set(existing.map((c) => c.id));
    const ordered = def.courseIds.filter((id) => existingSet.has(id));

    await prisma.$transaction(async (tx) => {
      await tx.learningPathCourse.deleteMany({ where: { pathId: path.id } });
      if (ordered.length > 0) {
        await tx.learningPathCourse.createMany({
          data: ordered.map((courseId, idx) => ({
            pathId: path.id,
            courseId,
            order: idx + 1,
          })),
        });
      }
    });

    linked += ordered.length;
    skipped += def.courseIds.length - ordered.length;
    console.log(`  ${def.slug}: ${ordered.length} courses linked`);
  }
  console.log(`Learning paths seeded: ${PATHS.length} paths, ${linked} course links (${skipped} candidate courses not present in DB).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
