
export type Topic = 'groups' | 'networks' | 'organizations';

export type Difficulty = 'basic' | 'advanced' | 'expert';

export type QuizMode = 'learning' | 'challenge';

export type DifficultyFilter = Difficulty | 'mixed';

export interface Question {
  id: string;
  topic: Topic;
  difficulty: Difficulty;
  text: string;
  options: string[];
  correct: number;
  explanation: string;
}

export interface QuizConfig {
  mode: QuizMode;
  difficulty: DifficultyFilter;
  count: number;
}

export interface AnswerRecord {
  question: Question;
  selected: number | null;
  correct: boolean;
  seconds: number;
  points: number;
}

export interface TopicResult {
  topic: Topic;
  total: number;
  correct: number;
  accuracy: number;
}

export interface QuizResult {
  total: number;
  correct: number;
  accuracy: number;
  points: number;
  seconds: number;
  bestStreak: number;
  topics: TopicResult[];
  answers: AnswerRecord[];
}

export interface Achievement {
  title: string;
  description: string;
  icon: string;
}

export const TOPIC_NAMES: Record<Topic, string> = {
  groups: 'Социальные группы',
  networks: 'Социальные сети',
  organizations: 'Формальные организации',
};

export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  basic: 'Базовый',
  advanced: 'Продвинутый',
  expert: 'Эксперт',
};
