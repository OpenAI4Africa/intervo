'use client';

import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { AspectRatio, Vibe, CvContext, InterviewTrackId } from '@/types';
import { useVideoRecorder } from '@/hooks/useVideoRecorder';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { generateOpeningPrompt, generateFollowUpPrompt, indexAndAnalyzeCv } from '@/services/geminiService';
import AspectRatioSelector from '@/components/AspectRatioSelector';
import VibeSelector from '@/components/VibeSelector';
import PromptOverlay from '@/components/PromptOverlay';
import OnboardingTour from '@/components/OnboardingTour';
import CvUploadModal from '@/components/CvUploadModal';
import RecordingHUD from '@/components/RecordingHUD';
import QuestionSetModal from '@/components/QuestionSetModal';
import IntervoLogo from '@/components/IntervoLogo';
import { INTERVIEW_TRACKS } from '@/constants';

const IntervoApp: React.FC = () => {
  // State (default to 16:9 for a cinematic feel).
  const [ratio, setRatio] = useState<AspectRatio>(AspectRatio.SixteenNine);
  const [vibe, setVibe] = useState<Vibe | null>(null);
  const [currentPrompt, setCurrentPrompt] = useState<string>('');
  const [isFollowUp, setIsFollowUp] = useState(false);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [showVibeSelector, setShowVibeSelector] = useState(true);
  const [isInterviewMode, setIsInterviewMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false); // Visual feedback.
  
  // CV / indexing state.
  const [showCvModal, setShowCvModal] = useState(false);
  const [cvContext, setCvContext] = useState<CvContext | null>(null);
  const [showIndexAlert, setShowIndexAlert] = useState(false);

  // Interview track state.
  const [showTrackModal, setShowTrackModal] = useState(false);
  const [interviewTrackId, setInterviewTrackId] = useState<InterviewTrackId>('behavioral');

  // Onboarding state.
  const [showTour, setShowTour] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  // Hooks.
  const { 
    videoRef, 
    canvasRef, 
    initCamera, 
    isRecording, 
    isPaused,
    recordedUrl, 
    permissionGranted,
    permissionError,
    isInitializing,
    audioLevel,
    startRecording, 
    pauseRecording,
    resumeRecording,
    stopRecording, 
    downloadVideo, 
    discardVideo, 
    takeSnapshot
  } = useVideoRecorder(ratio);
  
  // Save confirmation state.
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [saveConfirmTitle, setSaveConfirmTitle] = useState('Saved!');
  const [saveConfirmMessage, setSaveConfirmMessage] = useState('Your video has been downloaded');
  const [sessionStartMs, setSessionStartMs] = useState<number | null>(null);
  const [sessionStopMs, setSessionStopMs] = useState<number | null>(null);
  const pauseStartRef = useRef<number | null>(null);
  const pausedTotalRef = useRef(0);

  const { transcript, resetTranscript } = useSpeechRecognition(isRecording);

  // Refs for logic.
  const lastProcessedLengthRef = useRef(0);
  const promptHistoryRef = useRef<string[]>([]);

  // Init camera + onboarding check.
  useEffect(() => {
    initCamera();
    
    // Check if the user has seen onboarding.
    const hasSeenOnboarding = localStorage.getItem('intervo_has_seen_onboarding');
    if (!hasSeenOnboarding) {
      // Small delay to let the UI mount.
      setTimeout(() => setShowTour(true), 1000);
    }
  }, [initCamera]);

  // Keyboard shortcuts.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts while typing in inputs.
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      
      // Ignore when modals are open.
      if (showVibeSelector || showCvModal || recordedUrl) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          if (!permissionGranted) return;
          if (isRecording) {
            handleStopRecording();
          } else {
            handleStartRecording();
          }
          break;
        case 'KeyP':
          if (isRecording) {
            e.preventDefault();
            isPaused ? handleResumeRecording() : handlePauseRecording();
          }
          break;
        case 'KeyN':
          if (isRecording && !isProcessingAI) {
            e.preventDefault();
            triggerFollowUp(true);
          }
          break;
        case 'Escape':
          if (isRecording) {
            e.preventDefault();
            handlePauseRecording();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, isPaused, permissionGranted, showVibeSelector, showCvModal, recordedUrl, isProcessingAI]);

  // Tour actions.
  const handleTourNext = () => {
    setTourStep((prev) => prev + 1);
  };

  const handleTourSkip = () => {
    setShowTour(false);
    localStorage.setItem('intervo_has_seen_onboarding', 'true');
  };

  const handleTourFinish = () => {
    setShowTour(false);
    localStorage.setItem('intervo_has_seen_onboarding', 'true');
  };

  // Vibe selection.
  const handleVibeSelect = async (selectedVibe: Vibe) => {
    // If the tour is waiting for interaction, advance it.
    if (showTour && tourStep === 1) {
      setTourStep(2);
    }

    // Exit CV-driven context so follow-ups don't use an old resume.
    if (cvContext) {
      setCvContext(null);
    }

    const effectiveVibe = isInterviewMode ? Vibe.Interview : selectedVibe;
    setVibe(effectiveVibe);
    setShowVibeSelector(false);
    setIsProcessingAI(true);
    const prompt = await generateOpeningPrompt(effectiveVibe, {
      isInterviewMode,
      interviewTrackId,
    });
    setCurrentPrompt(prompt);
    setIsFollowUp(false);
    promptHistoryRef.current = [prompt];
    // Reset transcript tracking when starting fresh.
    lastProcessedLengthRef.current = 0;
    setIsProcessingAI(false);
  };

  // CV upload and indexing.
  const handleCvConfirmed = async (ctx: CvContext) => {
      setShowCvModal(false);
      setShowVibeSelector(false); // Close vibe selector if open.
      setIsProcessingAI(true);
      
      const normalized: CvContext = {
        ...ctx,
        instructions: (ctx.instructions || '').trim(),
        resumeText: ctx.resumeText?.trim(),
      };
      setCvContext(normalized);
      
      // Analyze the CV.
      const openingQuestion = await indexAndAnalyzeCv(normalized, interviewTrackId);
      
      setIsProcessingAI(false);
      setShowIndexAlert(true); // Show success alert.
      
      // Set app state for interview mode.
      setVibe(Vibe.Interview);
      setIsInterviewMode(true);
      setCurrentPrompt(openingQuestion);
      setIsFollowUp(false);
      promptHistoryRef.current = [openingQuestion];
      lastProcessedLengthRef.current = 0;

      // Hide alert after 3s.
      setTimeout(() => setShowIndexAlert(false), 3500);
  };


  // Real-time silence detection loop.
  useEffect(() => {
    if (!isRecording || isProcessingAI || isPaused) {
      setIsSpeaking(false);
      return;
    }

    // Determine whether the user is speaking based on transcript changes.
    setIsSpeaking(true);

    // Silence threshold: 2.5 seconds.
    const silenceThreshold = 2500; 

    const timer = setTimeout(() => {
      setIsSpeaking(false); // Visual update: stopped speaking.

      const currentLength = transcript.length;
      const amountSpokenSinceLastPrompt = currentLength - lastProcessedLengthRef.current;

      // Only trigger if there's substantial speech (~15 chars / 3-4 words).
      if (amountSpokenSinceLastPrompt > 15) {
        triggerFollowUp(false);
      }
    }, silenceThreshold);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, isPaused, transcript, isProcessingAI]); 

  const triggerFollowUp = async (manual: boolean = false) => {
    // Double-check to avoid race conditions.
    if (isProcessingAI) return;

    setIsProcessingAI(true);
    const snapshot = takeSnapshot();
    const lastQ = promptHistoryRef.current[promptHistoryRef.current.length - 1] || "";
    const effectiveCvContext = isInterviewMode ? cvContext : null;
    
    // Capture length before generation to avoid re-triggering.
    lastProcessedLengthRef.current = transcript.length;

    const newQuestion = await generateFollowUpPrompt(
        lastQ, 
        transcript, 
        snapshot, 
        isInterviewMode, 
        manual,
        effectiveCvContext, // CV context only in interview mode.
        interviewTrackId
    );
    
    if (newQuestion) {
      setCurrentPrompt(newQuestion);
      setIsFollowUp(true);
      promptHistoryRef.current.push(newQuestion);
    }
    
    setIsProcessingAI(false);
  };

  const generateNewRandomPrompt = async () => {
    if (isProcessingAI) return;
    setIsProcessingAI(true);
    const p = await generateOpeningPrompt(Vibe.Random);
    setCurrentPrompt(p);
    setIsFollowUp(false);
    promptHistoryRef.current.push(p);
    lastProcessedLengthRef.current = transcript.length; // Reset relative counter.
    setIsProcessingAI(false);
  };

  // Enhanced save with confirmation.
  const handleSaveVideo = useCallback(() => {
    setSaveConfirmTitle('Saved!');
    setSaveConfirmMessage('Your video has been downloaded');
    downloadVideo();
    setShowSaveConfirm(true);
    setTimeout(() => {
      setShowSaveConfirm(false);
      discardVideo(); // Reset after save.
    }, 2500);
  }, [downloadVideo, discardVideo]);

  const formatDuration = (ms: number) => {
    if (!Number.isFinite(ms) || ms <= 0) return '0:00';
    const totalSeconds = Math.round(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const getSafeFilenameTimestamp = () => {
    return new Date().toISOString().replace(/[:.]/g, '-');
  };

  const downloadTranscript = useCallback(() => {
    if (!transcript.trim()) return;
    const content = transcript.trim();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `intervo-transcript-${getSafeFilenameTimestamp()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }, [transcript]);

  const selectedTrack = useMemo(
    () => INTERVIEW_TRACKS.find((track) => track.id === interviewTrackId) ?? INTERVIEW_TRACKS[0],
    [interviewTrackId]
  );

  const sessionDurationMs = useMemo(() => {
    if (!sessionStartMs || !sessionStopMs) return 0;
    return Math.max(0, sessionStopMs - sessionStartMs - pausedTotalRef.current);
  }, [sessionStartMs, sessionStopMs]);

  const sessionSummary = useMemo(() => {
    const cleaned = transcript.trim();
    const words = cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0;
    const wpm = sessionDurationMs > 0 ? Math.round(words / (sessionDurationMs / 60000)) : 0;
    const promptCount = promptHistoryRef.current.length;

    const fillerWords = [
      'um', 'uh', 'like', 'you know', 'actually', 'basically', 'literally', 'kind of', 'sort of'
    ];
    const fillerRegex = new RegExp(`\\b(${fillerWords.join('|')})\\b`, 'gi');
    const fillerCount = cleaned.match(fillerRegex)?.length ?? 0;
    const fillerRate = words > 0 ? Math.round((fillerCount / words) * 100) : 0;

    const hasMetrics = /\b\d+(\.\d+)?%?\b/.test(cleaned);
    const hasStructure = /\b(first|second|finally|to start|in conclusion|the result)\b/i.test(cleaned);

    const coachNotes: string[] = [];
    if (words < 80) coachNotes.push('Add more depth per answer (aim for 60-90 seconds).');
    if (!hasMetrics) coachNotes.push('Include measurable impact (numbers, scope, outcome).');
    if (!hasStructure) coachNotes.push('Use a clear structure like STAR to stay crisp.');
    if (fillerRate >= 4) coachNotes.push('Reduce filler words to sound more confident.');
    if (coachNotes.length === 0) coachNotes.push('Strong clarity. Keep the structure and pace.');

    return {
      words,
      wpm,
      promptCount,
      fillerRate,
      durationLabel: formatDuration(sessionDurationMs),
      coachNotes,
    };
  }, [transcript, sessionDurationMs]);

  const buildSessionReport = useCallback(() => {
    const now = new Date().toISOString();
    const questions = promptHistoryRef.current;
    const modeLabel = isInterviewMode ? 'Interview' : 'Reflective';
    const trackLabel = isInterviewMode ? selectedTrack.label : 'N/A';
    const rubricLines = isInterviewMode ? selectedTrack.rubric.map((item) => `- ${item}`) : ['- N/A'];
    const coachLines = sessionSummary.coachNotes.map((note) => `- ${note}`);
    const transcriptText = transcript.trim() || 'No transcript captured.';

    return [
      '# Intervo Session Report',
      `Date: ${now}`,
      `Mode: ${modeLabel}`,
      `Track: ${trackLabel}`,
      `Duration: ${sessionSummary.durationLabel}`,
      `Words: ${sessionSummary.words}`,
      `WPM: ${sessionSummary.wpm}`,
      `Filler Rate: ${sessionSummary.fillerRate}%`,
      `Questions Asked: ${questions.length}`,
      '',
      '## Coach Notes',
      ...(coachLines.length ? coachLines : ['- No coach notes available.']),
      '',
      '## Rubric',
      ...rubricLines,
      '',
      '## Questions',
      ...(questions.length ? questions.map((q, i) => `${i + 1}. ${q}`) : ['1. No questions captured.']),
      '',
      '## Transcript',
      transcriptText,
    ].join('\n');
  }, [isInterviewMode, selectedTrack, sessionSummary, transcript]);

  const downloadReport = useCallback(() => {
    const content = buildSessionReport();
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `intervo-report-${getSafeFilenameTimestamp()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [buildSessionReport]);

  const downloadSessionPack = useCallback(() => {
    downloadVideo();
    downloadTranscript();
    downloadReport();
  }, [downloadVideo, downloadTranscript, downloadReport]);

  const handleDownloadPack = useCallback(() => {
    setSaveConfirmTitle('Session Ready');
    setSaveConfirmMessage('Your session pack has been downloaded');
    downloadSessionPack();
    setShowSaveConfirm(true);
    setTimeout(() => {
      setShowSaveConfirm(false);
      discardVideo();
    }, 2500);
  }, [downloadSessionPack, discardVideo]);

  // Calculate container dimensions for live view.
  const getContainerStyle = () => {
    switch (ratio) {
        case AspectRatio.NineSixteen: return 'aspect-[9/16] h-[80vh] md:h-[85vh] max-w-md';
        case AspectRatio.OneOne: return 'aspect-square w-full max-w-[70vh]';
        case AspectRatio.ThreeFour: return 'aspect-[3/4] h-[75vh] max-w-2xl';
        case AspectRatio.SixteenNine: default: return 'aspect-video w-full max-w-[90vw] max-h-[80vh]';
    }
  };

  // Calculate container dimensions for playback view (slightly smaller for buttons).
  const getPlaybackContainerStyle = () => {
    switch (ratio) {
        case AspectRatio.NineSixteen: return 'aspect-[9/16] h-[60vh] md:h-[70vh] max-w-md';
        case AspectRatio.OneOne: return 'aspect-square h-[50vh] md:h-[60vh]';
        case AspectRatio.ThreeFour: return 'aspect-[3/4] h-[55vh] md:h-[65vh]';
        case AspectRatio.SixteenNine: default: return 'aspect-video w-full max-w-4xl max-h-[60vh]';
    }
  };

  const handleStartRecording = () => {
    pausedTotalRef.current = 0;
    pauseStartRef.current = null;
    setSessionStartMs(Date.now());
    setSessionStopMs(null);
    startRecording();
  };

  const handlePauseRecording = () => {
    if (!pauseStartRef.current) {
      pauseStartRef.current = Date.now();
    }
    pauseRecording();
  };

  const handleResumeRecording = () => {
    if (pauseStartRef.current) {
      pausedTotalRef.current += Date.now() - pauseStartRef.current;
      pauseStartRef.current = null;
    }
    resumeRecording();
  };

  const handleStopRecording = () => {
    if (pauseStartRef.current) {
      pausedTotalRef.current += Date.now() - pauseStartRef.current;
      pauseStartRef.current = null;
    }
    setSessionStopMs(Date.now());
    stopRecording();
  };

  return (
    <div className="relative min-h-screen bg-[#050505] text-white overflow-hidden flex flex-col items-center justify-center font-sans">
      
      {/* Subtle Ambient Background - Refined monochrome */}
      <div className="absolute inset-0 pointer-events-none">
         <div className="absolute top-[-20%] left-[-10%] w-[70vw] h-[70vw] bg-neutral-800/30 rounded-full blur-[150px]" />
         <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] bg-neutral-700/20 rounded-full blur-[150px]" />
      </div>

      {/* Header */}
      <header className="absolute top-0 left-0 right-0 p-6 z-50 flex justify-between items-center">
        <IntervoLogo />
        
        {/* Top Controls */}
        {!isRecording && !recordedUrl && (
          <div className="flex items-center gap-3 animate-fade-in">
            <button 
              onClick={() => setIsInterviewMode(!isInterviewMode)}
              className={`
                flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all duration-300 border
                ${isInterviewMode 
                  ? 'bg-white/10 border-white/20 text-white' 
                  : 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10 hover:text-white'}
              `}
            >
              {isInterviewMode ? (
                 <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
              ) : (
                 <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              )}
              <span>{isInterviewMode ? 'Interview' : 'Relaxed'}</span>
            </button>
            {isInterviewMode && (
              <button
                onClick={() => setShowTrackModal(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all duration-300 border bg-white/5 border-white/10 text-white/70 hover:text-white hover:bg-white/10"
              >
                <span className="text-white/40 uppercase tracking-widest text-[9px]">Track</span>
                <span>{selectedTrack.label}</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* Onboarding Tour Overlay */}
      {showTour && (
        <OnboardingTour 
          step={tourStep}
          onNext={handleTourNext}
          onSkip={handleTourSkip}
          onFinish={handleTourFinish}
        />
      )}

      {/* CV Upload Modal */}
      {showCvModal && (
        <CvUploadModal 
          onClose={() => setShowCvModal(false)}
          onConfirm={handleCvConfirmed}
        />
      )}

      {/* Interview Track Modal */}
      {showTrackModal && (
        <QuestionSetModal
          tracks={INTERVIEW_TRACKS}
          selectedId={interviewTrackId}
          onSelect={(id) => {
            setInterviewTrackId(id);
            setShowTrackModal(false);
          }}
          onClose={() => setShowTrackModal(false)}
        />
      )}

      {/* Success Alert for Indexing */}
      {showIndexAlert && (
        <div className="fixed top-24 z-[100] flex flex-col items-center animate-slide-up-fade">
           <div className="bg-emerald-500/10 border border-emerald-500/20 backdrop-blur-xl px-6 py-3 rounded-full shadow-2xl flex items-center gap-3">
             <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                <svg className="w-3 h-3 text-black font-bold" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
             </div>
             <span className="text-emerald-100 font-medium text-sm">CV Indexed Successfully</span>
           </div>
           <p className="text-white/40 text-xs mt-2">Ready for interview session</p>
        </div>
      )}

      {/* Main Stage */}
      <main className="relative w-full h-full flex items-center justify-center p-6 z-10">
        
        {/* Video Frame */}
        <div className={`
            relative overflow-hidden shadow-2xl bg-black transition-all duration-1000 ease-[cubic-bezier(0.25,1,0.5,1)]
            ${getContainerStyle()}
            ${isRecording ? 'ring-1 ring-rose-500/50 shadow-[0_0_50px_-10px_rgba(244,63,94,0.3)] rounded-[20px]' : 'ring-1 ring-white/10 rounded-[32px]'}
          `}
        >
          
          {/* Source Video (Hidden) */}
          <video ref={videoRef} className="absolute opacity-0 pointer-events-none" muted playsInline />
          
          {/* Rendering Canvas */}
          <canvas ref={canvasRef} className={`w-full h-full object-contain bg-[#0a0a0a] transition-opacity duration-500 ${isPaused ? 'opacity-60' : 'opacity-100'}`} />

          {/* Camera Loading Shimmer */}
          {isInitializing && permissionGranted && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0a0a0a]">
              <div className="relative w-full h-full overflow-hidden">
                <div className="absolute inset-0 shimmer-bg animate-shimmer" />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="w-12 h-12 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
                  <span className="text-white/40 text-xs mt-4 tracking-widest uppercase">Initializing Camera</span>
                </div>
              </div>
            </div>
          )}

          {/* Recording HUD (Timer + Audio Visualization) */}
          <RecordingHUD isRecording={isRecording} isPaused={isPaused} audioLevel={audioLevel} />

          {/* Permission Overlay (camera/mic) */}
          {!permissionGranted && (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-black/60 backdrop-blur-xl border border-white/10 rounded-2xl p-6 text-center shadow-2xl">
                <h3 className="text-lg font-accent font-medium text-white">Camera & Microphone Required</h3>
                <p className="text-sm text-white/60 mt-2 leading-relaxed">
                  Please allow camera and microphone access to record and get live AI follow-ups.
                </p>
                {permissionError && (
                  <p className="text-[11px] text-white/40 mt-3 break-words">
                    {permissionError}
                  </p>
                )}
                <div className="flex items-center justify-center gap-3 mt-5">
                  <button
                    onClick={initCamera}
                    className="px-5 py-2 rounded-full bg-white text-black text-sm font-medium hover:bg-neutral-100 transition-colors"
                  >
                    Retry
                  </button>
                </div>
                <p className="text-[11px] text-white/35 mt-4">
                  If you previously denied access, re-enable it in your browser site settings.
                </p>
              </div>
            </div>
          )}
          
          {/* Paused Overlay */}
          {isPaused && (
            <div className="absolute inset-0 flex items-center justify-center z-20 animate-fade-in">
              <div className="bg-black/40 backdrop-blur-md border border-white/10 px-6 py-3 rounded-full shadow-2xl">
                <span className="text-sm font-bold tracking-[0.3em] text-white uppercase">Recording Paused</span>
              </div>
            </div>
          )}

          {/* Overlays */}
          <PromptOverlay 
            text={currentPrompt} 
            isVisible={!!currentPrompt && !showVibeSelector && !recordedUrl && !showCvModal} 
            isFollowUp={isFollowUp} 
          />

          {/* Status Indicators (Thinking / Listening) */}
          {(!showVibeSelector && !recordedUrl) && (
             <div className="absolute top-8 right-8 z-40 flex flex-col items-end gap-2 pointer-events-none">
               
               {/* AI Thinking */}
               {isProcessingAI && (
                 <div className="flex items-center gap-3 bg-black/30 backdrop-blur-md px-4 py-2 rounded-full border border-white/5 animate-fade-in">
                   <div className="flex gap-1.5">
                     <div className="w-1 h-1 bg-white/80 rounded-full animate-[bounce_1s_infinite_0ms]" />
                     <div className="w-1 h-1 bg-white/80 rounded-full animate-[bounce_1s_infinite_200ms]" />
                     <div className="w-1 h-1 bg-white/80 rounded-full animate-[bounce_1s_infinite_400ms]" />
                   </div>
                   <span className="text-[10px] font-semibold text-white/60 uppercase tracking-widest">Thinking</span>
                 </div>
               )}

               {/* User Speaking - Minimal indicator */}
               {isRecording && isSpeaking && !isProcessingAI && !isPaused && (
                 <div className="flex items-center gap-2 bg-white/5 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 animate-fade-in">
                    <div className="flex items-center gap-0.5 h-3">
                      <div className="w-0.5 bg-white/70 rounded-full animate-[pulse_0.5s_ease-in-out_infinite] h-2" />
                      <div className="w-0.5 bg-white/70 rounded-full animate-[pulse_0.5s_ease-in-out_infinite_0.1s] h-3" />
                      <div className="w-0.5 bg-white/70 rounded-full animate-[pulse_0.5s_ease-in-out_infinite_0.2s] h-1.5" />
                      <div className="w-0.5 bg-white/70 rounded-full animate-[pulse_0.5s_ease-in-out_infinite_0.3s] h-2.5" />
                    </div>
                    <span className="text-[9px] font-semibold text-white/50 uppercase tracking-widest">Listening</span>
                 </div>
               )}
             </div>
          )}

          {/* Vibe Modal */}
          {showVibeSelector && !recordedUrl && !showCvModal && (
            <VibeSelector onSelect={handleVibeSelect} aspectRatio={ratio} />
          )}

          {/* PLAYBACK / REVIEW OVERLAY (Replaces Success View) */}
          {recordedUrl && !showSaveConfirm && (
            <div className="absolute inset-0 bg-[#050505]/95 backdrop-blur-xl z-50 flex flex-col items-center justify-center p-4 animate-fade-in">
               
               {/* Header */}
               <div className="text-center mb-4 md:mb-6 animate-slide-down-fade">
                 <h2 className="text-2xl md:text-3xl font-accent text-white tracking-tight">Review Entry</h2>
                 <p className="text-white/30 text-xs md:text-sm uppercase tracking-widest mt-1">Watch before saving</p>
               </div>

               {/* Video Player Container */}
               <div className={`
                  relative overflow-hidden shadow-2xl rounded-2xl bg-black border border-white/10 animate-scale-in
                  ${getPlaybackContainerStyle()}
               `}>
                  <video 
                    src={recordedUrl} 
                    className="w-full h-full object-cover"
                    controls
                    playsInline
                    autoPlay
                  />
               </div>

               {/* Session Summary */}
               <div className="w-full max-w-3xl mt-6 md:mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 animate-slide-up-fade" style={{ animationDelay: '120ms' }}>
                 <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-5 shadow-2xl">
                   <div className="flex items-center justify-between">
                     <h3 className="text-sm font-semibold tracking-wide text-white/90">Session Summary</h3>
                     <span className="text-[10px] uppercase tracking-[0.25em] text-white/30">Interview Prep</span>
                   </div>
                   <div className="grid grid-cols-2 gap-3 mt-4">
                     <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                       <p className="text-[10px] uppercase tracking-widest text-white/40">Duration</p>
                       <p className="text-lg font-accent text-white">{sessionSummary.durationLabel}</p>
                     </div>
                     <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                       <p className="text-[10px] uppercase tracking-widest text-white/40">WPM</p>
                       <p className="text-lg font-accent text-white">{sessionSummary.wpm || 0}</p>
                     </div>
                     <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                       <p className="text-[10px] uppercase tracking-widest text-white/40">Words</p>
                       <p className="text-lg font-accent text-white">{sessionSummary.words}</p>
                     </div>
                     <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                       <p className="text-[10px] uppercase tracking-widest text-white/40">Questions</p>
                       <p className="text-lg font-accent text-white">{sessionSummary.promptCount}</p>
                     </div>
                   </div>
                 </div>
                 <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-5 shadow-2xl">
                   <h3 className="text-sm font-semibold tracking-wide text-white/90">Coach Notes</h3>
                   <div className="mt-4 space-y-2 text-xs text-white/70">
                     {sessionSummary.coachNotes.map((note, idx) => (
                       <div key={idx} className="flex items-start gap-2">
                         <span className="mt-1 inline-block w-1.5 h-1.5 rounded-full bg-emerald-400/80" />
                         <span>{note}</span>
                       </div>
                     ))}
                   </div>
                   <div className="mt-4 text-[10px] uppercase tracking-widest text-white/30">
                     Filler Rate: {sessionSummary.fillerRate}%
                   </div>
                 </div>
               </div>
               
               {/* Actions */}
               <div className="flex flex-wrap items-center justify-center gap-4 mt-8 animate-slide-up-fade" style={{ animationDelay: '200ms' }}>
                  <button 
                    onClick={discardVideo}
                    className="btn-press focus-ring px-6 py-3 md:px-8 md:py-3 rounded-full border border-white/10 text-white/60 hover:bg-white/5 hover:text-white transition-all duration-300 font-medium text-sm tracking-wide"
                  >
                    Discard
                  </button>
                  <button 
                    onClick={downloadTranscript}
                    disabled={!transcript.trim()}
                    className="btn-press focus-ring px-6 py-3 md:px-8 md:py-3 rounded-full border border-white/10 text-white/80 hover:bg-white/5 hover:text-white transition-all duration-300 font-medium text-sm tracking-wide disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Download Transcript
                  </button>
                  <button 
                    onClick={handleDownloadPack}
                    className="btn-press focus-ring group px-6 py-3 md:px-8 md:py-3 rounded-full bg-white text-black font-semibold hover:bg-neutral-100 hover:scale-105 active:scale-95 transition-all duration-300 flex items-center gap-2 text-sm tracking-wide shadow-[0_0_30px_-10px_rgba(255,255,255,0.3)]"
                  >
                    <span>Download Session Pack</span>
                    <svg className="w-4 h-4 group-hover:translate-y-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                  </button>
                  <button 
                    onClick={handleSaveVideo}
                    className="btn-press focus-ring px-6 py-3 md:px-8 md:py-3 rounded-full border border-white/10 text-white/70 hover:bg-white/5 hover:text-white transition-all duration-300 font-medium text-sm tracking-wide"
                  >
                    Video Only
                  </button>
               </div>

               <p className="text-white/30 text-[10px] mt-4 tracking-wider">
                 Session pack includes video, transcript, and report.
               </p>

               {/* Keyboard hint */}
               <p className="text-white/20 text-[10px] mt-3 tracking-wider">
                 Press <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white/40 font-mono text-[9px]">ESC</kbd> to go back
               </p>
            </div>
          )}

          {/* Save Confirmation Overlay */}
          {showSaveConfirm && (
            <div className="absolute inset-0 bg-[#050505] z-50 flex flex-col items-center justify-center animate-fade-in">
              <div className="animate-scale-in flex flex-col items-center">
                <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mb-6">
                  <svg className="w-10 h-10 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h2 className="text-2xl md:text-3xl font-accent text-white mb-2">{saveConfirmTitle}</h2>
                <p className="text-white/40 text-sm">{saveConfirmMessage}</p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Dock */}
      {!recordedUrl && !showCvModal && (
        <div className="absolute bottom-8 left-0 right-0 flex flex-col items-center z-50 pointer-events-none gap-3">
          
          {/* Keyboard Hints (shown when not recording) */}
          {!isRecording && permissionGranted && !showVibeSelector && (
            <div className="pointer-events-none animate-fade-in">
              <p className="text-white/20 text-[10px] tracking-wider">
                Press <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white/40 font-mono text-[9px]">Space</kbd> to start recording
              </p>
            </div>
          )}

          <div className={`
              pointer-events-auto
              flex items-center gap-6 px-6 py-3
              bg-black/60 backdrop-blur-xl border border-white/10 rounded-full shadow-2xl
              transition-all duration-500 ease-smooth
              ${isRecording ? 'translate-y-0 bg-black/80 border-rose-500/20 px-6 gap-6' : 'hover:scale-[1.02]'}
            `}
          >
             {/* Left Side Controls: Aspect Ratio OR Pause Button */}
             <div className="flex items-center justify-end transition-all duration-500 origin-right"> 
                 {isRecording ? (
                    <button 
                      onClick={isPaused ? handleResumeRecording : handlePauseRecording}
                      className={`
                        btn-press focus-ring w-10 h-10 rounded-full flex items-center justify-center text-white transition-all duration-300 animate-fade-in
                        ${isPaused ? 'bg-white text-black hover:bg-neutral-100' : 'bg-white/10 hover:bg-white/20 border border-white/10'}
                      `}
                      title={isPaused ? "Resume (P)" : "Pause (P)"}
                    >
                       {isPaused ? (
                         <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                       ) : (
                         <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
                       )}
                    </button>
                 ) : (
                    <AspectRatioSelector currentRatio={ratio} onSelect={setRatio} disabled={isRecording} />
                 )}
             </div>

             {/* Shutter Button (Center) */}
             <button 
                onClick={isRecording ? handleStopRecording : handleStartRecording}
                disabled={!permissionGranted}
                className="relative group focus:outline-none focus-ring rounded-full disabled:opacity-50 disabled:cursor-not-allowed"
                title={isRecording ? "Stop Recording (Space)" : "Start Recording (Space)"}
             >
                <div className={`
                  w-16 h-16 rounded-full border-[4px] transition-all duration-300 flex items-center justify-center
                  ${isRecording 
                    ? 'border-white/20 scale-110' 
                    : 'border-white/90 group-hover:border-white group-active:scale-95'}
                `}>
                  <div className={`
                    transition-all duration-300 ease-spring
                    ${isRecording 
                      ? 'w-6 h-6 bg-rose-500 rounded-md animate-pulse-recording' 
                      : 'w-14 h-14 bg-white rounded-full group-hover:scale-90 group-active:scale-85'}
                  `} />
                </div>
                
                {/* Recording ring animation */}
                {isRecording && !isPaused && (
                  <div className="absolute inset-0 rounded-full border-2 border-rose-500/50 animate-ping pointer-events-none" />
                )}
             </button>

             {/* Right Side Controls: Vibe Toggle / Next / CV */}
             <div className="transition-all duration-500 origin-right flex items-center justify-start gap-2">
               {isRecording ? (
                  <button
                    onClick={() => triggerFollowUp(true)}
                    disabled={isProcessingAI}
                    className={`
                      btn-press focus-ring flex items-center gap-2 px-4 py-2 rounded-full 
                      bg-white/10 hover:bg-white/20 border border-white/10 text-white 
                      transition-all duration-300 animate-fade-in
                      disabled:opacity-50 disabled:cursor-not-allowed
                    `}
                    title="Next Question (N)"
                  >
                    <span className="text-xs font-medium hidden md:inline">Next</span>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
                  </button>
               ) : (
                 <>
                   {/* Vibe Selector Button */}
                   <button 
                      onClick={() => setShowVibeSelector(true)}
                      className="btn-press focus-ring w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 hover:scale-105 active:scale-95 transition-all"
                      title="Change Vibe"
                    >
                       <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
                   </button>

                   {/* CV Upload Button */}
                   <button 
                      onClick={() => setShowCvModal(true)}
                      className="btn-press focus-ring w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 hover:scale-105 active:scale-95 transition-all"
                      title="Upload CV for Interview"
                    >
                       <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                   </button>
                 </>
               )}
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IntervoApp;
