
import type {
  Achievement,
  QuizResult,
  QuizConfig,
} from './types';

export class AchievementSystem {
  static evaluate(result: QuizResult): Achievement[] {
    const achievements: Achievement[] = [];

    if (result.total > 0) {
      achievements.push({
        title: 'Исследователь',
        description: 'Викторина завершена',
        icon: '◈',
      });
    }

    if (result.accuracy >= 80) {
      achievements.push({
        title: 'Точный ответ',
        description: 'Не менее 80% правильных ответов',
        icon: '◎',
      });
    }

    if (result.total > 0 && result.accuracy === 100) {
      achievements.push({
        title: 'Мастер социологии',
        description: 'Все ответы правильные',
        icon: '♛',
      });
    }

    if (result.bestStreak >= 5) {
      achievements.push({
        title: 'Серия знаний',
        description: 'Пять правильных ответов подряд',
        icon: 'ϟ',
      });
    }

    const expertCorrect = result.answers.filter(
      answer =>
        answer.correct &&
        answer.question.difficulty === 'expert',
    ).length;

    if (expertCorrect >= 3) {
      achievements.push({
        title: 'Аналитик',
        description: 'Три экспертных ответа',
        icon: '◇',
      });
    }

    if (
      result.topics.every(
        topic => topic.total > 0 && topic.accuracy >= 80,
      )
    ) {
      achievements.push({
        title: 'Универсал',
        description: 'Знания по всем трём темам',
        icon: '✦',
      });
    }

    return achievements;
  }

  private static key(
    config: QuizConfig,
    total: number,
  ): string {
    return [
      'social-matrix-quiz-v2',
      config.mode,
      config.difficulty,
      total,
    ].join(':');
  }

  static getBest(
    config: QuizConfig,
    total: number,
  ): number {
    try {
      const value = Number(
        localStorage.getItem(this.key(config, total)) ?? 0,
      );

      return Number.isFinite(value) && value >= 0
        ? value
        : 0;
    } catch {
      return 0;
    }
  }

  static saveBest(
    config: QuizConfig,
    result: QuizResult,
  ): number {
    const best = Math.max(
      this.getBest(config, result.total),
      result.points,
    );

    try {
      localStorage.setItem(
        this.key(config, result.total),
        String(best),
      );
    } catch {
      // Storage may be unavailable.
    }

    return best;
  }
}
