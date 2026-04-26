'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { AspectRatio } from '@/types';
import { RESOLUTION_HEIGHT } from '@/constants';

export const useVideoRecorder = (selectedRatio: AspectRatio) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number>(0);
  const chunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioAnimationRef = useRef<number>(0);
  const initInFlightRef = useRef(false);
  const devSkipCleanupRef = useRef(true);
  
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isInitializing, setIsInitializing] = useState(true);

  // Initialize camera and audio capture.
  const initCamera = useCallback(async () => {
    if (initInFlightRef.current) return;
    initInFlightRef.current = true;
    try {
      setPermissionError(null);
      setIsInitializing(true);
      
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            facingMode: "user"
        },
        audio: true
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        // Start playback so frames are available for the canvas.
        await videoRef.current.play().catch(e => console.error("Video play error:", e));
      }
      streamRef.current = stream;
      
      // Set up audio analysis for visualization.
      try {
        const audioContext = new AudioContext();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;
        
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);
        
        audioContextRef.current = audioContext;
        analyserRef.current = analyser;
      } catch (audioErr) {
        console.warn("Audio analysis setup failed:", audioErr);
      }
      
      setPermissionGranted(true);
      setIsInitializing(false);
    } catch (err) {
      console.error("Error accessing camera:", err);
      setPermissionGranted(false);
      setIsInitializing(false);
      const e = err as any;
      const name = typeof e?.name === 'string' ? e.name : 'PermissionError';
      const message = typeof e?.message === 'string' ? e.message : 'Permission denied';
      setPermissionError(`${name}: ${message}`);
    } finally {
      initInFlightRef.current = false;
    }
  }, []);

  // Draw the video frame onto the canvas with aspect-correct crop.
  const drawFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    const vWidth = video.videoWidth;
    const vHeight = video.videoHeight;

    if (vWidth === 0 || vHeight === 0) {
        animationFrameRef.current = requestAnimationFrame(drawFrame);
        return;
    }

    // Calculate target dimensions for the selected ratio.
    let targetW, targetH;
    const height = RESOLUTION_HEIGHT; // Fixed height keeps output consistent.

    switch (selectedRatio) {
      case AspectRatio.NineSixteen:
        targetH = height;
        targetW = height * (9 / 16);
        break;
      case AspectRatio.OneOne:
        targetH = height;
        targetW = height;
        break;
      case AspectRatio.ThreeFour:
        targetH = height;
        targetW = height * (3 / 4);
        break;
      case AspectRatio.SixteenNine:
      default:
        targetH = height;
        targetW = height * (16 / 9);
        break;
    }

    // Resize the canvas if the target size changed.
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    // Center-crop the source to cover the target area.
    const sourceRatio = vWidth / vHeight;
    const targetRatio = targetW / targetH;

    let sWidth, sHeight, sx, sy;

    if (sourceRatio > targetRatio) {
        // Source is wider than target; crop width.
        sHeight = vHeight;
        sWidth = sHeight * targetRatio;
        sy = 0;
        sx = (vWidth - sWidth) / 2;
    } else {
        // Source is taller than target (rare for webcam); crop height.
        sWidth = vWidth;
        sHeight = sWidth / targetRatio;
        sx = 0;
        sy = (vHeight - sHeight) / 2;
    }

    // Mirror horizontally for a natural selfie view.
    ctx.save();
    ctx.translate(targetW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, sWidth, sHeight, 0, 0, targetW, targetH);
    ctx.restore();

    animationFrameRef.current = requestAnimationFrame(drawFrame);
  }, [selectedRatio]);

  // Start/stop the render loop.
  useEffect(() => {
    if (permissionGranted) {
      animationFrameRef.current = requestAnimationFrame(drawFrame);
    }
    return () => cancelAnimationFrame(animationFrameRef.current);
  }, [permissionGranted, drawFrame]);

  // Sample audio levels while recording.
  useEffect(() => {
    if (!isRecording || isPaused || !analyserRef.current) {
      setAudioLevel(0);
      return;
    }

    const analyser = analyserRef.current;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    const sampleAudio = () => {
      analyser.getByteFrequencyData(dataArray);
      // Use RMS for a smoother level estimate.
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i] * dataArray[i];
      }
      const rms = Math.sqrt(sum / dataArray.length);
      // Normalize to 0-1 (255 is max byte value).
      const normalized = Math.min(1, rms / 128);
      setAudioLevel(normalized);
      
      audioAnimationRef.current = requestAnimationFrame(sampleAudio);
    };

    sampleAudio();
    return () => cancelAnimationFrame(audioAnimationRef.current);
  }, [isRecording, isPaused]);


  const startRecording = useCallback(() => {
    if (!canvasRef.current || !streamRef.current) return;

    chunksRef.current = [];
    
    // Capture stream from the canvas at 30fps.
    const canvasStream = canvasRef.current.captureStream(30);
    
    // Add the original audio track.
    const audioTrack = streamRef.current.getAudioTracks()[0];
    if (audioTrack) {
      canvasStream.addTrack(audioTrack);
    }

    const recorder = new MediaRecorder(canvasStream, {
        mimeType: 'video/webm;codecs=vp9' // Widely supported in Chrome/Firefox.
    });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    recorder.onstop = () => {
      // Use video/webm for playback compatibility.
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      setRecordedUrl(url);
    };

    recorder.start();
    mediaRecorderRef.current = recorder;
    setIsRecording(true);
    setIsPaused(false);
  }, []);

  const pauseRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
    }
  }, []);

  const resumeRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsPaused(false);
    }
  }, []);

  const downloadVideo = useCallback(() => {
    if (recordedUrl) {
      const a = document.createElement('a');
      a.href = recordedUrl;
      // Keep the requested .mp4 extension for downloads.
      a.download = `intervo-session-${new Date().toISOString()}.mp4`;
      a.click();
    }
  }, [recordedUrl]);

  const discardVideo = useCallback(() => {
      setRecordedUrl(null);
      chunksRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }
    };
  }, [recordedUrl]);

  useEffect(() => {
    return () => {
      if (process.env.NODE_ENV === 'development' && devSkipCleanupRef.current) {
        devSkipCleanupRef.current = false;
        return;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
    };
  }, []);

  // Helper to snapshot a frame for Gemini.
  const takeSnapshot = useCallback((): string | undefined => {
    if (canvasRef.current) {
      // Reduced quality keeps API calls fast.
      return canvasRef.current.toDataURL('image/jpeg', 0.6);
    }
    return undefined;
  }, []);

  return {
    videoRef,
    canvasRef,
    isRecording,
    isPaused,
    recordedUrl,
    permissionGranted,
    permissionError,
    isInitializing,
    audioLevel,
    initCamera,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    downloadVideo,
    discardVideo,
    takeSnapshot
  };
};
