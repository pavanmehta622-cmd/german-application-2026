/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Verb {
  german: string;
  english: string;
}

export interface PracticeSession {
  totalVerbs: number;
  completedVerbs: number;
  score: number;
  mistakes: number;
  startTime: number;
}

export interface UserStats {
  bestStreak: number;
  totalXP: number;
  completedSessions: number;
  savedMistakes: string[]; // German verbs that were missed
  lastSessionDate?: string; // YYYY-MM-DD
  currentStreakDays: number;
  achievements: string[];
  sessionHistory: { date: string; score: number; accuracy: number }[];
}
