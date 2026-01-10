'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { evaluations } from '@/lib/api';

interface QuestionEvaluation {
  questionIndex: number;
  question: string;
  answer: string;
  score: number;
  feedback: string;
}

interface EvaluationScores {
  communication: number;
  technicalDepth: number;
  clarity: number;
  overall: number;
}

interface TranscriptEntry {
  role: string;
  content: string;
  timestamp: number;
}

interface EvaluationData {
  evaluation: {
    id: string;
    questionEvaluations: QuestionEvaluation[];
    overallSummary: string;
    scores: EvaluationScores;
    createdAt: string;
  };
  interview: {
    id: string;
    videoUrl: string | null;
    transcript: TranscriptEntry[];
    startedAt: string;
    completedAt: string;
  };
}

export default function EvaluationPage() {
  const params = useParams();
  const router = useRouter();
  const interviewId = params.id as string;

  const [data, setData] = useState<EvaluationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'summary' | 'questions' | 'transcript'>('summary');

  useEffect(() => {
    loadEvaluation();
  }, [interviewId]);

  async function loadEvaluation() {
    try {
      const res = await evaluations.get(interviewId);
      setData(res.data);
    } catch (err) {
      setError('Failed to load evaluation. It may not be ready yet.');
    } finally {
      setLoading(false);
    }
  }

  const ScoreCard = ({ label, score, maxScore = 10 }: { label: string; score: number; maxScore?: number }) => {
    const percentage = (score / maxScore) * 100;
    const getColor = (pct: number) => {
      if (pct >= 80) return 'text-green-600 dark:text-green-400';
      if (pct >= 60) return 'text-yellow-600 dark:text-yellow-400';
      return 'text-red-600 dark:text-red-400';
    };

    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow">
        <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">{label}</div>
        <div className={`text-3xl font-bold ${getColor(percentage)}`}>
          {score.toFixed(1)}
        </div>
        <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full mt-2 overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-all"
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-gray-500">Loading evaluation...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Evaluation Not Found</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            {error || 'The evaluation may still be processing. Please check back later.'}
          </p>
          <button
            onClick={() => router.push('/dashboard')}
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const { evaluation, interview } = data;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <button
              onClick={() => router.push('/dashboard')}
              className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white mr-4"
            >
              ← Back
            </button>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              Interview Evaluation
            </h1>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {interview.videoUrl && (
            <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
              <video
                controls
                className="w-full aspect-video bg-black"
                src={interview.videoUrl}
              />
            </div>
          )}
          <div className={interview.videoUrl ? '' : 'lg:col-span-3'}>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
              <ScoreCard label="Overall" score={evaluation.scores.overall} />
              <ScoreCard label="Communication" score={evaluation.scores.communication} />
              <ScoreCard label="Technical Depth" score={evaluation.scores.technicalDepth} />
              <ScoreCard label="Clarity" score={evaluation.scores.clarity} />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
          <div className="border-b border-gray-200 dark:border-gray-700">
            <nav className="flex">
              {(['summary', 'questions', 'transcript'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-6 py-4 text-sm font-medium capitalize ${
                    activeTab === tab
                      ? 'border-b-2 border-blue-600 text-blue-600'
                      : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </nav>
          </div>

          <div className="p-6">
            {activeTab === 'summary' && (
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  Overall Summary
                </h2>
                <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                  {evaluation.overallSummary}
                </p>
              </div>
            )}

            {activeTab === 'questions' && (
              <div className="space-y-6">
                {evaluation.questionEvaluations.map((qa, index) => (
                  <div key={index} className="border-b border-gray-200 dark:border-gray-700 pb-6 last:border-0">
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-medium text-gray-900 dark:text-white">
                        Question {index + 1}
                      </h3>
                      <span className={`px-2 py-1 rounded text-sm font-medium ${
                        qa.score >= 8 ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                        qa.score >= 6 ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' :
                        'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {qa.score}/10
                      </span>
                    </div>
                    <p className="text-gray-600 dark:text-gray-400 mb-2 italic">
                      {qa.question}
                    </p>
                    <div className="bg-gray-50 dark:bg-gray-900 rounded p-3 mb-3">
                      <p className="text-sm text-gray-700 dark:text-gray-300">
                        <span className="font-medium">Your answer:</span> {qa.answer}
                      </p>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      <span className="font-medium">Feedback:</span> {qa.feedback}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'transcript' && (
              <div className="space-y-4">
                {interview.transcript.map((entry, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-lg ${
                      entry.role === 'assistant'
                        ? 'bg-blue-50 dark:bg-blue-900/20'
                        : 'bg-gray-50 dark:bg-gray-900'
                    }`}
                  >
                    <div className="text-xs text-gray-500 mb-1">
                      {entry.role === 'assistant' ? 'AI Interviewer' : 'You'}
                    </div>
                    <p className="text-gray-700 dark:text-gray-300">{entry.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
