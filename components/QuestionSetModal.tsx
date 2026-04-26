'use client';

import React from 'react';
import { InterviewTrack, InterviewTrackId } from '@/types';

interface Props {
  tracks: InterviewTrack[];
  selectedId: InterviewTrackId;
  onSelect: (id: InterviewTrackId) => void;
  onClose: () => void;
}

const QuestionSetModal: React.FC<Props> = ({ tracks, selectedId, onSelect, onClose }) => {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-xl animate-fade-in p-4">
      <div className="w-full max-w-3xl rounded-3xl border border-white/10 bg-[#0b0b0b]/90 shadow-2xl p-6 md:p-8">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-xl md:text-2xl font-accent text-white tracking-tight">Interview Track</h3>
            <p className="text-xs md:text-sm text-white/50 mt-1">
              Pick a focus. We'll tune questions and follow-ups to the rubric.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-xs text-white/40 hover:text-white transition-colors px-2 py-1"
          >
            Close
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {tracks.map((track, idx) => {
            const isActive = track.id === selectedId;
            return (
              <button
                key={track.id}
                onClick={() => onSelect(track.id)}
                style={{ animationDelay: `${idx * 50}ms` }}
                className={`
                  group text-left rounded-2xl border p-4 md:p-5 transition-all duration-300
                  ${isActive ? 'border-white/40 bg-white/10' : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08] hover:border-white/20'}
                  animate-slide-up-fade
                `}
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-base md:text-lg font-semibold text-white">{track.label}</h4>
                  {isActive && (
                    <span className="text-[10px] uppercase tracking-[0.25em] text-emerald-300">Selected</span>
                  )}
                </div>
                <p className="text-xs md:text-sm text-white/60 mt-2 leading-relaxed">
                  {track.description}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {track.rubric.map((item) => (
                    <span
                      key={item}
                      className="text-[10px] uppercase tracking-widest text-white/40 border border-white/10 rounded-full px-2 py-1"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-between">
          <div className="text-[10px] uppercase tracking-[0.25em] text-white/30">
            Interview Prep Mode
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-white text-black text-sm font-medium hover:bg-neutral-100 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuestionSetModal;
