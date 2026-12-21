/** Pure validators for curriculum content files (P2-007). */

export interface QuizShape {
  text?: string;
  options?: unknown;
  correctAnswer?: string;
}
export interface TopicShape {
  title?: string;
  text?: string;
  note?: string;
  code?: string | null;
}
export interface SectionShape {
  week?: number;
  title?: string;
  description?: string;
  topics?: TopicShape[];
  quizzes?: QuizShape[];
}

export interface ContentValidationResult {
  errors: string[];
  stats: {
    sections: number;
    topics: number;
    sectionQuizzes: number;
    topicQuizTopics: number;
    topicQuizzes: number;
  };
}

export const validateQuizShape = (quiz: QuizShape, path: string): string[] => {
  const errors: string[] = [];
  if (!quiz || typeof quiz !== 'object') return [`${path}: quiz must be an object`];
  if (!quiz.text || !String(quiz.text).trim()) errors.push(`${path}: quiz text is empty`);
  if (!Array.isArray(quiz.options)) {
    errors.push(`${path}: options must be an array`);
    return errors;
  }
  if (quiz.options.length !== 4) errors.push(`${path}: expected exactly 4 options, got ${quiz.options.length}`);
  const seen = new Set<string>();
  quiz.options.forEach((opt, idx) => {
    if (typeof opt !== 'string' || !opt.trim()) errors.push(`${path}: option ${idx + 1} is empty`);
    else {
      const key = opt.trim();
      if (seen.has(key)) errors.push(`${path}: duplicate option "${key}"`);
      seen.add(key);
    }
  });
  if (!quiz.correctAnswer || typeof quiz.correctAnswer !== 'string') {
    errors.push(`${path}: correctAnswer is missing`);
  } else if (!quiz.options.some((o) => typeof o === 'string' && o === quiz.correctAnswer)) {
    errors.push(`${path}: correctAnswer "${quiz.correctAnswer}" is not one of the options`);
  }
  return errors;
};

export const validateCourseContent = (
  sectionsInput: SectionShape[],
  topicQuizzesInput: Record<string, QuizShape[]> | null | undefined,
  opts: { label?: string; requireTopicQuizzes?: boolean; requireSectionQuizzes?: boolean } = {}
): ContentValidationResult => {
  const label = opts.label || 'content';
  const requireTopicQuizzes = opts.requireTopicQuizzes ?? true;
  const requireSectionQuizzes = opts.requireSectionQuizzes ?? true;
  const errors: string[] = [];
  const stats = { sections: 0, topics: 0, sectionQuizzes: 0, topicQuizTopics: 0, topicQuizzes: 0 };

  if (!Array.isArray(sectionsInput) || sectionsInput.length === 0) {
    return { errors: [`${label}: SECTIONS must be a non-empty array`], stats };
  }

  const weeks = new Set<number>();
  const topicTitles = new Set<string>();
  const orderedTopicTitles: string[] = [];

  sectionsInput.forEach((section, si) => {
    const sp = `${label} section[${si}]`;
    if (!Number.isInteger(section.week) || (section.week as number) < 1) {
      errors.push(`${sp}: week must be a positive integer`);
    } else if (weeks.has(section.week as number)) {
      errors.push(`${sp}: duplicate week ${section.week}`);
    } else {
      weeks.add(section.week as number);
    }
    if (!section.title || !String(section.title).trim()) errors.push(`${sp}: title is empty`);
    if (!section.description || !String(section.description).trim()) errors.push(`${sp}: description is empty`);

    const topics = Array.isArray(section.topics) ? section.topics : [];
    if (topics.length === 0) errors.push(`${sp}: must contain at least one topic`);
    topics.forEach((topic, ti) => {
      const tp = `${sp}.topic[${ti}]`;
      stats.topics++;
      if (!topic.title || !String(topic.title).trim()) errors.push(`${tp}: title is empty`);
      else {
        const title = String(topic.title).trim();
        if (topicTitles.has(title)) errors.push(`${tp}: duplicate topic title "${title}"`);
        topicTitles.add(title);
        orderedTopicTitles.push(title);
      }
      if (!topic.text || !String(topic.text).trim()) errors.push(`${tp}: text is empty`);
      if (!topic.note || !String(topic.note).trim()) errors.push(`${tp}: note is empty`);
    });

    const quizzes = Array.isArray(section.quizzes) ? section.quizzes : [];
    if (quizzes.length === 0 && requireSectionQuizzes) errors.push(`${sp}: must contain at least one section quiz`);
    quizzes.forEach((quiz, qi) => {
      stats.sectionQuizzes++;
      errors.push(...validateQuizShape(quiz, `${sp}.quiz[${qi}]`));
    });
    stats.sections++;
  });

  const map = topicQuizzesInput || {};
  const mapKeys = Object.keys(map);
  if (requireTopicQuizzes) {
    const missing = orderedTopicTitles.filter((title) => !map[title] || !Array.isArray(map[title]) || map[title].length === 0);
    if (missing.length > 0) {
      errors.push(`${label}: topic quiz map missing quizzes for ${missing.length} topic(s): ${missing.slice(0, 3).join(' | ')}${missing.length > 3 ? ' …' : ''}`);
    }
  }
  mapKeys.forEach((title) => {
    if (!topicTitles.has(title)) {
      errors.push(`${label}: topic quiz map has unknown topic key "${title}"`);
    }
    const list = map[title];
    stats.topicQuizTopics++;
    if (!Array.isArray(list) || list.length === 0) {
      errors.push(`${label}: topic quiz map "${title}" must be a non-empty array`);
      return;
    }
    list.forEach((quiz, qi) => {
      stats.topicQuizzes++;
      errors.push(...validateQuizShape(quiz, `${label} topicQuiz["${title}"][${qi}]`));
    });
  });

  return { errors, stats };
};
