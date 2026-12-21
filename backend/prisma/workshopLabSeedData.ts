/** Original workshop + lab seed definitions (P3-006). */

export interface WorkshopStepSeed {
  order: number;
  title: string;
  instructions: string;
  hint?: string;
  language: string;
  seedCode: string;
  solutionCode: string;
  testCode: string;
}

export interface WorkshopSeedDef {
  courseId: string;
  moduleWeek: number;
  topic: {
    title: string;
    text: string;
    note: string;
    code?: string | null;
    order: number;
    kind: 'workshop';
  };
  steps: WorkshopStepSeed[];
}

export interface LabSeedDef {
  courseId: string;
  moduleWeek: number;
  topic: {
    title: string;
    text: string;
    note: string;
    code?: string | null;
    order: number;
    kind: 'lab';
  };
  lab: {
    title: string;
    objective: string;
    userStories: string[];
    language: string;
    seedCode: string;
    solutionCode: string;
    testCode: string;
  };
}

export const workshopSeed: WorkshopSeedDef = {
  courseId: 'Python',
  moduleWeek: 1,
  topic: {
    title: 'Workshop: Build a Tip Calculator',
    text:
      'In this guided workshop you will build a small tip calculator step by step. Each step adds one piece of Python knowledge and verifies your code before moving on.',
    note: 'Workshops break a small project into verified steps so mistakes are caught immediately.',
    order: 500,
    kind: 'workshop',
  },
  steps: [
    {
      order: 1,
      title: 'Create the bill variable',
      instructions: 'Create a variable named `bill` and assign it the number `500`.',
      hint: 'Use `bill = 500` with no quotes around the number.',
      language: 'Python',
      seedCode: '# Create the bill variable\n',
      solutionCode: 'bill = 500\n',
      testCode: "assert.equal(pyEval('bill'), 500, 'bill should equal 500');",
    },
    {
      order: 2,
      title: 'Calculate a 10% tip',
      instructions: 'Using `bill`, create a variable named `tip` equal to 10% of the bill (`bill * 0.1`).',
      hint: 'Write `tip = bill * 0.1`.',
      language: 'Python',
      seedCode: 'bill = 500\n# Calculate 10% of bill and store it in tip\n',
      solutionCode: 'bill = 500\ntip = bill * 0.1\n',
      testCode: "assert.equal(pyEval('tip'), 50, 'tip should equal 50');",
    },
    {
      order: 3,
      title: 'Print the total',
      instructions: 'Print the total (`bill + tip`) so the program outputs `550` on its own line.',
      hint: 'Use `print(bill + tip)`.',
      language: 'Python',
      seedCode: 'bill = 500\ntip = 50\n# Print the total\n',
      solutionCode: 'bill = 500\ntip = 50\nprint(bill + tip)\n',
      testCode: "assert.match(stdout.trim(), /^550$/, 'The program should print 550');",
    },
  ],
};

export const labSeed: LabSeedDef = {
  courseId: 'Python',
  moduleWeek: 1,
  topic: {
    title: 'Lab: Build a Grade Calculator',
    text:
      'Labs are open-ended build tasks with user stories and automated tests. Read the objective and user stories, then write code that makes every test pass.',
    note: 'A lab is complete only when every automated test passes.',
    order: 501,
    kind: 'lab',
  },
  lab: {
    title: 'Grade Calculator',
    objective: 'Write a Python function `grade(score)` that returns a letter grade for a numeric score from 0 to 100.',
    userStories: [
      'Scores 90 and above return "A".',
      'Scores 80 to 89 return "B".',
      'Scores 70 to 79 return "C".',
      'Scores 60 to 69 return "D".',
      'Scores below 60 return "F".',
    ],
    language: 'Python',
    seedCode: 'def grade(score):\n    # TODO: return the letter grade\n    return ""\n',
    solutionCode:
      'def grade(score):\n' +
      '    if score >= 90:\n' +
      '        return "A"\n' +
      '    if score >= 80:\n' +
      '        return "B"\n' +
      '    if score >= 70:\n' +
      '        return "C"\n' +
      '    if score >= 60:\n' +
      '        return "D"\n' +
      '    return "F"\n',
    testCode:
      "assert.equal(pyEval('grade(95)'), 'A', '95 should return A');\n" +
      "assert.equal(pyEval('grade(85)'), 'B', '85 should return B');\n" +
      "assert.equal(pyEval('grade(75)'), 'C', '75 should return C');\n" +
      "assert.equal(pyEval('grade(65)'), 'D', '65 should return D');\n" +
      "assert.equal(pyEval('grade(40)'), 'F', '40 should return F');",
  },
};
