'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { IWindow } from '@/types';

export const useSpeechRecognition = (isRecording: boolean) => {
  const [transcript, setTranscript] = useState('');
  
  // Keep finalized text in a ref so it persists without extra renders.
  const finalTranscriptRef = useRef('');
  
  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(false);
  const shouldBeRecordingRef = useRef(false);

  // Keep the recording flag in sync.
  useEffect(() => {
    shouldBeRecordingRef.current = isRecording;
  }, [isRecording]);

  const startRecognition = useCallback(() => {
    const WindowObj = window as unknown as IWindow;
    const SpeechRecognition = WindowObj.SpeechRecognition || WindowObj.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("Speech Recognition not supported in this browser.");
      return;
    }

    if (!recognitionRef.current) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        let interimContent = '';
        let newFinalContent = '';

        // SpeechRecognition sends all results; start at resultIndex to read new ones.
        // We build the view by combining finalized text with current interim.
        // For continuous mode, trust the final vs interim distinction.
        
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const result = event.results[i];
          if (result.isFinal) {
            newFinalContent += result[0].transcript;
          } else {
            interimContent += result[0].transcript;
          }
        }
        
        if (newFinalContent) {
            finalTranscriptRef.current += ' ' + newFinalContent;
            // Keep a small rolling window of final text.
            if (finalTranscriptRef.current.length > 2000) {
                finalTranscriptRef.current = finalTranscriptRef.current.slice(-2000);
            }
        }

        // Update state from final + interim, trimmed for cleanliness.
        const currentFullTranscript = (finalTranscriptRef.current + ' ' + interimContent).trim();
        setTranscript(currentFullTranscript);
      };

      recognition.onerror = (event: any) => {
        if (event.error !== 'no-speech') {
            // console.warn("Speech recognition error:", event.error);
        }
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            shouldBeRecordingRef.current = false;
        }
      };

      recognition.onend = () => {
        isListeningRef.current = false;
        
        // Restart if we should still be recording.
        // Browsers often stop after long silence.
        if (shouldBeRecordingRef.current) {
          setTimeout(() => {
             if (shouldBeRecordingRef.current && recognitionRef.current) {
                try {
                   recognitionRef.current.start();
                   isListeningRef.current = true;
                   console.debug("Recognition restarted automatically");
                } catch (e) {
                   // Ignore transient start errors.
                }
             }
          }, 100);
        }
      };
      
      recognitionRef.current = recognition;
    }

    if (!isListeningRef.current) {
        try {
            recognitionRef.current.start();
            isListeningRef.current = true;
        } catch (e) {
            console.warn("Could not start recognition:", e);
        }
    }
  }, []);

  const stopRecognition = useCallback(() => {
    if (recognitionRef.current) {
      shouldBeRecordingRef.current = false; // Mark as intentional stop.
      recognitionRef.current.stop();
      isListeningRef.current = false;
    }
  }, []);

  const resetTranscript = useCallback(() => {
      finalTranscriptRef.current = '';
      setTranscript('');
  }, []);

  useEffect(() => {
    if (isRecording) {
      resetTranscript();
      startRecognition();
    } else {
      stopRecognition();
    }
  }, [isRecording, startRecognition, stopRecognition, resetTranscript]);

  return { transcript, resetTranscript };
};