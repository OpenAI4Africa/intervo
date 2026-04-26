'use client';

import React from 'react';

interface Props {
  step: number;
  onNext: () => void;
  onSkip: () => void;
  onFinish: () => void;
}

const OnboardingTour: React.FC<Props> = ({ step, onNext, onSkip, onFinish }) => {
  // Configuration for each step of the tour.
  const steps = [
    {
      title: "Welcome to Intervo",
      description: "Your intelligent AI interview coach. I'm here to help you practice and tell your story.",
      position: "center", // Center screen.
      action: "Get Started",
      highlightArea: null
    },
    {
      title: "Set the Tone",
      description: "Start by choosing a Vibe or upload your CV for a tailored interview session.",
      position: "top-center", // Near the vibe selector header.
      action: null, // No button; waits for user interaction.
      waitingForInteraction: true
    },
    {
      title: "Frame & Record",
      description: "Choose your aspect ratio (Cinematic, TikTok, Square) and tap the button to start.",
      position: "bottom", // Above the dock.
      action: "Next",
      highlightArea: "dock"
    },
    {
      title: "AI Interviewer",
      description: "I'll listen while you speak. If you pause, I'll ask thoughtful follow-up questions to keep the session flowing.",
      position: "center",
      action: "Start Session",
      highlightArea: "prompt"
    }
  ];

  const currentStep = steps[step];

  if (!currentStep) return null;

  // Calculate positioning styles based on the "position" config.
  const getPositionClasses = () => {
    switch (currentStep.position) {
      case 'center':
        return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
      case 'top-center':
        return 'top-[15%] left-1/2 -translate-x-1/2';
      case 'bottom':
        return 'bottom-32 left-1/2 -translate-x-1/2';
      default:
        return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
    }
  };

  return (
    <div className="fixed inset-0 z-[60] pointer-events-none">
      
      {/* Backdrop Spotlight Effect (Dims the rest of the screen) */}
      <div className="absolute inset-0 bg-black/40 transition-opacity duration-500" />

      {/* Tour Card */}
      <div 
        className={`
          absolute pointer-events-auto
          w-[90%] max-w-md
          p-6 rounded-3xl
          bg-[#0f0f0f]/90 backdrop-blur-xl border border-white/10 shadow-2xl
          flex flex-col gap-4
          transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]
          ${getPositionClasses()}
          animate-slide-up-fade
        `}
      >
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
             <span className="flex items-center justify-center w-6 h-6 rounded-full bg-white text-[10px] font-bold text-black">
               {step + 1}
             </span>
             <h3 className="text-xl font-accent font-medium text-white">
               {currentStep.title}
             </h3>
          </div>
          <button 
            onClick={onSkip}
            className="text-xs text-white/40 hover:text-white transition-colors px-2 py-1"
          >
            Skip
          </button>
        </div>

        {/* Content */}
        <p className="text-sm text-white/70 leading-relaxed font-light">
          {currentStep.description}
        </p>

        {/* Actions */}
        <div className="flex items-center justify-between mt-2">
          {/* Step Dots */}
          <div className="flex gap-1.5">
            {steps.map((_, idx) => (
              <div 
                key={idx} 
                className={`w-1.5 h-1.5 rounded-full transition-colors ${idx === step ? 'bg-white' : 'bg-white/20'}`} 
              />
            ))}
          </div>

          {/* Primary Button */}
          {!currentStep.waitingForInteraction && (
            <button
              onClick={step === steps.length - 1 ? onFinish : onNext}
              className="
                px-5 py-2 rounded-full 
                bg-white text-black text-sm font-medium 
                hover:bg-neutral-100 transition-colors
                shadow-[0_0_20px_-5px_rgba(255,255,255,0.3)]
              "
            >
              {currentStep.action}
            </button>
          )}
          
          {currentStep.waitingForInteraction && (
             <span className="text-xs text-white/50 animate-pulse">
               Select an option to continue...
             </span>
          )}
        </div>
        
        {/* Decorative arrow if needed (simplified) */}
        {currentStep.position === 'bottom' && (
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-[#0f0f0f] rotate-45 border-r border-b border-white/10" />
        )}
      </div>
    </div>
  );
};

export default OnboardingTour;
