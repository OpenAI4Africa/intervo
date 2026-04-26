'use client';

import React, { useState } from 'react';
import { AspectRatio } from '@/types';
import { ASPECT_RATIOS } from '@/constants';

interface Props {
  currentRatio: AspectRatio;
  onSelect: (ratio: AspectRatio) => void;
  disabled: boolean;
}

// Get aspect ratio dimensions.
const getRatio = (ratio: AspectRatio): string => {
  switch (ratio) {
    case AspectRatio.SixteenNine: return '16:9';
    case AspectRatio.NineSixteen: return '9:16';
    case AspectRatio.OneOne: return '1:1';
    case AspectRatio.ThreeFour: return '3:4';
    default: return '';
  }
};

const AspectRatioSelector: React.FC<Props> = ({ currentRatio, onSelect, disabled }) => {
  const [hoveredRatio, setHoveredRatio] = useState<AspectRatio | null>(null);
  
  // Helper to render ratio icons.
  const getIcon = (ratio: AspectRatio) => {
    switch (ratio) {
      case AspectRatio.SixteenNine: // Landscape.
        return (
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="2" y="6" width="20" height="12" rx="2" />
          </svg>
        );
      case AspectRatio.NineSixteen: // Portrait.
        return (
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="6" y="2" width="12" height="20" rx="2" />
          </svg>
        );
      case AspectRatio.OneOne: // Square.
        return (
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="4" y="4" width="16" height="16" rx="2" />
          </svg>
        );
      case AspectRatio.ThreeFour: // 3:4.
        return (
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="5" y="3" width="14" height="18" rx="2" />
          </svg>
        );
    }
  };

  return (
    <div className={`
      relative flex items-center gap-1 bg-neutral-900/80 backdrop-blur-xl p-1 rounded-full border border-white/10 transition-all duration-300
      ${disabled ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'}
    `}>
      {ASPECT_RATIOS.map((item) => {
        const isActive = currentRatio === item.value;
        const isHovered = hoveredRatio === item.value;
        
        return (
          <button
            key={item.value}
            onClick={() => onSelect(item.value)}
            onMouseEnter={() => setHoveredRatio(item.value)}
            onMouseLeave={() => setHoveredRatio(null)}
            className={`
              group relative flex items-center justify-center w-10 h-10 rounded-full transition-all duration-300
              ${isActive ? 'bg-white text-black shadow-lg scale-100' : 'text-neutral-400 hover:bg-white/10 hover:text-white'}
            `}
          >
            {getIcon(item.value)}
            
            {/* Custom Tooltip */}
            <div className={`
              absolute bottom-full left-1/2 -translate-x-1/2 mb-3 pointer-events-none
              transition-all duration-200 ease-out
              ${isHovered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'}
            `}>
              <div className="relative bg-black/90 backdrop-blur-md border border-white/10 rounded-lg px-3 py-1.5 whitespace-nowrap shadow-xl">
                <div className="text-xs font-medium text-white">{item.label}</div>
                <div className="text-[10px] text-white/50">{getRatio(item.value)}</div>
                
                {/* Tooltip Arrow */}
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px">
                  <div className="w-2 h-2 bg-black/90 border-r border-b border-white/10 rotate-45" />
                </div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default AspectRatioSelector;
