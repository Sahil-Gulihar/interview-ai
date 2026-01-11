export type UserRole = 'user' | 'admin';

export type InterviewStatus = 'pending' | 'in_progress' | 'completed' | 'evaluated';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface Job {
  id: string;
  userId: string;
  title: string;
  description: string;
  interviewPrompt: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TranscriptEntry {
  role: 'assistant' | 'user';
  content: string;
  timestamp: number;
}

export interface Interview {
  id: string;
  jobId: string;
  userId: string;
  status: InterviewStatus;
  videoUrl: string | null;
  transcript: TranscriptEntry[];
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface QuestionEvaluation {
  questionIndex: number;
  question: string;
  answer: string;
  score: number;
  feedback: string;
}

export interface EvaluationScores {
  communication: number;
  technicalDepth: number;
  clarity: number;
  problemSolving: number;
  confidence: number;
  overall: number;
}

export interface Evaluation {
  id: string;
  interviewId: string;
  questionEvaluations: QuestionEvaluation[];
  overallSummary: string;
  scores: EvaluationScores;
  createdAt: Date;
}

export interface LiveFeedback {
  communication: number;
  technicalDepth: number;
  clarity: number;
  problemSolving: number;
  confidence: number;
  trend: 'up' | 'down' | 'stable';
}

export interface CreateJobRequest {
  title: string;
  description: string;
  interviewPrompt: string;
}

export interface StartInterviewRequest {
  jobId: string;
}

export interface CompleteInterviewRequest {
  transcript: TranscriptEntry[];
  videoUrl?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface SessionResponse {
  user: User | null;
}

export interface RealtimeSessionResponse {
  clientSecret: {
    value: string;
    expiresAt: number;
  };
  sessionConfig: {
    model: string;
    voice: string;
  };
}

export interface PresignedUrlResponse {
  uploadUrl: string;
  fileUrl: string;
  key: string;
}
