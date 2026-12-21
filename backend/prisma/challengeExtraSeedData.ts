// Original EduNexus challenge content (P3-004) — authored for this project.
// Adds coverage for C, C++, JavaScript, CSS, Python and SQL alongside the
// original WebDesign/Python/SQL seeds. Every challenge has original text,
// starter code, solution and assertions (seed must fail, solution must pass).
import type { ChallengeSeed } from './challengeSeedData';

// ---------------------------------------------------------------------------
// C — systems programming basics (module week 1)
// Runner context: stdout, stderr, exitCode, __userSource
// ---------------------------------------------------------------------------
export const cBasics: ChallengeSeed[] = [
  {
    courseId: 'C',
    moduleWeek: 1,
    title: 'Print a Greeting in C',
    dashedName: 'print-a-greeting-in-c',
    challengeType: 'C',
    description:
      'Every C program starts at `main()`. The `printf` function (from `<stdio.h>`) writes formatted text to standard output.\n\n```c\n#include <stdio.h>\nint main(void) {\n    printf("Hello, EduNexus!\\n");\n    return 0;\n}\n```',
    instructions: 'Complete the program so it prints exactly `Hello, Nexus!` followed by a newline.',
    seedCode: '#include <stdio.h>\n\nint main(void) {\n    // TODO: print "Hello, Nexus!"\n    return 0;\n}\n',
    solutionCode: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, Nexus!\\n");\n    return 0;\n}\n',
    testCode: "assert.equal(stdout.trim(), 'Hello, Nexus!', 'Program output should be Hello, Nexus!');",
    hints: ['Use printf with a newline escape at the end.', 'Text goes inside double quotes: printf("Hello, Nexus!\\n");'],
    order: 100
  },
  {
    courseId: 'C',
    moduleWeek: 1,
    title: 'Add Two Numbers in C',
    dashedName: 'add-two-numbers-in-c',
    challengeType: 'C',
    description:
      'Variables in C have types. `int` stores whole numbers and `+` adds them.\n\n```c\nint a = 7;\nint b = 8;\nint sum = a + b;\n```',
    instructions: 'Declare two `int` variables (7 and 8), add them, and print the result using `printf("%d\\n", sum);`.',
    seedCode: '#include <stdio.h>\n\nint main(void) {\n    // TODO: compute 7 + 8 and print the result\n    return 0;\n}\n',
    solutionCode: '#include <stdio.h>\n\nint main(void) {\n    int a = 7;\n    int b = 8;\n    int sum = a + b;\n    printf("%d\\n", sum);\n    return 0;\n}\n',
    testCode: "assert.equal(stdout.trim(), '15', 'Expected the sum 15');",
    hints: ['Store the numbers in int variables first.', 'Use the %d format specifier for an int.'],
    order: 101
  },
  {
    courseId: 'C',
    moduleWeek: 1,
    title: 'Loop and Print 1 to 5',
    dashedName: 'loop-and-print-1-to-5',
    challengeType: 'C',
    description:
      'A `for` loop repeats a block of code. Its three parts are initialization, condition and update.\n\n```c\nfor (int i = 1; i <= 3; i++) {\n    printf("%d ", i);\n}\n```',
    instructions: 'Use a `for` loop to print the numbers 1 through 5 separated by single spaces: `1 2 3 4 5`.',
    seedCode: '#include <stdio.h>\n\nint main(void) {\n    // TODO: loop from 1 to 5\n    return 0;\n}\n',
    solutionCode: '#include <stdio.h>\n\nint main(void) {\n    for (int i = 1; i <= 5; i++) {\n        printf("%d", i);\n        if (i < 5) printf(" ");\n    }\n    return 0;\n}\n',
    testCode: "assert.equal(stdout.trim(), '1 2 3 4 5', 'Print numbers 1 to 5 separated by spaces');",
    hints: ['Start the loop variable at 1 and stop when it is greater than 5.', 'Print a space after each number except the last.'],
    order: 102
  }
];

