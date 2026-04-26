import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import type { CvContext, Vibe, InterviewTrackId } from '@/types';
import { INTERVIEW_TRACKS } from '@/constants';

const MAX_TEXT_CHARS = 25_000;
const MAX_TRANSCRIPT_CHARS = 4_000;
const MAX_IMAGE_BASE64_CHARS = 2_000_000;
const MAX_FILE_BASE64_CHARS = 8_000_000;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/heic',
]);

type GeminiAction = 'indexCv' | 'opening' | 'followup';

const getApiKey = () => {
  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY');
  }
  return apiKey;
};

const safeText = (value: unknown, max: number) =>
  typeof value === 'string' ? value.slice(0, max) : '';

const getInterviewTrack = (id?: InterviewTrackId) => {
  if (!id) return INTERVIEW_TRACKS[0];
  return INTERVIEW_TRACKS.find((track) => track.id === id) ?? INTERVIEW_TRACKS[0];
};

const normalizeBase64 = (value: unknown) => {
  if (typeof value !== 'string') return '';
  const base = value.includes(',') ? value.split(',')[1] : value;
  return base.trim();
};

const inferMimeType = (fileName?: string) => {
  const ext = fileName?.toLowerCase().split('.').pop() || '';
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'heic':
      return 'image/heic';
    case 'txt':
      return 'text/plain';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    default:
      return '';
  }
};

