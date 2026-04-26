'use client';

import React, { useEffect, useState, useRef } from 'react';

interface Props {
  text: string;
  isVisible: boolean;
  isFollowUp?: boolean;
}

const PromptOverlay: React.FC<Props> = ({ text, isVisible, isFollowUp }) => {
  const [displayedWords, setDisplayedWords] = useState<string[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);
  const prevTextRef = useRef<string>('');

  // Animate words when the text changes.
  useEffect(() => {
    if (!text || text === prevTextRef.current) return;
    
    prevTextRef.current = text;
    const words = text.split(' ');
    setDisplayedWords([]);
    setIsAnimating(true);

    // Stagger word appearance.
    words.forEach((_, index) => {
      setTimeout(() => {
        setDisplayedWords(prev => [...prev, words[index]]);
        if (index === words.length - 1) {
          setTimeout(() => setIsAnimating(false), 200);
        }
      }, index * 60); // 60ms between each word.
    });

    return () => {
      // Cleanup happens when state resets on the next text change.
    };
  }, [text]);

  return (
    <div className={`
      absolute z-30 pointer-events-none
      left-0 right-0 mx-auto
      w-[95%] sm:w-[90%] md:w-[85%] lg:w-[80%]
      flex flex-col items-center text-center
      transition-all duration-700 ease-smooth
      ${isVisible 
        ? 'opacity-100 translate-y-0 top-[10%] sm:top-[12%] md:top-[15%] lg:top-[20%]' 
        : 'opacity-0 translate-y-8 top-[20%] pointer-events-none'}
    `}>
      <div className={`
        relative overflow-hidden backdrop-blur-md
        px-4 py-4 sm:px-6 sm:py-5 md:px-8 md:py-6 rounded-2xl md:rounded-3xl
        ${isFollowUp 
           ? 'bg-white/[0.03] border border-white/15 shadow-[0_8px_32px_0_rgba(0,0,0,0.3)]' 
           : 'bg-white/5 border border-white/10 shadow-[0_8px_32px_0_rgba(255,255,255,0.05)]'}
        transition-all duration-500
      `}>
        {/* Decorative Quote Marks - Hidden on very small screens */}
        <span className="absolute top-1 left-2 sm:top-2 sm:left-4 text-4xl sm:text-5xl md:text-6xl font-accent text-white/[0.03] font-bold leading-none hidden sm:block select-none">"</span>
        
        <h2 className={`
          relative z-10
          font-accent font-medium leading-snug sm:leading-tight text-white drop-shadow-lg
          ${isFollowUp 
            ? 'text-lg sm:text-xl md:text-2xl lg:text-3xl text-white/90' 
            : 'text-xl sm:text-2xl md:text-3xl lg:text-5xl'}
        `}>
          {displayedWords.map((word, index) => (
            <span
              key={`${word}-${index}`}
              className="inline-block animate-fade-in-fast mr-[0.25em]"
              style={{ 
                animationDelay: `${index * 30}ms`,
                animationFillMode: 'backwards'
              }}
            >
              {word}
            </span>
          ))}
          {isAnimating && (
            <span className="inline-block w-[2px] h-[0.8em] bg-white/40 ml-1 animate-pulse align-middle" />
          )}
        </h2>

        <span className="absolute bottom-[-16px] sm:bottom-[-20px] right-2 sm:right-4 text-4xl sm:text-5xl md:text-6xl font-accent text-white/[0.03] font-bold leading-none hidden sm:block select-none">"</span>
      </div>
    </div>
  );
};

export default PromptOverlay;
