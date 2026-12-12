
import { QuizEngine } from './quiz/QuizEngine';
import { QuizRenderer } from './quiz/QuizRenderer';
import { QuizAnalytics } from './quiz/QuizAnalytics';
import { AchievementSystem } from './quiz/AchievementSystem';
import { QUESTIONS } from './quiz/QuestionBank';

import type {
  QuizConfig,
  QuizResult,
  QuizMode,
  DifficultyFilter,
} from './quiz/types';

export class KnowledgeChallenge {
  private controller: AbortController | null = null;

  private readonly engine = new QuizEngine();

  private readonly renderer = new QuizRenderer();

  private timer: number | null = null;

  private result: QuizResult | null = null;

  private reviewIndex = 0;

  private config: QuizConfig = {
    mode: 'learning',
    difficulty: 'mixed',
    count: 10,
  };

  initialize(): void {
    this.destroy();

    const root = document.getElementById('knowledge-challenge');

    if (!root) return;

    this.controller = new AbortController();

    const signal = this.controller.signal;

    const bind = (id: string, callback: () => void) => {
      document.getElementById(id)
        ?.addEventListener('click', callback, { signal });
    };

    root.querySelectorAll<HTMLButtonElement>(
      '[data-kc-mode]',
    ).forEach(button => {
      button.addEventListener('click', () => {
        this.config.mode = button.dataset.kcMode as QuizMode;

        this.syncSetup();
      }, { signal });
    });

    root.querySelectorAll<HTMLButtonElement>(
      '[data-kc-difficulty]',
    ).forEach(button => {
      button.addEventListener('click', () => {
        this.config.difficulty =
          button.dataset.kcDifficulty as DifficultyFilter;

        this.syncSetup();
      }, { signal });
    });

    root.querySelectorAll<HTMLButtonElement>(
      '[data-kc-count]',
    ).forEach(button => {
      button.addEventListener('click', () => {
        this.config.count = Number(button.dataset.kcCount);

        this.syncSetup();
      }, { signal });
    });

    bind('kc-start', () => this.start());

    bind('quiz-restart', () => this.setup());

    bind('kc-retry', () => this.start());

    bind('kc-menu', () => this.setup());

    bind('quiz-next', () => this.next());

    bind('kc-review', () => {
      if (!this.result) return;

      this.reviewIndex = 0;

      this.renderer.review(this.result, this.reviewIndex);
    });

    bind('kc-review-prev', () => {
      if (!this.result || this.reviewIndex <= 0) return;

      this.reviewIndex--;

      this.renderer.review(this.result, this.reviewIndex);
    });

    bind('kc-review-next', () => {
      if (!this.result) return;

      const errors = this.result.total - this.result.correct;

      if (this.reviewIndex >= errors - 1) return;

      this.reviewIndex++;

      this.renderer.review(this.result, this.reviewIndex);
    });

    bind('kc-review-back', () => this.showResults());

    document.getElementById('quiz-options')
      ?.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;

        const button = event.target.closest<HTMLButtonElement>(
          '[data-quiz-answer]',
        );

        if (!button || button.disabled) return;

        const record = this.engine.answer(
          Number(button.dataset.quizAnswer),
        );

        if (record) {
          this.stopTimer();

          this.renderer.answer(this.engine, record);
        }
      }, { signal });

    this.setup();
  }

  private availableQuestions(): number {
    return QUESTIONS.filter(question =>
      this.config.difficulty === 'mixed' ||
      question.difficulty === this.config.difficulty,
    ).length;
  }

  private syncSetup(): void {
    const root = document.getElementById('knowledge-challenge');

    if (!root) return;

    const available = this.availableQuestions();

    const actual = Math.min(this.config.count, available);

    root.querySelectorAll<HTMLButtonElement>(
      '[data-kc-mode]',
    ).forEach(button => {
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.kcMode === this.config.mode),
      );
    });

    root.querySelectorAll<HTMLButtonElement>(
      '[data-kc-difficulty]',
    ).forEach(button => {
      button.setAttribute(
        'aria-pressed',
        String(
          button.dataset.kcDifficulty === this.config.difficulty,
        ),
      );
    });

    root.querySelectorAll<HTMLButtonElement>(
      '[data-kc-count]',
    ).forEach(button => {
      const count = Number(button.dataset.kcCount);

      button.setAttribute(
        'aria-pressed',
        String(count === this.config.count),
      );
    });

    this.renderer.text(
      'kc-available',
      `${actual} вопросов из ${available} доступных`,
    );

    this.renderer.text(
      'kc-setup-best',
      `${AchievementSystem.getBest(this.config, actual)} XP`,
    );

    this.renderer.text(
      'kc-mode-description',
      this.config.mode === 'learning'
        ? 'Изучайте материал без ограничения времени.'
        : '30 секунд на вопрос и дополнительный бонус за скорость.',
    );
  }

  private setup(): void {
    this.stopTimer();

    this.result = null;

    this.renderer.screen('setup');

    this.syncSetup();
  }

  private start(): void {
    this.stopTimer();

    this.result = null;

    this.engine.start(this.config);

    if (!this.engine.questions.length) return;

    this.renderer.question(this.engine);

    this.startTimer();
  }

  private startTimer(): void {
    this.stopTimer();

    let previous = performance.now();

    let accumulated = 0;

    this.timer = window.setInterval(() => {
      const now = performance.now();

      const delta = now - previous;

      previous = now;

      const root = document.getElementById('knowledge-challenge');

      if (
        document.hidden ||
        !root?.closest('section.present') ||
        this.engine.answered ||
        this.engine.finished
      ) {
        return;
      }

      accumulated += Math.min(delta, 1000);

      while (accumulated >= 1000) {
        accumulated -= 1000;

        const timedOut = this.engine.tick();

        if (timedOut) {
          const record =
            this.engine.answers[this.engine.answers.length - 1];

          this.stopTimer();

          if (record) {
            this.renderer.answer(this.engine, record);
          }

          return;
        }
      }

      this.renderer.hud(this.engine);
    }, 200);
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);

      this.timer = null;
    }
  }

  private next(): void {
    if (!this.engine.answered || this.engine.finished) {
      return;
    }

    this.stopTimer();

    if (this.engine.next()) {
      this.renderer.question(this.engine);

      this.startTimer();

      return;
    }

    if (this.engine.finished) {
      this.result = QuizAnalytics.calculate(
        this.engine.answers,
      );

      this.showResults();
    }
  }

  private showResults(): void {
    if (!this.result) return;

    this.stopTimer();

    const achievements = AchievementSystem.evaluate(
      this.result,
    );

    const best = AchievementSystem.saveBest(
      this.engine.config,
      this.result,
    );

    this.renderer.results(
      this.result,
      achievements,
      best,
    );
  }

  destroy(): void {
    this.stopTimer();

    this.controller?.abort();

    this.controller = null;

    this.renderer.destroy();
  }
}
