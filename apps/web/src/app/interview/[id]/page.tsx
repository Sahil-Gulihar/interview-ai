'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { realtime, interviews, upload } from '@/lib/api';

interface LiveFeedback {
  communication: number;
  technicalDepth: number;
  clarity: number;
  problemSolving: number;
  confidence: number;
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
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const functionCallArgsRef = useRef<string>('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  // Track function calls by call_id -> function_name
  const functionCallsRef = useRef<Map<string, string>>(new Map());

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
          console.log('Recording chunk received:', e.data.size, 'bytes');
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        console.log('MediaRecorder stopped. Total chunks:', recordedChunksRef.current.length);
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
    functionCallArgsRef.current = ''; // Reset function call arguments
    functionCallsRef.current.clear(); // Reset function call tracking
    setFeedback(null); // Reset feedback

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
          // Log all events for debugging
          console.log('📨 Realtime event received:', event.type || 'unknown', event);
          handleRealtimeEvent(event);
        } catch (err) {
          console.error('Failed to parse realtime event:', err, 'Raw data:', e.data);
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
        console.log('Starting MediaRecorder...');
        mediaRecorderRef.current.start(1000);
        console.log('MediaRecorder started, state:', mediaRecorderRef.current.state);
      } else {
        console.error('MediaRecorder not initialized!');
      }

