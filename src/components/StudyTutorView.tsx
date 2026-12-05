import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  ExternalLink,
  Globe,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Send,
  Square,
  User,
  Zap,
} from 'lucide-react';
import { GRADE_LEVEL_GROUPS } from '../constants/gradeLevels';
import {
  Assignment,
  StudentProfile,
  Subject,
  TutorChatMessage,
  TutorHelpMode,
} from '../types/planner';
import {
  askStudyTutor,
  createLiveVoiceTicket,
  transcribeAudioClip,
} from '../utils/api';
import { formatShortDate } from '../utils/dateUtils';

interface StudyTutorViewProps {
  authToken: string | null;
  subjects: Subject[];
  assignments: Assignment[];
  profile: StudentProfile;
  initialAssignmentId?: string | null;
}

const HELP_MODES: {
  id: TutorHelpMode;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'step-by-step',
    label: 'Step-by-Step',
    description: 'Break the problem into clear numbered steps',
    icon: ListChecks,
  },
  {
    id: 'explain',
    label: 'Explain Topic',
    description: 'Simple explanation with a real-life example',
    icon: BookOpen,
  },
  {
    id: 'hint',
    label: 'Give Me a Hint',
    description: 'Nudge me forward without spoiling the answer',
    icon: Lightbulb,
  },
  {
    id: 'check-work',
    label: 'Check My Work',
    description: 'Paste your answer for kind feedback',
    icon: CheckCircle2,
  },
  {
    id: 'quiz',
    label: 'Practice Quiz',
    description: 'Try 3 quick practice questions',
    icon: HelpCircle,
  },
];

const ADVICE_TOPICS = [
  'General Study Habits',
  'Time Management & Focus',
  'Exam & Test Preparation',
  'Note-Taking & Memory',
  'Overcoming Procrastination',
];

