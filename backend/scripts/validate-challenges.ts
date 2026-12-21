/**
 * validate-challenges.ts — P3-004 content verification.
 * Runs every seeded challenge against the real runner:
 *   - seedCode MUST NOT pass all tests
 *   - solutionCode (when present) MUST pass all tests
 * Run: `npm run validate:challenges` (from backend/)
 */
import { allChallengeSeedBlocks } from '../prisma/challengeSeedData';
import { runChallengeTests } from '../src/services/challengeRunnerService';
import { workshopSeed, labSeed } from '../prisma/workshopLabSeedData';

async function main() {
  let failures = 0;
  let checked = 0;
  for (const c of allChallengeSeedBlocks) {
    checked++;
    const label = `${c.courseId}/${c.dashedName} [${c.challengeType}]`;
    const seeded = await runChallengeTests(c, c.seedCode);
    if (seeded.passed) {
      console.log(`FAIL  ${label}: seedCode unexpectedly passes`);
      failures++;
    }
    if (c.solutionCode) {
      const solved = await runChallengeTests(c, c.solutionCode);
      if (!solved.passed) {
        failures++;
        console.log(`FAIL  ${label}: solutionCode fails (${solved.passedCount}/${solved.totalCount})`);
        solved.tests.filter((t) => !t.pass).forEach((t) => console.log(`      - ${t.name}: ${t.message || ''}`));
      } else {
        console.log(`PASS  ${label}: seed fails, solution passes (${solved.passedCount}/${solved.totalCount})`);
      }
    } else {
      console.log(`PASS  ${label}: seed fails, no solutionCode provided`);
    }
  }
  // Workshop steps: seedCode must fail, solutionCode must pass
  for (const step of workshopSeed.steps) {
    const label = `workshop/${workshopSeed.topic.title} step ${step.order} [${step.language}]`;
    const seeded = await runChallengeTests({ challengeType: step.language, seedCode: '', testCode: step.testCode }, step.seedCode);
    const solved = await runChallengeTests({ challengeType: step.language, seedCode: '', testCode: step.testCode }, step.solutionCode);
    if (seeded.passed) { console.log(`FAIL  ${label}: seed unexpectedly passes`); failures++; }
    else if (!solved.passed) {
      failures++;
      console.log(`FAIL  ${label}: solution fails (${solved.passedCount}/${solved.totalCount})`);
      solved.tests.filter((t) => !t.pass).forEach((t) => console.log(`      - ${t.name}: ${t.message || ''}`));
    } else {
      console.log(`PASS  ${label}: seed fails, solution passes (${solved.passedCount}/${solved.totalCount})`);
    }
  }
  // Lab: seedCode must fail, solutionCode must pass
  {
    const label = `lab/${labSeed.lab.title} [${labSeed.lab.language}]`;
    const seeded = await runChallengeTests({ challengeType: labSeed.lab.language, seedCode: labSeed.lab.seedCode, testCode: labSeed.lab.testCode }, labSeed.lab.seedCode);
    const solved = await runChallengeTests({ challengeType: labSeed.lab.language, seedCode: labSeed.lab.seedCode, testCode: labSeed.lab.testCode }, labSeed.lab.solutionCode);
    if (seeded.passed) { console.log(`FAIL  ${label}: seed unexpectedly passes`); failures++; }
    else if (!solved.passed) {
      failures++;
      console.log(`FAIL  ${label}: solution fails (${solved.passedCount}/${solved.totalCount})`);
      solved.tests.filter((t) => !t.pass).forEach((t) => console.log(`      - ${t.name}: ${t.message || ''}`));
    } else {
      console.log(`PASS  ${label}: seed fails, solution passes (${solved.passedCount}/${solved.totalCount})`);
    }
  }

  console.log(`\nChallenge validation complete: ${checked} challenges + workshop/lab, ${failures} failure(s).`);
  if (failures > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
