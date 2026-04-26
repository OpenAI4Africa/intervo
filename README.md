# Intervo

Open source interview AI coach for live practice, recording, instant feedback, and saved session exports.

<p align="center">
  <img src="docs/main.png" alt="Intervo live interview coach" width="100%" />
</p>

## Overview

Intervo helps candidates rehearse high-pressure interviews in the browser. It records camera and microphone input, listens for natural pauses, generates focused follow-up questions, and exports the session for review.

## Capabilities

- Live interview practice with AI-generated opening and follow-up questions.
- CV-aware sessions using PDF, DOCX, TXT, or image uploads.
- Interview tracks for behavioral, technical, leadership, and role-specific practice.
- Video recording with selectable aspect ratios for desktop and social formats.
- Downloadable video, transcript, and markdown session report.

<p align="center">
  <img src="docs/sub.png" alt="Intervo interview features" width="100%" />
</p>

## Stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- Google Gemini
- Web Speech API
- MediaRecorder API

## Local Development

### Prerequisites

- Node.js 20 or newer
- A Gemini API key
- A Chromium-based browser for the best speech recognition support
- Camera and microphone permissions enabled

### Setup

Clone the repository:

```bash
git clone https://github.com/OpenAI4Africa/intervo.git
cd intervo
```

Install dependencies:

```bash
npm install
```

Create a local environment file:

```bash
GEMINI_API_KEY=your_gemini_api_key
```

Save it as `.env.local` in the project root.

Run the app:

```bash
npm run dev
```

Intervo runs on `http://localhost:5135`.

### Browser Access

When the app opens, allow camera and microphone access. Intervo uses the camera for recording and the microphone for transcription, follow-up prompts, and session reports.

## Repository

[github.com/OpenAI4Africa/intervo](https://github.com/OpenAI4Africa/intervo)