// ---------------------------------------------------------------------------
// C++ — OOP / functions basics (module week 1)
// Runner context: stdout, stderr, exitCode, __userSource
// ---------------------------------------------------------------------------
export const cppBasics: ChallengeSeed[] = [
  {
    courseId: 'C++',
    moduleWeek: 1,
    title: 'Hello from C++',
    dashedName: 'hello-from-cpp',
    challengeType: 'C++',
    description:
      'C++ uses streams for output. `std::cout` writes text to standard output and `\\n` adds a newline.\n\n```cpp\n#include <iostream>\nint main() {\n    std::cout << "Hi\\n";\n    return 0;\n}\n```',
    instructions: 'Print exactly `Hello, C++!` on its own line.',
    seedCode: '#include <iostream>\n\nint main() {\n    // TODO: print Hello, C++!\n    return 0;\n}\n',
    solutionCode: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, C++!" << std::endl;\n    return 0;\n}\n',
    testCode: "assert.equal(stdout.trim(), 'Hello, C++!', 'Output should be Hello, C++!');",
    hints: ['Use std::cout << "...";', 'You can end the line with std::endl or "\\n".'],
    order: 100
  },
  {
    courseId: 'C++',
    moduleWeek: 1,
    title: 'Square Function in C++',
    dashedName: 'square-function-in-cpp',
    challengeType: 'C++',
    description:
      'Functions let you reuse logic. A function declares a return type, a name and parameters.\n\n```cpp\nint square(int n) {\n    return n * n;\n}\n```',
    instructions: 'Write a function `int square(int n)` that returns `n * n`, then print `square(6)` from `main`.',
    seedCode: '#include <iostream>\n\n// TODO: define int square(int n)\n\nint main() {\n    // TODO: print square(6)\n    return 0;\n}\n',
    solutionCode: '#include <iostream>\n\nint square(int n) {\n    return n * n;\n}\n\nint main() {\n    std::cout << square(6) << std::endl;\n    return 0;\n}\n',
    testCode: "assert.equal(stdout.trim(), '36', 'square(6) should print 36');",
    hints: ['Define square before main.', 'Return n * n from the function.'],
    order: 101
  }
];

// ---------------------------------------------------------------------------
// JavaScript — language basics (module week 1)
// Runner context: assertions execute in the same global scope after user code
// ---------------------------------------------------------------------------
export const javascriptBasics: ChallengeSeed[] = [
  {
    courseId: 'JavaScript',
    moduleWeek: 1,
    title: 'Declare a Variable',
    dashedName: 'declare-a-variable',
    challengeType: 'JavaScript',
    description:
      'Variables store values. `let` creates a block-scoped variable and `const` creates one that cannot be reassigned.\n\n```js\nlet score = 10;\n```',
    instructions: 'Create a variable named `answer` and assign it the number `42`.',
    seedCode: '// Create a variable named answer and set it to 42\n',
    solutionCode: 'let answer = 42;',
    testCode: "assert.equal(answer, 42, 'answer should equal 42');",
    hints: ['Use let answer = ...;', 'The value should be the number 42, not the string "42".'],
    order: 100
  },
  {
    courseId: 'JavaScript',
    moduleWeek: 1,
    title: 'Write a Double Function',
    dashedName: 'write-a-double-function',
    challengeType: 'JavaScript',
    description:
      'A function takes inputs (parameters) and returns an output.\n\n```js\nfunction triple(n) {\n  return n * 3;\n}\n```',
    instructions: 'Write a function named `double` that takes a number and returns twice its value.',
    seedCode: '// Write function double(n) here\n',
    solutionCode: 'function double(n) {\n  return n * 2;\n}',
    testCode: "assert.equal(typeof double, 'function', 'double should be a function');\nassert.equal(double(5), 10, 'double(5) should be 10');\nassert.equal(double(0), 0, 'double(0) should be 0');",
    hints: ['Declare with the function keyword or as an arrow function.', 'Return n * 2.'],
    order: 101
  },
  {
    courseId: 'JavaScript',
    moduleWeek: 1,
    title: 'Sum an Array',
    dashedName: 'sum-an-array',
    challengeType: 'JavaScript',
    description:
      'Arrays hold ordered lists. The `reduce` method combines all items into a single value.\n\n```js\nconst total = [1, 2, 3].reduce((acc, n) => acc + n, 0);\n```',
    instructions: 'Write a function `sumArray(nums)` that returns the sum of all numbers in the array.',
    seedCode: '// Write function sumArray(nums) here\n',
    solutionCode: 'function sumArray(nums) {\n  return nums.reduce((acc, n) => acc + n, 0);\n}',
    testCode: "assert.equal(sumArray([1, 2, 3]), 6, 'sumArray([1,2,3]) should be 6');\nassert.equal(sumArray([]), 0, 'sumArray([]) should be 0');\nassert.equal(sumArray([10, -5, 2]), 7, 'sumArray([10,-5,2]) should be 7');",
    hints: ['Start the accumulator at 0.', 'return nums.reduce((acc, n) => acc + n, 0);'],
    order: 102
  }
];

