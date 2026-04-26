'use client';

import React, { useEffect, useState, useRef } from 'react';

interface Props {
  isRecording: boolean;
  isPaused: boolean;
  audioLevel: number; // Normalized 0-1.
}

const RecordingHUD: React.FC<Props> = ({ isRecording, isPaused, audioLevel }) => {
  const [elapsed, setElapsed] = useState(0);
  const startTimeRef = useRef<number>(0);
  const pausedAtRef = useRef<number>(0);

  // Timer logic.
  useEffect(() => {
    if (!isRecording) {
      setElapsed(0);
      startTimeRef.current = 0;
      pausedAtRef.current = 0;
      return;
    }

    if (isPaused) {
      pausedAtRef.current = elapsed;
      return;
    }

    // Starting or resuming.
    if (startTimeRef.current === 0) {
      startTimeRef.current = Date.now() - pausedAtRef.current * 1000;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      const newElapsed = Math.floor((now - startTimeRef.current) / 1000);
      setElapsed(newElapsed);
    }, 100);

    return () => clearInterval(interval);
  }, [isRecording, isPaused, elapsed]);

  // Format time as MM:SS.
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isRecording) return null;

  // Generate bar heights from audio level with a bit of randomness.
  const generateBarHeight = (index: number) => {
    const base = isPaused ? 0.15 : Math.max(0.15, audioLevel);
    const variance = isPaused ? 0 : 0.3;
    const randomFactor = Math.sin(Date.now() / 200 + index * 1.5) * variance;
    return Math.min(1, Math.max(0.1, base + randomFactor));
  };

  return (
    <div className="absolute top-6 left-6 z-40 animate-fade-in">
      <div className="flex items-center gap-4 bg-black/40 backdrop-blur-xl px-4 py-2.5 rounded-2xl border border-white/10 shadow-lg">
        
        {/* Recording indicator dot */}
        <div className="relative flex items-center justify-center">
          <div className={`
            w-2.5 h-2.5 rounded-full 
            ${isPaused ? 'bg-amber-400' : 'bg-rose-500'}
            ${!isPaused && 'recording-pulse'}
          `} />
          {!isPaused && (
            <div className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping opacity-75" />
          )}
        </div>

        {/* Timer display */}
        <div className="flex items-baseline gap-1">
          <span className="text-white font-mono text-lg font-medium tabular-nums tracking-tight">
            {formatTime(elapsed)}
          </span>
          {isPaused && (
            <span className="text-amber-400 text-[10px] font-semibold uppercase tracking-wider ml-1 animate-pulse">
              Paused
            </span>
          )}
        </div>

        {/* Audio visualizer bars */}
        <div className="flex items-end gap-[3px] h-5 ml-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="audio-bar w-[3px] bg-white/70 rounded-full transition-all duration-75"
              style={{
                height: `${generateBarHeight(i) * 20}px`,
                opacity: isPaused ? 0.3 : 0.8,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default RecordingHUD;

