import OpenAI from 'openai';
import { env } from '../env.js';

export const openai = new OpenAI({
  apiKey: env.OPENAI_API_KEY,
});

const REALTIME_MODEL = 'gpt-4o-mini-realtime-preview-2024-12-17';

export async function createRealtimeSession(interviewPrompt: string, jobDescription: string) {
  const systemPrompt = `You are an AI interviewer conducting a mock interview. Your task is to ask exactly 5 questions based on the job description and interview guidelines provided.

Job Description:
${jobDescription}

Interview Guidelines:
${interviewPrompt}

Instructions:
1. Start by greeting the candidate and briefly introducing yourself
2. Ask exactly 5 questions, one at a time
3. Wait for the candidate to finish their response before asking the next question
4. IMPORTANT: After EVERY candidate response, you MUST immediately call the provide_feedback function with scores (1-100) for communication, technicalDepth, clarity, problemSolving, confidence, and trend. Do this BEFORE asking your next question.
5. After the 5th question and response, call provide_feedback one final time, thank the candidate, and conclude the interview
6. Keep your questions clear and concise
7. Be professional but friendly

CRITICAL: You MUST call provide_feedback after every single candidate response. Never skip this step. The scores should reflect your real-time assessment of their answer.`;

  const response = await fetch('https://api.openai.com/v1/realtime/sessions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: REALTIME_MODEL,
      voice: 'alloy',
      instructions: systemPrompt,
      tools: [
        {
          type: 'function',
          name: 'provide_feedback',
          description: 'Provide real-time feedback signals after each candidate response. Call this after the candidate finishes answering each question.',
          parameters: {
            type: 'object',
            properties: {
              communication: {
                type: 'number',
                description: 'Score from 1-100 for communication skills (clarity, articulation, how well they express ideas)',
              },
              technicalDepth: {
                type: 'number',
                description: 'Score from 1-100 for technical depth and accuracy of the response',
              },
              clarity: {
                type: 'number',
                description: 'Score from 1-100 for clarity and brevity of the response',
              },
              problemSolving: {
                type: 'number',
                description: 'Score from 1-100 for problem-solving approach and analytical thinking',
              },
              confidence: {
                type: 'number',
                description: 'Score from 1-100 for confidence level and composure during the response',
              },
              trend: {
                type: 'string',
                enum: ['up', 'down', 'stable'],
                description: 'Overall trend compared to previous responses',
              },
            },
            required: ['communication', 'technicalDepth', 'clarity', 'problemSolving', 'confidence', 'trend'],
          },
        },
      ],
      tool_choice: 'auto',
      input_audio_transcription: {
        model: 'whisper-1',
      },
      turn_detection: {
        type: 'server_vad',
        threshold: 0.5,
        prefix_padding_ms: 300,
        silence_duration_ms: 800,
      },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create realtime session: ${error}`);
  }

  const data = await response.json();
  return data;
}

export async function evaluateInterview(
  transcript: Array<{ role: string; content: string; timestamp: number }>,
  jobDescription: string
) {
  const questions: Array<{ question: string; answer: string }> = [];
  let currentQuestion = '';

  for (const entry of transcript) {
    if (entry.role === 'assistant' && entry.content.includes('?')) {
      currentQuestion = entry.content;
    } else if (entry.role === 'user' && currentQuestion) {
      questions.push({ question: currentQuestion, answer: entry.content });
      currentQuestion = '';
    }
  }

  const questionEvaluations = await Promise.all(
    questions.map(async (qa, index) => {
      const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are evaluating a candidate's interview response. The job description is:
${jobDescription}

Provide a score from 1-10 and brief feedback for the candidate's answer.`,
          },
          {
            role: 'user',
            content: `Question: ${qa.question}\n\nAnswer: ${qa.answer}`,
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'evaluation',
            schema: {
              type: 'object',
              properties: {
                score: { type: 'number' },
                feedback: { type: 'string' },
              },
              required: ['score', 'feedback'],
            },
          },
        },
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      return {
        questionIndex: index,
        question: qa.question,
        answer: qa.answer,
        score: result.score,
        feedback: result.feedback,
      };
    })
  );

  const overallResponse = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are evaluating an entire interview performance. Provide an overall summary and scores. Score each metric from 1-100.`,
      },
      {
        role: 'user',
        content: `Interview transcript:\n${transcript.map((t) => `${t.role}: ${t.content}`).join('\n')}\n\nProvide overall evaluation with scores for communication, technicalDepth, clarity, problemSolving, confidence, and overall.`,
      },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'overall_evaluation',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            communication: { type: 'number' },
            technicalDepth: { type: 'number' },
            clarity: { type: 'number' },
            problemSolving: { type: 'number' },
            confidence: { type: 'number' },
            overall: { type: 'number' },
          },
          required: ['summary', 'communication', 'technicalDepth', 'clarity', 'problemSolving', 'confidence', 'overall'],
        },
      },
    },
  });

  const overallResult = JSON.parse(overallResponse.choices[0].message.content || '{}');

  return {
    questionEvaluations,
    overallSummary: overallResult.summary,
    scores: {
      communication: overallResult.communication,
      technicalDepth: overallResult.technicalDepth,
      clarity: overallResult.clarity,
      problemSolving: overallResult.problemSolving,
      confidence: overallResult.confidence,
      overall: overallResult.overall,
    },
  };
}
