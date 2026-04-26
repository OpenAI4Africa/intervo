export enum AspectRatio {
  NineSixteen = '9:16',
  OneOne = '1:1',
  SixteenNine = '16:9',
  ThreeFour = '3:4',
}

export enum Vibe {
  Random = 'Random',
  Deep = 'Deep',
  Funny = 'Funny',
  DailyJournal = 'Daily',
  Storytime = 'Storytime',
  Opinion = 'Opinion',
  Interview = 'Interview', // Added specific vibe for CV mode
}

export interface PromptData {
  text: string;
  isFollowUp: boolean;
}

export interface CvContext {
  /** Original filename (optional, for debugging/UI) */
  fileName?: string;
  /** MIME type of the uploaded file (best-effort) */
  mimeType: string;
  /** Optional per-session focus/instructions */
  instructions: string;
  /** Base64 (no data: prefix) for inlineData-supported formats (pdf/images) */
  fileData?: string;
  /** Extracted plaintext for formats we parse client-side (.txt/.docx) */
  resumeText?: string;
}

export type InterviewTrackId = 'behavioral' | 'technical' | 'leadership' | 'role-specific';

export interface InterviewTrack {
  id: InterviewTrackId;
  label: string;
  description: string;
  rubric: string[];
}

// Web Speech API Types (not included in standard TS lib)
export interface IWindow extends Window {
  webkitSpeechRecognition: any;
  SpeechRecognition: any;
}

export type RecorderState = 'idle' | 'recording' | 'processing' | 'finished';
