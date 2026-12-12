
import { gsap } from 'gsap';

import { QuizEngine } from './QuizEngine';
import { QuizAnalytics } from './QuizAnalytics';

import {
  TOPIC_NAMES,
  DIFFICULTY_NAMES,
  type QuizResult,
  type Achievement,
  type AnswerRecord,
} from './types';

type Screen = 'setup' | 'game' | 'results' | 'review';

export class QuizRenderer {
  private readonly reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  private root(): HTMLElement | null {
    return document.getElementById('knowledge-challenge');
  }

  text(id: string, value: string): void {
    const element = document.getElementById(id);

    if (element) element.textContent = value;
  }

  disabled(id: string, value: boolean): void {
    const button = document.getElementById(id) as HTMLButtonElement | null;

    if (button) button.disabled = value;
  }

  screen(name: Screen): void {
    this.root()
      ?.querySelectorAll<HTMLElement>('[data-kc-screen]')
      .forEach(panel => {
        panel.hidden = panel.dataset.kcScreen !== name;
      });
  }

  private element(
    tag: string,
    className = '',
    text = '',
  ): HTMLElement {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text) element.textContent = text;

    return element;
  }

  private animate(elements: Element[]): void {
    if (
      this.reducedMotion.matches ||
      !this.root()?.closest('section.present') ||
      !elements.length
    ) {
      return;
    }

    gsap.killTweensOf(elements);

    gsap.fromTo(
      elements,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.4,
        stagger: 0.055,
        ease: 'power3.out',
        clearProps: 'opacity,transform',
      },
    );
  }

  question(engine: QuizEngine): void {
    const question = engine.current;

    const container = document.getElementById('quiz-options');

    if (!question || !container) return;

    this.screen('game');

    this.text(
      'quiz-counter',
      `QUESTION ${engine.index + 1} / ${engine.questions.length}`,
    );

    this.text('quiz-question', question.text);

    this.text('kc-topic', TOPIC_NAMES[question.topic]);

    this.text(
      'kc-difficulty-label',
      DIFFICULTY_NAMES[question.difficulty],
    );

    this.text('quiz-feedback', 'Выберите один вариант ответа.');

    this.text(
      'quiz-next',
      engine.index === engine.questions.length - 1
        ? 'Результаты →'
        : 'Следующий вопрос →',
    );

    this.disabled('quiz-next', true);

    gsap.killTweensOf(container.children);

    container.replaceChildren();

    question.options.forEach((option, index) => {
      const button = document.createElement('button');

      button.type = 'button';
      button.className = 'kc-option';
      button.dataset.quizAnswer = String(index);

      button.append(
        this.element('span', 'kc-letter', 'ABCD'[index]),
        this.element('span', 'kc-option-text', option),
      );

      container.append(button);
    });

    this.hud(engine);

    this.animate(Array.from(container.children));
  }

  hud(engine: QuizEngine): void {
    this.text('quiz-score', `${engine.points} XP`);

    this.text(
      'kc-correct-count',
      `${engine.correct} / ${engine.answers.length}`,
    );

    this.text(
      'kc-time',
      engine.config.mode === 'challenge'
        ? `${Math.ceil(engine.remaining)} сек`
        : QuizAnalytics.formatTime(engine.elapsed),
    );

    const progress = document.getElementById('quiz-progress-fill');

    if (progress) {
      progress.style.width = `${engine.progress}%`;
    }

    const timer = document.getElementById('kc-timer-fill');

    if (timer) {
      const fraction =
        engine.config.mode === 'challenge'
          ? engine.remaining / QuizEngine.TIME_LIMIT
          : 1;

      timer.style.width = `${fraction * 100}%`;

      timer.classList.toggle(
        'is-low',
        engine.config.mode === 'challenge' &&
        engine.remaining <= 5,
      );
    }
  }

  answer(
    engine: QuizEngine,
    record: AnswerRecord,
  ): void {
    this.root()
      ?.querySelectorAll<HTMLButtonElement>('[data-quiz-answer]')
      .forEach(button => {
        const index = Number(button.dataset.quizAnswer);

        button.disabled = true;

        button.classList.toggle(
          'is-correct',
          index === record.question.correct,
        );

        button.classList.toggle(
          'is-wrong',
          index === record.selected && !record.correct,
        );
      });

    const prefix = record.correct
      ? `Верно! +${record.points} XP. `
      : record.selected === null
        ? 'Время вышло. '
        : 'Не совсем. ';

    this.text(
      'quiz-feedback',
      prefix + record.question.explanation,
    );

    this.disabled('quiz-next', false);

    this.hud(engine);
  }

  results(
    result: QuizResult,
    achievements: Achievement[],
    best: number,
  ): void {
    this.screen('results');

    this.text('kc-result-percent', `${result.accuracy}%`);

    this.text(
      'kc-result-correct',
      `${result.correct}/${result.total}`,
    );

    this.text('kc-result-points', `${result.points} XP`);

    this.text(
      'kc-result-time',
      QuizAnalytics.formatTime(result.seconds),
    );

    this.text('kc-result-streak', String(result.bestStreak));

    this.text('kc-result-best', `${best} XP`);

    const ring = document.getElementById('kc-result-ring');

    ring?.style.setProperty(
      '--result-angle',
      `${result.accuracy * 3.6}deg`,
    );

    const topics = document.getElementById('kc-result-topics');

    if (topics) {
      topics.replaceChildren();

      for (const topic of result.topics) {
        const row = this.element('div', 'kc-topic-result');

        const header = this.element('div', 'kc-topic-header');

        header.append(
          this.element('span', '', TOPIC_NAMES[topic.topic]),
          this.element(
            'strong',
            '',
            topic.total
              ? `${topic.correct}/${topic.total} · ${topic.accuracy}%`
              : 'Не проверялась',
          ),
        );

        const track = this.element('div', 'kc-topic-track');

        const fill = this.element('div', 'kc-topic-fill');

        fill.dataset.topic = topic.topic;
        fill.style.width = `${topic.accuracy}%`;

        track.append(fill);
        row.append(header, track);
        topics.append(row);
      }
    }

    const badges = document.getElementById('kc-achievements');

    if (badges) {
      badges.replaceChildren();

      for (const achievement of achievements) {
        const badge = this.element('div', 'kc-achievement');

        badge.append(
          this.element('span', 'kc-achievement-icon', achievement.icon),
          this.element('strong', '', achievement.title),
        );

        badge.title = achievement.description;

        badges.append(badge);
      }
    }

    this.text(
      'kc-result-message',
      result.accuracy === 100
        ? 'Все ответы правильные!'
        : result.accuracy >= 80
          ? 'Хорошее понимание материала.'
          : 'Изучите объяснения и попробуйте ещё раз.',
    );

    this.disabled(
      'kc-review',
      result.correct === result.total,
    );

    const panel = this.root()
      ?.querySelector('[data-kc-screen="results"]');

    if (panel) {
      this.animate(
        Array.from(
          panel.querySelectorAll(
            '.kc-result-card, .kc-achievement, .kc-topic-result',
          ),
        ),
      );
    }
  }

  review(result: QuizResult, index: number): void {
    const errors = result.answers.filter(
      answer => !answer.correct,
    );

    const record = errors[index];

    if (!record) return;

    this.screen('review');

    this.text(
      'kc-review-counter',
      `REVIEW ${index + 1} / ${errors.length}`,
    );

    this.text('kc-review-question', record.question.text);

    this.text(
      'kc-review-selected',
      record.selected === null
        ? 'Ответ не выбран'
        : record.question.options[record.selected],
    );

    this.text(
      'kc-review-correct',
      record.question.options[record.question.correct],
    );

    this.text(
      'kc-review-explanation',
      record.question.explanation,
    );

    this.disabled('kc-review-prev', index === 0);

    this.disabled(
      'kc-review-next',
      index === errors.length - 1,
    );
  }

  destroy(): void {
    const root = this.root();

    if (root) {
      gsap.killTweensOf(root.querySelectorAll('*'));
    }
  }
}