// ---------------------------------------------------------------------------
// CSS — styling basics (WebDesign module week 1)
// Runner context: real DOM via jsdom + __userSource
// ---------------------------------------------------------------------------
export const webDesignCssBasics: ChallengeSeed[] = [
  {
    courseId: 'WebDesign',
    moduleWeek: 1,
    title: 'Style a Paragraph Red',
    dashedName: 'style-a-paragraph-red',
    challengeType: 'CSS',
    description:
      'CSS rules live inside a `<style>` element (or an external stylesheet). A rule selects elements and declares properties.\n\n```html\n<style>\np { color: blue; }\n</style>\n```',
    instructions: 'Add a `<style>` block that makes every `p` element red, and include a `<p>` element with the text `Styled` followed by an exclamation mark (`Styled!`).',
    seedCode: '<style>\n  /* TODO: style p */\n</style>\n<p>Replace me</p>',
    solutionCode: '<style>\n  p { color: red; }\n</style>\n<p>Styled!</p>',
    testCode: "assert.equal(document.querySelector('p').textContent.trim(), 'Styled!', 'Paragraph text should be Styled!');\nassert.match(__userSource, /p\\s*\\{[^}]*color\\s*:\\s*red/i, 'p rule should set color: red');",
    hints: ['Inside <style>, write p { color: red; }', 'Put Styled! inside the <p> tags.'],
    order: 103
  },
  {
    courseId: 'WebDesign',
    moduleWeek: 1,
    title: 'Use a CSS Class',
    dashedName: 'use-a-css-class',
    challengeType: 'CSS',
    description:
      'Classes let you style specific elements. A class selector starts with a dot, and elements opt in with `class="name"`.\n\n```html\n<style>.note { font-weight: bold; }</style>\n<p class="note">Important</p>\n```',
    instructions: 'Give the `<div>` the class `card` and add a `<style>` rule for `.card` that sets `padding`.',
    seedCode: '<style>\n  /* TODO: style .card */\n</style>\n<div>Card content</div>',
    solutionCode: '<style>\n  .card { padding: 12px; }\n</style>\n<div class="card">Card content</div>',
    testCode: "assert.ok(document.querySelector('.card'), 'A .card element should exist');\nassert.equal(document.querySelector('.card').textContent.trim(), 'Card content');\nassert.match(__userSource, /\\.card\\s*\\{[^}]*padding\\s*:/i, '.card rule should set padding');",
    hints: ['Add class="card" to the div.', 'In <style>, write .card { padding: 12px; }'],
    order: 104
  }
];

