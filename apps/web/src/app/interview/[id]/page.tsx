'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { realtime, interviews, upload } from '@/lib/api';

interface LiveFeedback {
  communication: number;
  technicalDepth: number;
  clarity: number;
  trend: 'up' | 'down' | 'stable';
}

interface TranscriptEntry {
  role: 'assistant' | 'user';
  content: string;
  timestamp: number;
}

export default function InterviewPage() {
  const params = useParams();
  const router = useRouter();
  const interviewId = params.id as string;

  const [status, setStatus] = useState<'loading' | 'ready' | 'connecting' | 'active' | 'ending' | 'complete'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<LiveFeedback | null>(null);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [questionCount, setQuestionCount] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);

  const setupMediaStream = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      const recorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp9,opus',
      });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      setStatus('ready');
    } catch (err) {
      console.error('Failed to get media stream:', err);
      setError('Failed to access camera and microphone. Please grant permissions.');
    }
  }, []);

  useEffect(() => {
    setupMediaStream();

    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
      }
    };
  }, [setupMediaStream]);

  const startInterview = async () => {
    setStatus('connecting');
    setError(null);

    try {
      const sessionRes = await realtime.createSession(interviewId);
      const { clientSecret } = sessionRes.data;

      const pc = new RTCPeerConnection();
      peerConnectionRef.current = pc;

      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      pc.ontrack = (e) => {
        audioEl.srcObject = e.streams[0];
      };

      if (mediaStreamRef.current) {
        const audioTrack = mediaStreamRef.current.getAudioTracks()[0];
        if (audioTrack) {
          pc.addTrack(audioTrack);
        }
      }

      const dc = pc.createDataChannel('oai-events');
      dataChannelRef.current = dc;

      dc.onmessage = (e) => {
        try {
          const event = JSON.parse(e.data);
          handleRealtimeEvent(event);
        } catch (err) {
          console.error('Failed to parse realtime event:', err);
        }
      };

      dc.onopen = () => {
        console.log('Data channel opened');
        dc.send(JSON.stringify({
          type: 'response.create',
          response: {
            modalities: ['text', 'audio'],
          },
        }));
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sdpResponse = await fetch(
        `https://api.openai.com/v1/realtime?model=gpt-4o-mini-realtime-preview-2024-12-17`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${clientSecret.value}`,
            'Content-Type': 'application/sdp',
          },
          body: offer.sdp,
        }
      );

      if (!sdpResponse.ok) {
        throw new Error('Failed to establish WebRTC connection');
      }

      const answerSdp = await sdpResponse.text();
      await pc.setRemoteDescription({
        type: 'answer',
        sdp: answerSdp,
      });

      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.start(1000);
      }

      setStatus('active');
    } catch (err) {
      console.error('Failed to start interview:', err);
      setError('Failed to connect to AI interviewer. Please try again.');
      setStatus('ready');
    }
  };

  const handleRealtimeEvent = (event: any) => {
    switch (event.type) {
      case 'response.audio_transcript.done':
        if (event.transcript) {
          setTranscript((prev) => [
            ...prev,
            {
              role: 'assistant',
              content: event.transcript,
              timestamp: Date.now(),
            },
          ]);
          if (event.transcript.includes('?')) {
            setQuestionCount((prev) => prev + 1);
          }
        }
        break;

      case 'conversation.item.input_audio_transcription.completed':
        if (event.transcript) {
          setTranscript((prev) => [
            ...prev,
            {
              role: 'user',
              content: event.transcript,
              timestamp: Date.now(),
            },
          ]);
        }
        break;

      case 'response.function_call_arguments.done':
        if (event.name === 'provide_feedback') {
          try {
            const args = JSON.parse(event.arguments);
            setFeedback({
              communication: args.communication,
              technicalDepth: args.technicalDepth,
              clarity: args.clarity,
              trend: args.trend,
            });
          } catch (err) {
            console.error('Failed to parse feedback:', err);
          }
        }
        break;

      case 'response.done':
        if (event.response?.status === 'completed' && questionCount >= 5) {
          endInterview();
        }
        break;

      default:
        break;
    }
  };

  const endInterview = async () => {
    setStatus('ending');

    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }

    await new Promise((resolve) => setTimeout(resolve, 500));

    let videoUrl: string | undefined;

    if (recordedChunksRef.current.length > 0) {
      try {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const presignRes = await upload.getPresignedUrl('video/webm', interviewId);
        const { uploadUrl, fileUrl } = presignRes.data;

        await fetch(uploadUrl, {
          method: 'PUT',
          body: blob,
          headers: {
            'Content-Type': 'video/webm',
          },
        });

        videoUrl = fileUrl;
      } catch (err) {
        console.error('Failed to upload video:', err);
      }
    }

    try {
      await interviews.complete(interviewId, {
        transcript,
        videoUrl,
      });
    } catch (err) {
      console.error('Failed to complete interview:', err);
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
    }

    setStatus('complete');
  };

  const handleEndInterview = () => {
    if (confirm('Are you sure you want to end the interview?')) {
      endInterview();
    }
  };

  const FeedbackBar = ({ label, value, maxValue = 10 }: { label: string; value: number; maxValue?: number }) => {
    const percentage = (value / maxValue) * 100;
    return (
      <div className="space-y-1">
        <div className="flex justify-between text-sm">
          <span className="text-gray-600 dark:text-gray-400">{label}</span>
          <span className="text-gray-900 dark:text-white font-medium">{value}/{maxValue}</span>
        </div>
        <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    );
  };

  const TrendIcon = ({ trend }: { trend: 'up' | 'down' | 'stable' }) => {
    if (trend === 'up') return <span className="text-green-500">↑</span>;
    if (trend === 'down') return <span className="text-red-500">↓</span>;
    return <span className="text-gray-500">→</span>;
  };

  if (status === 'complete') {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Interview Complete</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            Your interview has been submitted for evaluation. You will receive an email when your results are ready.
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

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-xl font-bold">AI Interview</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-400">
              Question {Math.min(questionCount, 5)} of 5
            </span>
            {status === 'active' && (
              <button
                onClick={handleEndInterview}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm"
              >
                End Interview
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-900/50 border border-red-700 text-red-200 p-4 rounded-lg mb-6">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-gray-800 rounded-lg overflow-hidden">
              <div className="aspect-video bg-black relative">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
                {status === 'loading' && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                    <div className="text-gray-400">Setting up camera...</div>
                  </div>
                )}
              </div>
            </div>

            {status === 'ready' && (
              <div className="text-center">
                <button
                  onClick={startInterview}
                  className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 text-lg font-medium"
                >
                  Start Interview
                </button>
                <p className="text-gray-400 text-sm mt-2">
                  Click to connect with the AI interviewer
                </p>
              </div>
            )}

            {status === 'connecting' && (
              <div className="text-center text-gray-400">
                Connecting to AI interviewer...
              </div>
            )}

            {status === 'ending' && (
              <div className="text-center text-gray-400">
                Saving your interview...
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="bg-gray-800 rounded-lg p-4">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3zm-1 14.93A7.001 7.001 0 0 1 5 10a1 1 0 1 1 2 0 5 5 0 0 0 10 0 1 1 0 1 1 2 0 7.001 7.001 0 0 1-6 6.93V20h3a1 1 0 1 1 0 2H8a1 1 0 1 1 0-2h3v-3.07z"/>
                  </svg>
                </div>
                <div>
                  <h3 className="font-medium">AI Interviewer</h3>
                  <p className="text-sm text-gray-400">
                    {status === 'active' ? 'Speaking...' : 'Waiting...'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="font-medium mb-4 flex items-center justify-between">
                Live Feedback
                {feedback && <TrendIcon trend={feedback.trend} />}
              </h3>
              {feedback ? (
                <div className="space-y-4">
                  <FeedbackBar label="Communication" value={feedback.communication} />
                  <FeedbackBar label="Technical Depth" value={feedback.technicalDepth} />
                  <FeedbackBar label="Clarity" value={feedback.clarity} />
                </div>
              ) : (
                <p className="text-gray-400 text-sm">
                  Feedback will appear after your first response
                </p>
              )}
            </div>

            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="font-medium mb-4">Tips</h3>
              <ul className="text-sm text-gray-400 space-y-2">
                <li>• Speak clearly and at a moderate pace</li>
                <li>• Take a moment to think before answering</li>
                <li>• Provide specific examples when possible</li>
                <li>• Stay focused on the question asked</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
