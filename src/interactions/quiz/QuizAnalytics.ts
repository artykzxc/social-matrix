
import type {
  AnswerRecord,
  QuizResult,
  Topic,
  TopicResult,
} from './types';

const TOPICS: Topic[] = [
  'groups',
  'networks',
  'organizations',
];

export class QuizAnalytics {
  static calculate(
    answers: AnswerRecord[],
  ): QuizResult {
    const total = answers.length;

    const correct = answers.filter(
      answer => answer.correct,
    ).length;

    let streak = 0;
    let bestStreak = 0;

    for (const answer of answers) {
      streak = answer.correct ? streak + 1 : 0;

      bestStreak = Math.max(bestStreak, streak);
    }

    const topics: TopicResult[] = TOPICS.map(topic => {
      const records = answers.filter(
        answer => answer.question.topic === topic,
      );

      const right = records.filter(
        answer => answer.correct,
      ).length;

      return {
        topic,
        total: records.length,
        correct: right,
        accuracy: records.length
          ? Math.round(right / records.length * 100)
          : 0,
      };
    });

    return {
      total,
      correct,

      accuracy: total
        ? Math.round(correct / total * 100)
        : 0,

      points: answers.reduce(
        (sum, answer) => sum + answer.points,
        0,
      ),

      seconds: answers.reduce(
        (sum, answer) => sum + answer.seconds,
        0,
      ),

      bestStreak,
      topics,
      answers: [...answers],
    };
  }

  static formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60);

    const remainder = Math.floor(seconds % 60);

    return (
      String(minutes).padStart(2, '0') +
      ':' +
      String(remainder).padStart(2, '0')
    );
  }
}