      setStatus('active');
    } catch (err) {
      console.error('Failed to start interview:', err);
      setError('Failed to connect to AI interviewer. Please try again.');
      setStatus('ready');
    }
  };

  const handleRealtimeEvent = (event: any) => {
    // Log all events for debugging
    if (event.type?.includes('function') || event.type?.includes('output_item')) {
      console.log('📨 Function/Output event:', event.type, event);
    }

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

      // Track function call items when they are added - this is where we get the function name
      case 'response.output_item.added':
        if (event.item?.type === 'function_call' && event.item?.call_id && event.item?.name) {
          console.log('📝 Function call started:', event.item.name, 'call_id:', event.item.call_id);
          functionCallsRef.current.set(event.item.call_id, event.item.name);
          // Reset accumulated arguments for this new function call
          functionCallArgsRef.current = '';
        }
        break;

      case 'response.function_call_arguments.delta':
        // The delta event only contains call_id, not the function name
        // We look up the function name from our tracking map
        const callIdDelta = event.call_id;
        const funcNameDelta = callIdDelta ? functionCallsRef.current.get(callIdDelta) : null;
        
        if (funcNameDelta === 'provide_feedback' && event.delta) {
          console.log('📥 Received function call delta:', event.delta);
          functionCallArgsRef.current += event.delta;
        }
        break;

      case 'response.function_call_arguments.done':
        // The done event only contains call_id, not the function name
        // We look up the function name from our tracking map
        const callIdDone = event.call_id;
        const funcNameDone = callIdDone ? functionCallsRef.current.get(callIdDone) : null;
        
        console.log('📦 Function call arguments done:', {
          call_id: callIdDone,
          name: funcNameDone,
          accumulated: functionCallArgsRef.current,
          eventArgs: event.arguments,
        });
        
        if (funcNameDone === 'provide_feedback') {
          try {
            // Use accumulated arguments or event.arguments
            // The done event should have the complete arguments string
            const argsString = functionCallArgsRef.current || event.arguments || '{}';
            
            console.log('🔍 Parsing arguments string:', argsString);
            
            if (!argsString || argsString.trim() === '') {
              console.warn('⚠️ Empty function call arguments for provide_feedback');
              functionCallArgsRef.current = '';
              // Clean up tracking
              if (callIdDone) functionCallsRef.current.delete(callIdDone);
              break;
            }
            
            const args = typeof argsString === 'string' ? JSON.parse(argsString) : argsString;
            console.log('✅ Parsed arguments:', args);
            
            // Validate and set feedback with proper defaults
            const newFeedback: LiveFeedback = {
              communication: typeof args.communication === 'number' ? Math.max(0, Math.min(100, args.communication)) : 50,
              technicalDepth: typeof args.technicalDepth === 'number' ? Math.max(0, Math.min(100, args.technicalDepth)) : 50,
              clarity: typeof args.clarity === 'number' ? Math.max(0, Math.min(100, args.clarity)) : 50,
              problemSolving: typeof args.problemSolving === 'number' ? Math.max(0, Math.min(100, args.problemSolving)) : 50,
              confidence: typeof args.confidence === 'number' ? Math.max(0, Math.min(100, args.confidence)) : 50,
              trend: args.trend === 'up' || args.trend === 'down' || args.trend === 'stable' ? args.trend : 'stable',
            };
            
            console.log('🎯 Updating live feedback:', newFeedback);
            setFeedback(newFeedback);
            // Reset accumulated arguments for next function call
            functionCallArgsRef.current = '';
            // Clean up tracking
            if (callIdDone) functionCallsRef.current.delete(callIdDone);
          } catch (err) {
            console.error('❌ Failed to parse feedback:', err, 'Arguments string:', functionCallArgsRef.current || event.arguments);
            functionCallArgsRef.current = '';
            if (callIdDone) functionCallsRef.current.delete(callIdDone);
          }
        }
        break;

      // Handle output_item.done which also contains the complete function call with arguments
      case 'response.output_item.done':
        if (event.item?.type === 'function_call' && event.item?.name === 'provide_feedback') {
          console.log('🔔 Function call output_item.done:', event.item);
          
          try {
            const argsString = event.item.arguments || '{}';
            const args = typeof argsString === 'string' ? JSON.parse(argsString) : argsString;
            console.log('✅ output_item.done parsed args:', args);
            
            const newFeedback: LiveFeedback = {
              communication: typeof args.communication === 'number' ? Math.max(0, Math.min(100, args.communication)) : 50,
              technicalDepth: typeof args.technicalDepth === 'number' ? Math.max(0, Math.min(100, args.technicalDepth)) : 50,
              clarity: typeof args.clarity === 'number' ? Math.max(0, Math.min(100, args.clarity)) : 50,
              problemSolving: typeof args.problemSolving === 'number' ? Math.max(0, Math.min(100, args.problemSolving)) : 50,
              confidence: typeof args.confidence === 'number' ? Math.max(0, Math.min(100, args.confidence)) : 50,
              trend: args.trend === 'up' || args.trend === 'down' || args.trend === 'stable' ? args.trend : 'stable',
            };
            
            console.log('🎯 Updating live feedback from output_item.done:', newFeedback);
            setFeedback(newFeedback);
          } catch (err) {
            console.error('❌ Failed to parse feedback from output_item.done:', err, event);
          }
        }
        break;

      case 'response.done':
        if (event.response?.status === 'completed' && questionCount >= 5) {
          endInterview();
        }
        break;

      default:
        // Log ALL events in development to help debug
        if (process.env.NODE_ENV === 'development') {
          console.log('🔍 Unhandled event:', event.type || 'unknown', event);
        }
        break;
    }
  };

  const endInterview = async () => {
    setStatus('ending');

    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      console.log('Stopping MediaRecorder, current state:', mediaRecorderRef.current.state);
      mediaRecorderRef.current.stop();
    } else {
      console.log('MediaRecorder already inactive or not initialized');
    }

    await new Promise((resolve) => setTimeout(resolve, 500));

    let videoUrl: string | undefined;

    if (recordedChunksRef.current.length > 0) {
      try {
        console.log('Uploading recording, chunks:', recordedChunksRef.current.length);
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        console.log('Blob size:', blob.size, 'bytes');

        const presignRes = await upload.getPresignedUrl('video/webm', interviewId);
        console.log('Presigned URL response:', presignRes);
        const { uploadUrl, fileUrl } = presignRes.data;

        const uploadResponse = await fetch(uploadUrl, {
          method: 'PUT',
          body: blob,
          headers: {
            'Content-Type': 'video/webm',
          },
        });

        console.log('Upload response status:', uploadResponse.status);

        if (!uploadResponse.ok) {
          throw new Error(`Upload failed with status: ${uploadResponse.status}`);
        }

        videoUrl = fileUrl;
        console.log('Video uploaded successfully to:', videoUrl);
      } catch (err) {
        console.error('Failed to upload video:', err);
      }
    } else {
      console.warn('No recorded chunks available for upload');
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

  const toggleMute = () => {
    if (mediaStreamRef.current) {
      const audioTrack = mediaStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (mediaStreamRef.current) {
      const videoTrack = mediaStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  // Pulsating orb component
  const PulsatingOrb = () => (
    <div className="relative w-32 h-32 flex items-center justify-center">
      <motion.div
        className="absolute inset-0 rounded-full bg-indigo-500/20"
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.5, 0.8, 0.5],
        }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <div className="relative w-24 h-24 rounded-full bg-indigo-100 flex items-center justify-center shadow-inner">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 opacity-80" />
      </div>
    </div>
  );

  // Progress bar component
  const ProgressBar = ({ label, value, color, trend }: { label: string; value: number; color: string; trend?: 'up' | 'down' | 'stable' }) => {
    const getTrendIcon = () => {
      if (!trend) return null;
      switch (trend) {
        case 'up':
          return <span className="text-green-500 text-xs">↑</span>;
        case 'down':
          return <span className="text-red-500 text-xs">↓</span>;
        case 'stable':
          return <span className="text-gray-400 text-xs">→</span>;
        default:
          return null;
      }
    };

    return (
      <div className="flex flex-col gap-2 min-w-[200px] flex-1">
        <div className="flex justify-between items-center">
          <span className="text-sm font-semibold text-gray-700">{label}</span>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">{Math.round(value)}%</span>
            {getTrendIcon()}
          </div>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <motion.div
            className={`h-full ${color}`}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, Math.max(0, value))}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      </div>
    );
  };

  // Control button component
  const ControlButton = ({
    onClick,
    active = true,
    icon,
    danger = false,
  }: {
    onClick: () => void;
    active?: boolean;
    icon: React.ReactNode;
    danger?: boolean;
  }) => (
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`w-14 h-14 rounded-full flex items-center justify-center transition-all border shadow-sm ${
        danger
          ? 'bg-red-600 border-red-600 text-white hover:bg-red-700'
          : active
            ? 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
            : 'bg-red-50 border-red-200 text-red-500'
      }`}
    >
      {icon}
    </motion.button>
  );

  if (status === 'complete') {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-2xl p-8 max-w-md text-center border border-gray-100 shadow-xl"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
            className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4"
          >
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </motion.div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Interview Complete</h1>
          <p className="text-gray-500 mb-6">
            Your interview has been submitted for evaluation. You will receive an email when your results are ready.
          </p>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => router.push('/dashboard')}
            className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-medium shadow-md hover:bg-indigo-700"
          >
            Back to Dashboard
          </motion.button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans p-6">
      <div className="max-w-[1400px] mx-auto flex flex-col h-[calc(100vh-3rem)]">
        {/* Header */}
        <motion.header 
          className="flex-none mb-6"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
            <h1 className="text-2xl font-bold text-gray-900">AI Interview</h1>
            <p className="text-gray-500 text-sm">Ready to begin</p>
        </motion.header>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl mb-6 flex items-center"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {error}
          </motion.div>
        )}

        {/* Main Video Grid */}
        <div className="flex-1 min-h-0 grid grid-cols-2 gap-6 mb-8">
             {/* AI Card */}
             <motion.div 
                className="bg-gray-50 rounded-3xl relative flex items-center justify-center border border-gray-100 overflow-hidden shadow-sm"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
             >
                 <div className="flex flex-col items-center">
                    <PulsatingOrb />
                 </div>
                 <div className="absolute bottom-6 left-6">
                    <span className="px-5 py-2.5 bg-indigo-600 text-white rounded-full text-sm font-medium shadow-sm">AI Interviewer</span>
                 </div>
             </motion.div>
             
             {/* User Card */}
             <motion.div 
                className="bg-gray-50 rounded-3xl relative flex items-center justify-center border border-gray-100 overflow-hidden shadow-sm"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
             >
                 <div className="relative w-full h-full">
                    <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                    {status === 'loading' && (
                        <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
                        <div className="text-gray-400">Setting up camera...</div>
                        </div>
                    )}
                    {isVideoOff && (
                        <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                             <div className="w-24 h-24 bg-gray-200 rounded-full flex items-center justify-center">
                                <svg className="w-10 h-10 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-5.523 0-10 2.239-10 5v3h20v-3c0-2.761-4.477-5-10-5z"/>
                                </svg>
                            </div>
                        </div>
                    )}
                 </div>
                 <div className="absolute bottom-6 right-6">
                    <span className="text-gray-500 font-medium bg-white/80 backdrop-blur-sm px-4 py-2 rounded-full shadow-sm text-sm">You</span>
                 </div>
             </motion.div>
        </div>

        {/* Feedback & Controls Section */}
        <div className="flex-none space-y-8">
            {/* Live Feedback Bar */}
            <motion.div 
                className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm ring-1 ring-gray-50"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
            >
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-gray-900">Live Feedback</h3>
                   
                </div>
                <div className="flex gap-8 overflow-x-auto pb-2 min-w-full">
                  <ProgressBar 
                    label="Communication" 
                    value={feedback?.communication ?? 50} 
                    color="bg-cyan-400" 
                    trend={feedback?.trend} 
                  />
                  <ProgressBar 
                    label="Technical Depth" 
                    value={feedback?.technicalDepth ?? 50} 
                    color="bg-green-500" 
                    trend={feedback?.trend} 
                  />
                  <ProgressBar 
                    label="Clarity & Brevity" 
                    value={feedback?.clarity ?? 50} 
                    color="bg-orange-500" 
                    trend={feedback?.trend} 
                  />
                  <ProgressBar 
                    label="Problem Solving" 
                    value={feedback?.problemSolving ?? 50} 
                    color="bg-purple-600" 
                    trend={feedback?.trend} 
                  />
                  <ProgressBar 
                    label="Confidence" 
                    value={feedback?.confidence ?? 50} 
                    color="bg-teal-500" 
                    trend={feedback?.trend} 
                  />
                </div>
            </motion.div>

            {/* Controls */}
            <motion.div 
                className="flex justify-center items-center gap-6"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
            >
                 <ControlButton 
                    onClick={toggleVideo} 
                    active={!isVideoOff} 
                    icon={
                        !isVideoOff ? (
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                        ) : (
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3l18 18" />
                            </svg>
                        )
                    } 
                 />
                 <ControlButton 
                    onClick={toggleMute} 
                    active={!isMuted} 
                    icon={
                        !isMuted ? (
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                            </svg>
                        ) : (
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3l18 18" />
                            </svg>
                        )
                    } 
                 />
                 <ControlButton 
                    onClick={() => {}} 
                    active={true} 
                    icon={
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                        </svg>
                    } 
                 />
                 <ControlButton 
                    onClick={() => {}} 
                    active={true} 
                    icon={
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                    } 
                 />
                 
                 <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={status === 'ready' ? startInterview : handleEndInterview}
                    className={`ml-4 px-8 py-3.5 rounded-xl font-semibold shadow-md text-white transition-all flex items-center gap-2 ${
                        status === 'ready' 
                            ? 'bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700' 
                            : 'bg-red-600 hover:bg-red-700'
                    }`}
                 >
                    {status === 'ready' ? (
                        <>Start Interview</>
                    ) : (
                        <>End Interview</>
                    )}
                 </motion.button>
            </motion.div>
        </div>
      </div>
    </div>
  ); 
}