// ---------------------------------------------------------------------------
// Python — functions & lists (module week 1)
// Runner context: stdout, pyEval('expr'), __userSource
// ---------------------------------------------------------------------------
export const pythonExtraBasics: ChallengeSeed[] = [
  {
    courseId: 'Python',
    moduleWeek: 1,
    title: 'Square Function in Python',
    dashedName: 'square-function-in-python',
    challengeType: 'Python',
    description:
      'Functions are defined with `def`, take parameters and return a value with `return`.\n\n```python\ndef triple(n):\n    return n * 3\n```',
    instructions: 'Define a function `square(n)` that returns `n * n`.',
    seedCode: '# Define square(n) here\n',
    solutionCode: 'def square(n):\n    return n * n\n',
    testCode: "assert.equal(pyEval('square(7)'), 49, 'square(7) should be 49');\nassert.equal(pyEval('square(0)'), 0, 'square(0) should be 0');",
    hints: ['Use def square(n): and return n * n.', 'Make sure the function has no print statement inside.'],
    order: 100
  },
  {
    courseId: 'Python',
    moduleWeek: 1,
    title: 'Sum a List in Python',
    dashedName: 'sum-a-list-in-python',
    challengeType: 'Python',
    description:
      'The built-in `sum()` function adds all numbers in an iterable.\n\n```python\ntotal = sum([1, 2, 3])\n```',
    instructions: 'Define a function `sum_list(nums)` that returns the sum of all numbers in the list.',
    seedCode: '# Define sum_list(nums) here\n',
    solutionCode: 'def sum_list(nums):\n    return sum(nums)\n',
    testCode: "assert.equal(pyEval('sum_list([1, 2, 3])'), 6, 'sum_list([1, 2, 3]) should be 6');\nassert.equal(pyEval('sum_list([])'), 0, 'sum_list([]) should be 0');",
    hints: ['Use the built-in sum() function.', 'def sum_list(nums): return sum(nums)'],
    order: 101
  }
];

// ---------------------------------------------------------------------------
// SQL — aggregates & ordering (module week 1)
// Runner context: result = { columns, values }
// ---------------------------------------------------------------------------
export const sqlExtraBasics: ChallengeSeed[] = [
  {
    courseId: 'SQL',
    moduleWeek: 1,
    title: 'Count Rows with COUNT',
    dashedName: 'count-rows-with-count',
    challengeType: 'SQL',
    description:
      '`COUNT(*)` returns the number of rows that match a query. You can give the result a column alias with `AS`.\n\n```sql\nSELECT COUNT(*) AS total FROM products;\n```',
    seedCode:
      "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER);\n" +
      "INSERT INTO products VALUES (1, 'Laptop', 50000);\n" +
      "INSERT INTO products VALUES (2, 'Mouse', 500);\n" +
      "INSERT INTO products VALUES (3, 'Keyboard', 1500);",
    instructions: 'Write a query that returns the total number of rows in the `products` table as a column named `total`.',
    solutionCode: 'SELECT COUNT(*) AS total FROM products;',
    testCode: "assert.equal(result.values.length, 1, 'The query should return one row');\nassert.equal(Number(result.values[0][0]), 3, 'COUNT should be 3');",
    hints: ['Use SELECT COUNT(*) AS total FROM products;', 'COUNT(*) returns a single row with one number.'],
    order: 100
  },
  {
    courseId: 'SQL',
    moduleWeek: 1,
    title: 'Find the Most Expensive Product',
    dashedName: 'find-the-most-expensive-product',
    challengeType: 'SQL',
    description:
      '`ORDER BY column DESC` sorts results from highest to lowest. `LIMIT 1` keeps only the first row.\n\n```sql\nSELECT name FROM products ORDER BY price DESC LIMIT 1;\n```',
    seedCode:
      "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER);\n" +
      "INSERT INTO products VALUES (1, 'Laptop', 50000);\n" +
      "INSERT INTO products VALUES (2, 'Mouse', 500);\n" +
      "INSERT INTO products VALUES (3, 'Keyboard', 1500);",
    instructions: 'Write a query that returns the `name` of the product with the highest `price`.',
    solutionCode: 'SELECT name FROM products ORDER BY price DESC LIMIT 1;',
    testCode: "assert.equal(result.values.length, 1, 'The query should return one row');\nassert.equal(String(result.values[0][0]), 'Laptop', 'The most expensive product should be Laptop');",
    hints: ['Sort by price descending.', 'Add LIMIT 1 to keep only the most expensive row.'],
    order: 101
  }
];

export const allExtraChallengeSeeds: ChallengeSeed[] = [
  ...cBasics,
  ...cppBasics,
  ...javascriptBasics,
  ...webDesignCssBasics,
  ...pythonExtraBasics,
  ...sqlExtraBasics,
];
