'use client';

import React from 'react';

/**
 * Intervo wordmark icon: a minimal microphone (interview = voice).
 * Single idea, geometric, works at any size. Stroke-based for clarity.
 */
function IntervoIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {/* Mic head */}
      <circle cx="12" cy="8.5" r="3.75" />
      {/* Stem */}
      <path d="M12 12.25v6" />
      {/* Base */}
      <path d="M8 19h8" />
    </svg>
  );
}

interface IntervoLogoProps {
  /** Compact: smaller text, no subtitle. Use in modals or tight spaces. */
  compact?: boolean;
  /** Optional class for the wrapper. */
  className?: string;
}

export default function IntervoLogo({ compact = false, className = '' }: IntervoLogoProps) {
  return (
    <div
      className={`flex items-center gap-3 cursor-default select-none ${className}`}
      aria-label="Intervo – AI Coach"
    >
      {/* Icon container: subtle rounded square, icon in foreground */}
      <div className="relative flex items-center justify-center shrink-0 w-10 h-10">
        <div
          className="absolute inset-0 rounded-[11px] bg-white opacity-95"
          aria-hidden
        />
        <div className="relative flex items-center justify-center w-full h-full rounded-[9px] bg-neutral-950 text-white p-1.5">
          <IntervoIcon className="w-full h-full" />
        </div>
      </div>

      <div className="flex flex-col justify-center min-w-0">
        <span
          className={`font-brand font-semibold tracking-tight text-white leading-none truncate ${
            compact ? 'text-base' : 'text-lg'
          }`}
        >
          Intervo
        </span>
        {!compact && (
          <span className="text-[10px] font-medium tracking-[0.2em] text-white/40 uppercase mt-0.5">
            AI Coach
          </span>
        )}
      </div>
    </div>
  );
}
