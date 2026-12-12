
import { QUESTIONS } from './QuestionBank';

import type {
  Question,
  QuizConfig,
  AnswerRecord,
  Difficulty,
} from './types';

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

const WEIGHTS: Record<Difficulty, number> = {
  basic: 100,
  advanced: 150,
  expert: 200,
};

export class QuizEngine {
  static readonly TIME_LIMIT = 30;

  config: QuizConfig = {
    mode: 'learning',
    difficulty: 'mixed',
    count: 10,
  };

  questions: Question[] = [];

  answers: AnswerRecord[] = [];

  index = 0;

  elapsed = 0;

  finished = false;

  get current(): Question | undefined {
    return this.questions[this.index];
  }

  get answered(): boolean {
    return this.answers.length > this.index;
  }

  get points(): number {
    return this.answers.reduce(
      (sum, answer) => sum + answer.points,
      0,
    );
  }

  get correct(): number {
    return this.answers.filter(
      answer => answer.correct,
    ).length;
  }

  get remaining(): number {
    return Math.max(
      0,
      QuizEngine.TIME_LIMIT - this.elapsed,
    );
  }

  get progress(): number {
    return this.questions.length
      ? this.answers.length / this.questions.length * 100
      : 0;
  }

  start(config: QuizConfig): void {
    this.config = { ...config };

    const pool = QUESTIONS.filter(question =>
      config.difficulty === 'mixed' ||
      question.difficulty === config.difficulty,
    );

    this.questions = shuffle(pool)
      .slice(0, config.count)
      .map(question => {
        const options = shuffle(
          question.options.map((text, index) => ({
            text,
            correct: index === question.correct,
          })),
        );

        return {
          ...question,
          options: options.map(option => option.text),
          correct: options.findIndex(
            option => option.correct,
          ),
        };
      });

    this.answers = [];
    this.index = 0;
    this.elapsed = 0;
    this.finished = false;
  }

  tick(seconds = 1): boolean {
    if (this.answered || this.finished || !this.current) {
      return false;
    }

    this.elapsed += seconds;

    if (
      this.config.mode === 'challenge' &&
      this.remaining <= 0
    ) {
      this.answer(null);
      return true;
    }

    return false;
  }

  answer(selected: number | null): AnswerRecord | null {
    const question = this.current;

    if (!question || this.answered || this.finished) {
      return null;
    }

    if (
      selected !== null &&
      (
        !Number.isInteger(selected) ||
        selected < 0 ||
        selected >= question.options.length
      )
    ) {
      return null;
    }

    const correct = selected === question.correct;

    const base = WEIGHTS[question.difficulty];

    const bonus =
      this.config.mode === 'challenge'
        ? Math.round(this.remaining / QuizEngine.TIME_LIMIT * 50)
        : 0;

    const record: AnswerRecord = {
      question,
      selected,
      correct,
      seconds: this.elapsed,
      points: correct ? base + bonus : 0,
    };

    this.answers.push(record);

    return record;
  }

  next(): boolean {
    if (!this.answered || this.finished) {
      return false;
    }

    if (this.index >= this.questions.length - 1) {
      this.finished = true;
      return false;
    }

    this.index++;
    this.elapsed = 0;

    return true;
  }
}
