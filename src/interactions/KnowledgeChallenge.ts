
import { gsap } from 'gsap';

interface Question {
  text: string;
  options: string[];
  correct: number;
  explanation: string;
}

const QUESTIONS: Question[] = [
  {
    text: 'Что характерно для первичной социальной группы?',
    options: [
      'Строгая административная иерархия',
      'Близкие личные отношения',
      'Обязательное юридическое оформление',
      'Отсутствие взаимодействия',
    ],
    correct: 1,
    explanation:
      'Первичные группы характеризуются близкими, ' +
      'личными и эмоционально значимыми отношениями.',
  },
  {
    text: 'Какую функцию могут выполнять слабые связи?',
    options: [
      'Полностью заменять близкие отношения',
      'Изолировать все социальные группы',
      'Соединять разные социальные круги',
      'Устранять социальные различия',
    ],
    correct: 2,
    explanation:
      'Слабые связи могут соединять разные сообщества ' +
      'и обеспечивать доступ к новой информации.',
  },
  {
    text: 'Что измеряет степенная центральность?',
    options: [
      'Количество прямых связей узла',
      'Возраст участника',
      'Уровень образования',
      'Эмоциональную близость всех участников',
    ],
    correct: 0,
    explanation:
      'Степенная центральность определяется количеством ' +
      'непосредственных связей участника сети.',
  },
  {
    text: 'Что отличает формальную организацию?',
    options: [
      'Отсутствие общей цели',
      'Только дружеские отношения',
      'Отсутствие распределения обязанностей',
      'Установленные правила, цели и роли',
    ],
    correct: 3,
    explanation:
      'Формальные организации имеют определённые цели, ' +
      'правила деятельности и распределение ролей.',
  },
  {
    text: 'Какая структура сочетает функциональное и проектное управление?',
    options: [
      'Первичная группа',
      'Матричная структура',
      'Неформальное сообщество',
      'Случайная социальная сеть',
    ],
    correct: 1,
    explanation:
      'Матричная структура сочетает функциональные ' +
      'подразделения с проектным управлением.',
  },
];

export class KnowledgeChallenge {
  private controller: AbortController | null = null;

  private index = 0;

  private score = 0;

  private answered = false;

  private finished = false;

  private readonly motionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  initialize(): void {
    this.destroy();

    this.controller = new AbortController();

    document.getElementById('quiz-next')
      ?.addEventListener('click', () => {
        this.next();
      }, {
        signal: this.controller.signal,
      });

    document.getElementById('quiz-restart')
      ?.addEventListener('click', () => {
        this.restart();
      }, {
        signal: this.controller.signal,
      });

    document.getElementById('quiz-options')
      ?.addEventListener('click', event => {

        if (!(event.target instanceof Element)) return;

        const button =
          event.target.closest<HTMLButtonElement>(
            '[data-quiz-answer]',
          );

        if (!button) return;

        this.answer(Number(button.dataset.quizAnswer));

      }, {
        signal: this.controller.signal,
      });

    this.restart();
  }

  private restart(): void {
    this.index = 0;

    this.score = 0;

    this.answered = false;

    this.finished = false;

    this.render();
  }

  private render(): void {
    const question = QUESTIONS[this.index];

    const options =
      document.getElementById('quiz-options');

    if (!options || !question) return;

    this.answered = false;

    this.setText(
      'quiz-counter',
      `QUESTION ${String(this.index + 1).padStart(2, '0')} / 05`,
    );

    this.setText(
      'quiz-score',
      `SCORE / ${String(this.score).padStart(2, '0')}`,
    );

    this.setText('quiz-question', question.text);

    this.setText(
      'quiz-feedback',
      'Выберите один вариант ответа.',
    );

    this.updateProgress();

    options.replaceChildren();

    question.options.forEach((option, index) => {
      const button = document.createElement('button');

      button.type = 'button';

      button.className = 'quiz-option';

      button.dataset.quizAnswer = String(index);

      const letter = document.createElement('span');

      letter.className = 'quiz-option-letter';

      letter.textContent = 'ABCD'[index];

      const text = document.createElement('span');

      text.textContent = option;

      button.append(letter, text);

      options.appendChild(button);
    });

    const next =
      document.getElementById('quiz-next') as
        HTMLButtonElement | null;

    if (next) {
      next.disabled = true;

      next.textContent =
        this.index === QUESTIONS.length - 1
          ? 'Показать результат →'
          : 'Следующий вопрос →';
    }

    this.animateOptions();
  }