function float32ToInt16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const evenLength = binary.length - (binary.length % 2);
  const bytes = new Uint8Array(evenLength);
  for (let i = 0; i < evenLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function renderInlineFormatting(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-200/70 dark:bg-[#19233E] px-1.5 py-0.5 text-[12px] font-mono"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, lineIdx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={lineIdx} className="h-1.5" />;
        }
        const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
        if (headingMatch) {
          return (
            <p
              key={lineIdx}
              className="font-semibold text-slate-900 dark:text-white pt-1"
            >
              {renderInlineFormatting(headingMatch[2])}
            </p>
          );
        }
        const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={lineIdx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
              <span className="flex-1">{renderInlineFormatting(bulletMatch[1])}</span>
            </div>
          );
        }
        return <p key={lineIdx}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

export const StudyTutorView: React.FC<StudyTutorViewProps> = ({
  authToken,
  subjects,
  assignments,
  profile,
  initialAssignmentId,
}) => {
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>(
    initialAssignmentId || ''
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id || ''
  );
  const [selectedGradeLevel, setSelectedGradeLevel] = useState<string>(
    profile.gradeOrProgram || 'Grade 10 · High School'
  );
  const [helpMode, setHelpMode] = useState<TutorHelpMode>('step-by-step');
  const [fastMode, setFastMode] = useState(false);
  const [useSearch, setUseSearch] = useState(false);
  const [adviceTopic, setAdviceTopic] = useState<string>(ADVICE_TOPICS[0]);

  const [messages, setMessages] = useState<TutorChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedRetry, setFailedRetry] = useState<{
    text: string;
    overrideMode?: TutorHelpMode;
  } | null>(null);

  // Audio transcription (gemini-3.5-transcribe)
  const [recordingClip, setRecordingClip] = useState(false);
  const [transcribingClip, setTranscribingClip] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recorderStreamRef = useRef<MediaStream | null>(null);

  // Live voice conversation (gemini-3.8-live)
  const [voiceState, setVoiceState] = useState<'idle' | 'connecting' | 'active'>('idle');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceStatusText, setVoiceStatusText] = useState('');
  const [voiceTranscripts, setVoiceTranscripts] = useState<
    { id: string; speaker: 'You' | 'Voice Tutor'; text: string }[]
  >([]);

  const liveWsRef = useRef<WebSocket | null>(null);
  const voiceMutedRef = useRef(false);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const pendingAssignments = useMemo(
    () =>
      assignments
        .filter((a) => !a.completed)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [assignments]
  );

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.id === selectedAssignmentId) || null,
    [assignments, selectedAssignmentId]
  );

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || null,
    [subjects, selectedSubjectId]
  );

  useEffect(() => {
    if (initialAssignmentId) {
      setSelectedAssignmentId(initialAssignmentId);
      const found = assignments.find((a) => a.id === initialAssignmentId);
      if (found) {
        setSelectedSubjectId(found.subjectId);
      }
    }
  }, [initialAssignmentId, assignments]);

  useEffect(() => {
    if (profile.gradeOrProgram) {
      setSelectedGradeLevel(profile.gradeOrProgram);
    }
  }, [profile.gradeOrProgram]);

  useEffect(() => {
    if (selectedAssignment) {
      setSelectedSubjectId(selectedAssignment.subjectId);
    } else if (
      selectedSubjectId &&
      !subjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(subjects[0]?.id || '');
    }
  }, [selectedAssignment, selectedSubjectId, subjects]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, error]);

  const stopLiveVoiceSession = () => {
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;

    try {
      silentGainRef.current?.disconnect();
    } catch {
      // ignore
    }
    silentGainRef.current = null;

    if (liveStreamRef.current) {
      for (const track of liveStreamRef.current.getTracks()) {
        track.stop();
      }
      liveStreamRef.current = null;
    }

    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    if (liveWsRef.current) {
      try {
        liveWsRef.current.close();
      } catch {
        // ignore
      }
      liveWsRef.current = null;
    }

    voiceMutedRef.current = false;
    setVoiceMuted(false);
    setVoiceState('idle');
    setVoiceStatusText('');
  };

  useEffect(() => {
    return () => {
      stopLiveVoiceSession();
      if (recorderStreamRef.current) {
        for (const track of recorderStreamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  const sendMessage = async (
    textToSend: string,
    overrideMode?: TutorHelpMode
  ) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: TutorChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };

    const prevMessages = messages;
    const nextHistory = [...prevMessages, userMsg];
    setMessages(nextHistory);
    if (!overrideMode) setInput('');
    setError(null);
    setFailedRetry(null);
    setLoading(true);

    try {
      const { reply, sources } = await askStudyTutor(authToken, {
        messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        subjectName: selectedSubject?.name || 'General Schoolwork',
        gradeLevel: selectedGradeLevel || profile.gradeOrProgram || 'Grade 10 · High School',
        helpMode: overrideMode || helpMode,
        fastMode,
        useSearch,
        assignmentContext: selectedAssignment
          ? {
              title: selectedAssignment.title,
              description: selectedAssignment.description,
              dueDate: selectedAssignment.dueDate,
              priority: selectedAssignment.priority,
            }
          : null,
      });

      const modelMsg: TutorChatMessage = {
        id: `msg-${Date.now()}-m`,
        role: 'model',
        text: reply,
        sources,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      setMessages(prevMessages);
      if (!overrideMode) {
        setInput((current) => current || trimmed);
      }
      setFailedRetry({ text: trimmed, overrideMode });
      setError(
        err instanceof Error
          ? err.message
          : 'Could not get an answer right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateStudyTips = () => {
    const subjectLabel = selectedSubject?.name || 'school subjects';
    const gradeLabel = selectedGradeLevel || profile.gradeOrProgram || 'student';
    const prompt = `Give me practical, encouraging study tips and academic advice on "${adviceTopic}" for ${subjectLabel}, tailored specifically to ${gradeLabel}.`;
    sendMessage(prompt, 'study-tips');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  // Audio Transcription (gemini-3.5-transcribe)
  const toggleRecordClip = async () => {
    if (transcribingClip) return;

    if (recordingClip && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingClip(false);
      return;
    }

    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recorderStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        recorderStreamRef.current = null;

        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size === 0) return;

        setTranscribingClip(true);
        try {
          const buf = await blob.arrayBuffer();
          const base64 = arrayBufferToBase64(buf);
          const transcript = await transcribeAudioClip(authToken, {
            audioBase64: base64,
            mimeType: blob.type || 'audio/webm',
          });
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to transcribe audio recording.'
          );
        } finally {
          setTranscribingClip(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingClip(true);
    } catch {
      setError(
        'Microphone access was denied or unavailable. Please allow microphone permissions to transcribe your voice.'
      );
    }
  };

  // Live Voice Conversation (gemini-3.8-live)
  const startLiveVoiceSession = async () => {
    if (voiceState !== 'idle') return;
    setError(null);
    setVoiceState('connecting');
    setVoiceStatusText('Connecting to Voice Tutor...');
    setVoiceTranscripts([]);

    try {
      const ticket = await createLiveVoiceTicket(authToken);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      liveStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        ticket,
        subject: selectedSubject?.name || 'General Schoolwork',
        grade: selectedGradeLevel || profile.gradeOrProgram || 'Grade 10 · High School',
        assignment: selectedAssignment?.title || '',
      });
      const ws = new WebSocket(`${wsProto}//${window.location.host}/api/ai/live?${params.toString()}`);
      liveWsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            ready?: boolean;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            error?: string;
          };

          if (msg.error) {
            setError(msg.error);
            stopLiveVoiceSession();
            return;
          }

          if (msg.ready) {
            setVoiceState('active');
            setVoiceStatusText('Listening — speak naturally with your Voice Tutor');
          }

          if (msg.inputTranscript) {
            const text = msg.inputTranscript;
            setVoiceTranscripts((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.speaker === 'You') {
                return [...prev.slice(0, -1), { ...last, text: `${last.text} ${text}`.trim() }];
              }
              return [...prev, { id: `vt-${Date.now()}-u`, speaker: 'You', text }];
            });
          }

          if (msg.outputTranscript) {
            const text = msg.outputTranscript;
            setVoiceTranscripts((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.speaker === 'Voice Tutor') {
                return [...prev.slice(0, -1), { ...last, text: `${last.text} ${text}`.trim() }];
              }
              return [...prev, { id: `vt-${Date.now()}-m`, speaker: 'Voice Tutor', text }];
            });
          }

          if (msg.interrupted) {
            for (const src of activeSourcesRef.current) {
              try {
                src.stop();
              } catch {
                // ignore
              }
            }
            activeSourcesRef.current.clear();
            if (outputAudioCtxRef.current) {
              nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
            }
          }

          if (msg.audio && outputAudioCtxRef.current) {
            const ctx = outputAudioCtxRef.current;
            if (ctx.state === 'suspended') {
              ctx.resume().catch(() => {});
            }
            const floatSamples = base64PcmToFloat32(msg.audio);
            if (floatSamples.length > 0) {
              const buffer = ctx.createBuffer(1, floatSamples.length, 24000);
              buffer.copyToChannel(new Float32Array(floatSamples), 0);

              const source = ctx.createBufferSource();
              source.buffer = buffer;
              source.connect(ctx.destination);

              const startAt = Math.max(ctx.currentTime, nextStartTimeRef.current);
              source.start(startAt);
              nextStartTimeRef.current = startAt + buffer.duration;
              activeSourcesRef.current.add(source);
              source.onended = () => {
                activeSourcesRef.current.delete(source);
              };
            }
          }
        } catch {
          // ignore malformed message
        }
      };

      ws.onerror = () => {
        setError('Live voice connection closed unexpectedly.');
        stopLiveVoiceSession();
      };

      ws.onclose = () => {
        if (liveWsRef.current === ws) {
          stopLiveVoiceSession();
        }
      };

      const micSource = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;
      processorRef.current = processor;
      silentGainRef.current = silentGain;

      processor.onaudioprocess = (e) => {
        if (voiceMutedRef.current) return;
        const socket = liveWsRef.current;
        if (!socket || socket.readyState !== WebSocket.OPEN) return;
        const channel = e.inputBuffer.getChannelData(0);
        const base64Audio = float32ToInt16Base64(channel);
        socket.send(JSON.stringify({ audio: base64Audio }));
      };

      micSource.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not access microphone or start Voice Tutor.'
      );
      stopLiveVoiceSession();
    }
  };

  const toggleVoiceMute = () => {
    const next = !voiceMutedRef.current;
    voiceMutedRef.current = next;
    setVoiceMuted(next);
    setVoiceStatusText(
      next
        ? 'Microphone muted'
        : 'Listening — speak naturally with your Voice Tutor'
    );
  };

  const quickPrompts = selectedAssignment
    ? [
        `Help me understand what "${selectedAssignment.title}" is asking me to do and break it into simple steps.`,
        `Show me a simple example similar to "${selectedAssignment.title}" first.`,
        `Give me a checklist so I know my work is complete before turning it in.`,
      ]
    : [
        `Explain the core idea in ${selectedSubject?.name || 'this subject'} using a simple example.`,
        `Give me 3 practice questions for ${selectedSubject?.name || 'this subject'} and guide me through them.`,
        `Share your best study tips for staying focused on ${selectedSubject?.name || 'schoolwork'}.`,
      ];

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/20">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                AI Study Helper
              </h1>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Chat, speak live with your Voice Tutor, dictate questions, or generate study tips.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setUseSearch((prev) => !prev)}
              aria-pressed={useSearch && !fastMode}
              disabled={fastMode}
              title="Verify factual questions using live Google Search grounding"
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
                useSearch && !fastMode
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1F2B4B]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{useSearch && !fastMode ? 'Web Verify On' : 'Web Verify'}</span>
            </button>

            <button
              type="button"
              onClick={() => setFastMode((prev) => !prev)}
              aria-pressed={fastMode}
              title="Toggle fast-response model"
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                fastMode
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1F2B4B]'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>{fastMode ? 'Fast Mode On' : 'Fast Mode'}</span>
            </button>

            {voiceState === 'idle' ? (
              <button
                type="button"
                onClick={startLiveVoiceSession}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-600/10 dark:bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-600/20 transition-colors whitespace-nowrap"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span>Start Voice Tutor</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopLiveVoiceSession}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap"
              >
                <PhoneOff className="h-3.5 w-3.5" />
                <span>End Voice Session</span>
              </button>
            )}

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError(null);
                  setFailedRetry(null);
                }}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2B4B] transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>New Chat</span>
              </button>
            )}
          </div>
        </div>

        {/* Assignment, Subject & Grade Level Selectors */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="tutor-assignment"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Working on an assignment?
            </label>
            <select
              id="tutor-assignment"
              value={selectedAssignmentId}
              onChange={(e) => setSelectedAssignmentId(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            >
              <option value="">General Homework &amp; Study Advice (No Assignment)</option>
              {pendingAssignments.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title} (Due {formatShortDate(task.dueDate)})
                </option>
              ))}
              {assignments.some((a) => a.completed) && (
                <optgroup label="Completed Assignments">
                  {assignments
                    .filter((a) => a.completed)
                    .map((task) => (
                      <option key={task.id} value={task.id}>
                        {task.title} (Completed)
                      </option>
                    ))}
                </optgroup>
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="tutor-subject"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Subject
            </label>
            <select
              id="tutor-subject"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              disabled={Boolean(selectedAssignment)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white disabled:opacity-65 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            >
              <option value="">General Schoolwork</option>
              {subjects.map((subj) => (
                <option key={subj.id} value={subj.id}>
                  {subj.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tutor-grade-level"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Grade / Education Level
            </label>
            <select
              id="tutor-grade-level"
              value={selectedGradeLevel}
              onChange={(e) => setSelectedGradeLevel(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            >
              {!GRADE_LEVEL_GROUPS.some((g) =>
                g.options.some((o) => o.value === selectedGradeLevel)
              ) &&
                selectedGradeLevel && (
                  <option value={selectedGradeLevel}>{selectedGradeLevel}</option>
                )}
              {GRADE_LEVEL_GROUPS.map((group) => (
                <optgroup key={group.groupLabel} label={group.groupLabel}>
                  {group.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        {/* Help Mode Selector */}
        <div className="mt-4">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
            How should StudyFlow help?
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {HELP_MODES.map((mode) => {
              const Icon = mode.icon;
              const active = helpMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setHelpMode(mode.id)}
                  title={mode.description}
                  className={`min-h-[42px] flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    active
                      ? 'border-violet-500 bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm'
                      : 'border-slate-200 dark:border-[#253254] bg-slate-50 dark:bg-[#0B1020] text-slate-700 dark:text-slate-300 hover:border-violet-400/50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Voice Tutor Panel (gemini-3.8-live) */}
      {voiceState !== 'idle' && (
        <section className="rounded-2xl border border-violet-500/35 bg-gradient-to-br from-violet-950/30 via-[#121A36] to-[#171338] p-5 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold">
                Live Voice Tutor
              </h2>
              <p className="mt-0.5 text-xs text-violet-200">
                {voiceStatusText || 'Connecting...'}
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleVoiceMute}
                disabled={voiceState !== 'active'}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {voiceMuted ? (
                  <>
                    <MicOff className="h-3.5 w-3.5" />
                    <span>Unmute</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    <span>Mute Mic</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={stopLiveVoiceSession}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                <PhoneOff className="h-3.5 w-3.5" />
                <span>Stop</span>
              </button>
            </div>
          </div>

          {voiceTranscripts.length > 0 && (
            <div className="mt-4 max-h-40 overflow-y-auto space-y-2 border-t border-white/10 pt-3 text-xs">
              {voiceTranscripts.map((entry) => (
                <p key={entry.id} className="leading-relaxed text-slate-200">
                  <span className="font-semibold text-violet-300">
                    {entry.speaker}:{' '}
                  </span>
                  {entry.text}
                </p>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Selected Assignment Context OR Generic Study Tips Generator */}
      {selectedAssignment ? (
        <section className="rounded-2xl border border-violet-500/25 bg-violet-50/60 dark:bg-[#141C38] p-4 sm:p-5">
          <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
            Selected Assignment · {selectedSubject?.name || 'General'} · Due{' '}
            {formatShortDate(selectedAssignment.dueDate)}
          </p>
          <h2 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
            {selectedAssignment.title}
          </h2>
          {selectedAssignment.description && (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {selectedAssignment.description}
            </p>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 dark:border-[#24325B] bg-white dark:bg-[#111931] p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-300">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Study Tips &amp; Academic Advice
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  No assignment selected — generate personalized study strategies for{' '}
                  {selectedSubject?.name || 'your classes'}.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <select
                value={adviceTopic}
                onChange={(e) => setAdviceTopic(e.target.value)}
                aria-label="Choose study advice topic"
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
              >
                {ADVICE_TOPICS.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={loading}
                onClick={handleGenerateStudyTips}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm whitespace-nowrap"
              >
                <Lightbulb className="h-4 w-4" />
                <span>Generate Study Tips</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Multi-turn Chat Container */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] flex flex-col min-h-[430px] max-h-[640px]">
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {messages.length === 0 ? (
            <div className="py-6 space-y-6">
              <div className="text-center max-w-lg mx-auto">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Ask anything about your homework or study habits
                </h2>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  Type a question, dictate with your microphone, start a live Voice Tutor
                  call, or pick one of the starter prompts below.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {quickPrompts.map((promptText, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendMessage(promptText)}
                    className="rounded-xl border border-slate-200 dark:border-[#263457] bg-slate-50 dark:bg-[#0B1020] p-4 text-left text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200 hover:border-violet-500/60 hover:bg-violet-50/40 dark:hover:bg-[#16203E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white mt-0.5">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'whitespace-pre-wrap bg-gradient-to-r from-violet-600 to-indigo-600 text-white'
                        : 'border border-slate-200 dark:border-[#243152] bg-slate-50 dark:bg-[#0B1020] text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {isUser ? msg.text : renderFormattedText(msg.text)}

                    {!isUser && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-[#1E2A4A] space-y-1">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Verified Sources
                        </p>
                        <ul className="space-y-1">
                          {msg.sources.map((src) => (
                            <li key={src.url}>
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 hover:underline break-all"
                              >
                                <ExternalLink className="h-3 w-3 shrink-0" />
                                <span>{src.title}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 dark:bg-[#1E2A4A] text-slate-700 dark:text-slate-200 mt-0.5">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {loading && (
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-[#243152] bg-slate-50 dark:bg-[#0B1020] px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
                <span>Thinking through the steps...</span>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300/60 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
            >
              <span>{error}</span>
              {failedRetry && (
                <button
                  type="button"
                  onClick={() =>
                    sendMessage(failedRetry.text, failedRetry.overrideMode)
                  }
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Try Again</span>
                </button>
              )}
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Input & Audio Transcription Form */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-100 dark:border-[#1E2945] p-4 flex items-end gap-2.5 sm:gap-3"
        >
          <button
            type="button"
            onClick={toggleRecordClip}
            disabled={transcribingClip}
            aria-label={
              recordingClip
                ? 'Stop recording and transcribe audio'
                : 'Dictate question with microphone'
            }
            title={
              recordingClip
                ? 'Stop recording and transcribe'
                : 'Transcribe voice to text'
            }
            className={`min-h-[46px] min-w-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              recordingClip
                ? 'border-red-500 bg-red-600 text-white hover:bg-red-700'
                : 'border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] text-slate-700 dark:text-slate-200 hover:border-violet-500/60'
            }`}
          >
            {transcribingClip ? (
              <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
            ) : recordingClip ? (
              <Square className="h-4 w-4 fill-current" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
            <span className="hidden md:inline text-xs font-semibold">
              {transcribingClip
                ? 'Transcribing...'
                : recordingClip
                ? 'Stop'
                : 'Dictate'}
            </span>
          </button>

          <label htmlFor="tutor-input" className="sr-only">
            Ask a homework question
          </label>
          <textarea
            id="tutor-input"
            rows={2}
            maxLength={4000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage(input);
              }
            }}
            placeholder={
              recordingClip
                ? 'Recording your voice... click Stop when finished.'
                : `Ask a ${selectedGradeLevel || 'school'} question, paste a problem, or dictate...`
            }
            className="flex-1 rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 resize-none"
          />

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Ask Helper</span>
          </button>
        </form>
      </section>
    </div>
  );
};
