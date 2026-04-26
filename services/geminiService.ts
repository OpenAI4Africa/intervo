import { Vibe, CvContext } from "@/types";

type GeminiResponse = { text?: string; error?: string };

const postGemini = async (payload: Record<string, unknown>) => {
  const response = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as GeminiResponse;
  if (!response.ok || !data?.text) {
    const message = data?.error || 'Gemini request failed';
    throw new Error(message);
  }
  return data.text.trim();
};

// Analyze a CV and return an opening question.
export const indexAndAnalyzeCv = async (
  cv: CvContext,
  interviewTrackId?: string
): Promise<string> => {
  try {
    return await postGemini({
      action: 'indexCv',
      cv,
      interviewTrackId,
    });
  } catch (error) {
    console.error("Error indexing CV:", error);
    return "Could you walk me through your background and experience?";
  }
};

export const generateOpeningPrompt = async (
  vibe: Vibe,
  options?: { isInterviewMode?: boolean; interviewTrackId?: string }
): Promise<string> => {
  try {
    return await postGemini({
      action: 'opening',
      vibe,
      isInterviewMode: options?.isInterviewMode,
      interviewTrackId: options?.interviewTrackId,
    });
  } catch (error) {
    console.error("Error generating opening prompt:", error);
    return "What's the most important thing on your mind right now?";
  }
};

export const generateFollowUpPrompt = async (
  lastQuestion: string,
  transcript: string,
  imageBase64?: string,
  isInterviewMode: boolean = false,
  isManualSkip: boolean = false,
  cvContext?: CvContext | null,
  interviewTrackId?: string
): Promise<string> => {
  try {
    return await postGemini({
      action: 'followup',
      lastQuestion,
      transcript,
      imageBase64,
      isInterviewMode,
      isManualSkip,
      cvContext,
      interviewTrackId,
    });
  } catch (error) {
    console.error("Error generating follow-up:", error);
    return "Tell me more about that.";
  }
};
