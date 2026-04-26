'use client';

import React, { useState } from 'react';
import { Vibe, AspectRatio } from '@/types';
import { VIBES } from '@/constants';

interface Props {
  onSelect: (vibe: Vibe) => void;
  aspectRatio: AspectRatio;
}

const VibeSelector: React.FC<Props> = ({ onSelect, aspectRatio }) => {
  const [hoveredVibe, setHoveredVibe] = useState<string | null>(null);

  // Only show tooltips in narrow ratios where text truncates.
  const showTooltips = aspectRatio !== AspectRatio.SixteenNine;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-xl animate-fade-in p-4 overflow-hidden">
      <div className="relative w-full h-full max-w-5xl mx-auto flex flex-col items-center justify-center overflow-y-auto no-scrollbar">
        
        {/* Header - Responsive sizing */}
        <div className="text-center mb-6 md:mb-12 space-y-2 md:space-y-4 animate-slide-up-fade flex-shrink-0 px-2">
          <h2 className="text-2xl sm:text-3xl md:text-5xl lg:text-6xl font-accent font-bold text-white tracking-tight">
            Set the Scene
          </h2>
          <p className="text-sm md:text-lg text-white/50 font-light max-w-lg mx-auto leading-relaxed">
            Select a direction for your journal entry today.
          </p>
        </div>
        
        {/* Grid - Responsive columns based on container width */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-4 w-full px-2 flex-shrink-0">
          {VIBES.map((vibe, index) => {
            const isHovered = hoveredVibe === vibe.value && showTooltips;
            
            return (
              <button
                key={vibe.value}
                onClick={() => onSelect(vibe.value)}
                onMouseEnter={() => setHoveredVibe(vibe.value)}
                onMouseLeave={() => setHoveredVibe(null)}
                style={{ animationDelay: `${index * 50}ms` }}
                className={`
                  group relative overflow-visible
                  h-20 sm:h-24 md:h-28 lg:h-32 rounded-xl md:rounded-2xl
                  border border-white/5 bg-white/[0.02]
                  transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]
                  hover:bg-white/[0.08] hover:border-white/20 hover:scale-[1.02]
                  active:scale-[0.98]
                  animate-slide-up-fade
                  flex items-center px-4 md:px-6 gap-3 md:gap-5 text-left
                `}
              >
                {/* Tooltip - Only in narrow modes. Clamped to card width so it can't clip. */}
                {showTooltips && (
                  <div
                    className={`
                      absolute bottom-full left-3 right-3 mb-2 pointer-events-none z-50
                      transition-all duration-200 ease-out
                      ${isHovered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'}
                    `}
                  >
                    <div className="relative bg-black/95 backdrop-blur-md border border-white/10 rounded-lg px-3 py-2 shadow-xl">
                      <div className="text-xs font-medium text-white">{vibe.label}</div>
                      <div className="text-[10px] text-white/50 mt-0.5 leading-snug">
                        {vibe.description}
                      </div>

                      {/* Tooltip Arrow (points to the icon) */}
                      <div className="absolute top-full left-6 -mt-px">
                        <div className="w-2 h-2 bg-black/95 border-r border-b border-white/10 rotate-45" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Icon Container */}
                <div className={`
                  relative w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center text-white/80 flex-shrink-0
                  bg-white/5 border border-white/10
                  group-hover:bg-white/10 group-hover:text-white group-hover:scale-105 
                  transition-all duration-500
                `}>
                  {getIcon(vibe.value)}
                </div>

                {/* Text - Responsive sizing */}
                <div className="flex flex-col z-10 min-w-0">
                   <span className="text-base md:text-lg lg:text-xl font-medium text-white tracking-wide group-hover:text-white transition-colors truncate">
                     {vibe.label}
                   </span>
                   <span className="text-xs md:text-sm text-white/40 group-hover:text-white/60 transition-colors truncate">
                     {vibe.description}
                   </span>
                </div>
                
                {/* Subtle Glow */}
                <div className="absolute -right-10 -bottom-10 w-32 h-32 bg-white opacity-0 group-hover:opacity-5 blur-2xl transition-opacity duration-700" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// Helper to render SVG icons.
function getIcon(vibe: string) {
  const className = "w-5 h-5 md:w-6 md:h-6 lg:w-7 lg:h-7 stroke-[1.5]";
  switch (vibe) {
    case 'Deep':
      return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
    case 'Funny':
      return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
    case 'Daily':
      return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>;
    case 'Storytime':
      return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>;
    case 'Opinion':
      return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>;
    case 'Random':
      return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>;
    default:
      return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>;
  }
}

export default VibeSelector;