  private answer(selected: number): void {
    if (this.answered || this.finished) return;

    const question = QUESTIONS[this.index];

    if (!Number.isInteger(selected) ||
        selected < 0 ||
        selected >= question.options.length) {
      return;
    }

    this.answered = true;

    const correct = selected === question.correct;

    if (correct) this.score++;

    document.querySelectorAll<HTMLButtonElement>(
      '[data-quiz-answer]',
    ).forEach(button => {

      const index = Number(button.dataset.quizAnswer);

      button.disabled = true;

      if (index === question.correct) {
        button.classList.add('is-correct');
      } else if (index === selected) {
        button.classList.add('is-wrong');
      }
    });

    this.setText(
      'quiz-feedback',
      (correct ? 'Верно! ' : 'Не совсем. ') +
      question.explanation,
    );

    this.setText(
      'quiz-score',
      `SCORE / ${String(this.score).padStart(2, '0')}`,
    );

    this.updateProgress();

    const next =
      document.getElementById('quiz-next') as
        HTMLButtonElement | null;

    if (next) next.disabled = false;
  }

  private next(): void {
    if (!this.answered || this.finished) return;

    if (this.index === QUESTIONS.length - 1) {
      this.showResult();
      return;
    }

    this.index++;

    this.render();
  }

  private showResult(): void {
    this.finished = true;

    this.setText('quiz-counter', 'CHALLENGE COMPLETE');

    this.setText('quiz-question', 'Результат исследования');

    const options =
      document.getElementById('quiz-options');

    if (options) {
      options.replaceChildren();

      const result = document.createElement('div');

      result.className = 'quiz-result';

      const score = document.createElement('strong');

      score.textContent =
        `${this.score} / ${QUESTIONS.length}`;

      result.appendChild(score);

      options.appendChild(result);

      if (!this.motionQuery.matches) {
        gsap.fromTo(
          result,
          { opacity: 0, scale: 0.9 },
          {
            opacity: 1,
            scale: 1,
            duration: 0.8,
            ease: 'power3.out',
          },
        );
      }
    }

    this.setText(
      'quiz-feedback',
      this.score === QUESTIONS.length
        ? 'Все ответы верны. Отличное понимание материала!'
        : 'Исследование завершено. Можно повторить тест.',
    );

    const next =
      document.getElementById('quiz-next') as
        HTMLButtonElement | null;

    if (next) next.disabled = true;
  }

  private updateProgress(): void {
    const fill =
      document.getElementById('quiz-progress-fill');

    const completed =
      this.index + (this.answered ? 1 : 0);

    if (fill) {
      fill.style.width =
        `${completed / QUESTIONS.length * 100}%`;
    }
  }

  private animateOptions(): void {
    if (this.motionQuery.matches) return;

    const slide = document.getElementById('quiz-options')
      ?.closest('section');

    if (!slide?.classList.contains('present')) return;

    gsap.fromTo(
      '#quiz-options .quiz-option',
      {
        opacity: 0,
        y: 12,
      },
      {
        opacity: 1,
        y: 0,
        duration: 0.45,
        stagger: 0.07,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      },
    );
  }

  private setText(id: string, value: string): void {
    const element = document.getElementById(id);

    if (element) {
      element.textContent = value;
    }
  }

  destroy(): void {
    this.controller?.abort();

    this.controller = null;

    gsap.killTweensOf(
      '#quiz-options .quiz-option, #quiz-options .quiz-result',
    );
  }
}
