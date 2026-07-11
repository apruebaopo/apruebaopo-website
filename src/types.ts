export interface ExamCatalogEntry {
  id: string;
  year: string;
  modelo: string;
  title: string;
  subtitle: string;
  keyType: string;
  questionCount: number;
  file: string;
}

export interface ExamQuestion {
  id: string;
  number: number;
  part: string;
  topic: string;
  text: string;
  options: Record<string, string>;
  correctLetter: string;
  correctAnswer: string;
  explanation: string;
}

export interface ExamData {
  id: string;
  year: string;
  modelo: string;
  title: string;
  subtitle: string;
  keyType: string;
  questionCount: number;
  scoring: {
    correct: number;
    incorrect: number;
    blank: number;
    description: string;
  };
  questions: ExamQuestion[];
}

export interface WaitlistPayload {
  email: string;
  oposicion: string;
  consent: boolean;
  examId?: string;
  score?: number;
  correctCount?: number;
  questionsCompleted?: number;
  source?: string;
  website?: string;
}

export interface ExamResults {
  correct: number;
  incorrect: number;
  blank: number;
  score: number;
  byPart: Record<string, { correct: number; incorrect: number; blank: number }>;
  wrongQuestions: Array<{
    question: ExamQuestion;
    selected: string | null;
  }>;
}