const validateCv = (cv: CvContext) => {
  if (!cv?.mimeType || typeof cv.mimeType !== 'string') {
    throw new Error('Invalid CV payload');
  }
  if (cv.mimeType === 'application/octet-stream') {
    const inferred = inferMimeType(cv.fileName);
    if (inferred) {
      cv.mimeType = inferred;
    }
  }
  if (!ALLOWED_MIME_TYPES.has(cv.mimeType)) {
    throw new Error('Unsupported CV MIME type');
  }
  if (cv.resumeText && cv.resumeText.length > MAX_TEXT_CHARS) {
    cv.resumeText = cv.resumeText.slice(0, MAX_TEXT_CHARS);
  }
  if (cv.fileData) {
    const b64 = normalizeBase64(cv.fileData);
    if (b64.length > MAX_FILE_BASE64_CHARS) {
      throw new Error('CV file is too large');
    }
    cv.fileData = b64;
  }
  cv.instructions = safeText(cv.instructions, 500);
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = body?.action as GeminiAction | undefined;
    if (!action) {
      return NextResponse.json({ error: 'Missing action' }, { status: 400 });
    }

    const apiKey = getApiKey();
    const client = new GoogleGenAI({ apiKey });

    if (action === 'indexCv') {
      const cv = body?.cv as CvContext | undefined;
      if (!cv) {
        return NextResponse.json({ error: 'Missing CV data' }, { status: 400 });
      }
      validateCv(cv);
      const interviewTrackId = body?.interviewTrackId as InterviewTrackId | undefined;
      const track = getInterviewTrack(interviewTrackId);

      const prompt = `
        You are an expert technical recruiter and interviewer.
        I am uploading a candidate's CV/Resume.

        Track: ${track.label}
        Rubric: ${track.rubric.join(', ')}

        User's Custom Instructions for this session: "${safeText(cv.instructions, 500)}"

        Task:
        1. Analyze the CV to understand their skills and experience.
        2. Generate a customized, professional OPENING interview question based on their specific background or the custom instructions.
        3. The question should sound like the start of a high-stakes interview.
        4. Keep it under 20 words.
        5. Return ONLY the text of the question.
      `;

      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
        { text: prompt },
      ];

      if (cv.resumeText) {
        parts.push({ text: `\n\nCandidate Resume (text):\n${safeText(cv.resumeText, MAX_TEXT_CHARS)}\n` });
      } else if (cv.fileData) {
        parts.push({
          inlineData: {
            data: cv.fileData,
            mimeType: cv.mimeType,
          },
        });
      }

      const response = await client.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts },
      });
      return NextResponse.json({ text: response.text?.trim() || '' });
    }

    if (action === 'opening') {
      const vibe = (body?.vibe as Vibe) || 'Random';
      const isInterviewMode = Boolean(body?.isInterviewMode);
      const interviewTrackId = body?.interviewTrackId as InterviewTrackId | undefined;
      const track = getInterviewTrack(interviewTrackId);

      const prompt = isInterviewMode
        ? `
        You are a senior interviewer conducting a focused interview practice session.
        Generate a single, sharp opening interview question.

        Track: ${track.label}
        Rubric: ${track.rubric.join(', ')}

        Rules:
        1. Keep it under 18 words.
        2. Be specific and job-relevant.
        3. Nudge toward evidence and impact.
        4. Return ONLY the raw text of the question. No quotes.
      `
        : `
        You are a thoughtful, creative video journal prompter.
        Generate a single, engaging, short opening question for a video journal entry.

        The vibe is: ${vibe === 'Random' ? 'a random creative mix' : vibe}.

        Rules:
        1. Keep it under 15 words.
        2. Be open-ended.
        3. Make it sound like a premium interview question (like MasterClass or a high-end documentary).
        4. Return ONLY the raw text of the question. No quotes.
      `;

      const response = await client.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      return NextResponse.json({ text: response.text?.trim() || '' });
    }

    if (action === 'followup') {
      const lastQuestion = safeText(body?.lastQuestion, 500);
      const transcript = safeText(body?.transcript, MAX_TRANSCRIPT_CHARS);
      const imageBase64 = normalizeBase64(body?.imageBase64);
      const isManualSkip = Boolean(body?.isManualSkip);
      const cvContext = body?.cvContext as CvContext | null | undefined;
      const interviewTrackId = body?.interviewTrackId as InterviewTrackId | undefined;
      const track = getInterviewTrack(interviewTrackId);

      let persona = body?.isInterviewMode
        ? `You are a precise, senior interviewer running a structured interview.
        Track: ${track.label}
        Rubric: ${track.rubric.join(', ')}`
        : 'You are a deep, minimalist listener. Ask gentle, profound questions that encourage reflection.';

      if (cvContext) {
        validateCv(cvContext);
        persona = `You are a sharp, professional interviewer conducting a job interview based on the candidate's CV.
        Track: ${track.label}
        Rubric: ${track.rubric.join(', ')}
        Custom Instructions: "${safeText(cvContext.instructions, 500)}".
        Drill down into their specific claims, skills, or experiences mentioned in the CV or their previous answers.`;
      }

      const textInstruction = `
        ${persona}

        Context:
        - Previous Question: "${lastQuestion}"
        - User's Recent Answer: "${transcript}"

        Task:
        ${isManualSkip
          ? 'The user explicitly requested the NEXT question to move the interview/story forward immediately.'
          : 'The user just paused naturally.'}

        Generate a SHORT follow-up question.

        Rules:
        1. MAX 15 words. Keep it punchy.
        2. Do not repeat the previous question.
        3. Focus on the EMOTION, SPECIFIC DETAIL, or SKILL they just mentioned.
        4. If they have not said much, ask them to elaborate.
        5. Return ONLY the text.
      `;

      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
        { text: textInstruction },
      ];

      if (cvContext) {
        if (cvContext.resumeText) {
          parts.push({ text: `\n\nCandidate Resume (text):\n${safeText(cvContext.resumeText, MAX_TEXT_CHARS)}\n` });
        } else if (cvContext.fileData) {
          parts.push({
            inlineData: {
              data: cvContext.fileData,
              mimeType: cvContext.mimeType,
            },
          });
        }
      }

      if (imageBase64) {
        if (imageBase64.length > MAX_IMAGE_BASE64_CHARS) {
          return NextResponse.json({ error: 'Image is too large' }, { status: 400 });
        }
        parts.push({
          inlineData: {
            data: imageBase64,
            mimeType: 'image/jpeg',
          },
        });
      }

      const response = await client.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts },
      });
      return NextResponse.json({ text: response.text?.trim() || '' });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
