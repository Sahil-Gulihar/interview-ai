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
  problemSolving: number;
  confidence: number;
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
      if (pct >= 80) return 'text-green-600';
      if (pct >= 60) return 'text-yellow-600';
      return 'text-red-600';
    };

    return (
      <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
        <div className="text-sm text-gray-500 mb-1 font-medium">{label}</div>
        <div className={`text-3xl font-bold ${getColor(percentage)}`}>
          {score.toFixed(1)}
        </div>
        <div className="h-2 bg-gray-100 rounded-full mt-3 overflow-hidden">
          <div
            className="h-full bg-indigo-600 transition-all rounded-full"
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500 animate-pulse">Loading evaluation...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Evaluation Not Found</h1>
          <p className="text-gray-500 mb-6">
            {error || 'The evaluation may still be processing. Please check back later.'}
          </p>
          <button
            onClick={() => router.push('/dashboard')}
            className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 shadow-sm shadow-indigo-200 transition-all font-medium"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const { evaluation, interview } = data;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <button
              onClick={() => router.push('/dashboard')}
              className="group flex items-center text-gray-500 hover:text-gray-900 mr-4 transition-colors"
            >
              <div className="p-1 rounded-md group-hover:bg-gray-100 mr-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </div>
              <span className="font-medium text-sm">Back</span>
            </button>
            <h1 className="text-xl font-bold text-gray-900">
              Interview Evaluation
            </h1>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {interview.videoUrl && (
            <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <video
                controls
                className="w-full aspect-video bg-black"
                src={interview.videoUrl}
              />
            </div>
          )}
          <div className={interview.videoUrl ? '' : 'lg:col-span-3'}>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
              <ScoreCard label="Overall" score={evaluation.scores.overall} maxScore={100} />
              <ScoreCard label="Communication" score={evaluation.scores.communication} maxScore={100} />
              <ScoreCard label="Technical Depth" score={evaluation.scores.technicalDepth} maxScore={100} />
              <ScoreCard label="Clarity" score={evaluation.scores.clarity} maxScore={100} />
              {evaluation.scores.problemSolving !== undefined && (
                <ScoreCard label="Problem Solving" score={evaluation.scores.problemSolving} maxScore={100} />
              )}
              {evaluation.scores.confidence !== undefined && (
                <ScoreCard label="Confidence" score={evaluation.scores.confidence} maxScore={100} />
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
          <div className="border-b border-gray-200">
            <nav className="flex px-4 pt-2">
              {(['summary', 'questions', 'transcript'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-6 py-4 text-sm font-medium capitalize border-b-2 transition-colors ${
                    activeTab === tab
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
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
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  Overall Summary
                </h2>
                <div className="prose prose-indigo max-w-none text-gray-600 leading-relaxed whitespace-pre-wrap">
                  {evaluation.overallSummary}
                </div>
              </div>
            )}

            {activeTab === 'questions' && (
              <div className="space-y-6">
                {evaluation.questionEvaluations.map((qa, index) => (
                  <div key={index} className="border-b border-gray-100 pb-6 last:border-0">
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="font-medium text-gray-900 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs text-gray-500">
                          {index + 1}
                        </span>
                        Question
                      </h3>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        qa.score >= 8 ? 'bg-green-50 text-green-700 border border-green-200' :
                        qa.score >= 6 ? 'bg-yellow-50 text-yellow-700 border border-yellow-200' :
                        'bg-red-50 text-red-700 border border-red-200'
                      }`}>
                        {qa.score}/10
                      </span>
                    </div>
                    <p className="text-gray-800 mb-3 font-medium">
                      {qa.question}
                    </p>
                    <div className="bg-gray-50 rounded-xl p-4 mb-4 border border-gray-100">
                      <p className="text-sm text-gray-700">
                        <span className="font-semibold text-gray-900 block mb-1">Your answer:</span> {qa.answer}
                      </p>
                    </div>
                    <div className="flex gap-2 text-sm text-gray-600 bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
                      <span className="font-semibold text-indigo-900 text-nowrap">Feedback:</span>
                      <span>{qa.feedback}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'transcript' && (
              <div className="space-y-4">
                {interview.transcript.map((entry, index) => (
                  <div
                    key={index}
                    className={`p-4 rounded-xl max-w-[90%] ${
                      entry.role === 'assistant'
                        ? 'bg-indigo-50 text-indigo-900 mr-auto rounded-tl-none'
                        : 'bg-gray-100 text-gray-900 ml-auto rounded-tr-none'
                    }`}
                  >
                    <div className="text-xs font-semibold mb-1 opacity-75">
                      {entry.role === 'assistant' ? 'AI Interviewer' : 'You'}
                    </div>
                    <p className="leading-relaxed">{entry.content}</p>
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
