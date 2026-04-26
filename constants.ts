import { AspectRatio, Vibe, InterviewTrack } from './types';

export const ASPECT_RATIOS = [
  { label: 'Cinematic', value: AspectRatio.SixteenNine },
  { label: 'Social', value: AspectRatio.NineSixteen },
  { label: 'Square', value: AspectRatio.OneOne },
  { label: 'Classic', value: AspectRatio.ThreeFour },
];

export const VIBES = [
  { label: 'Random', value: Vibe.Random, description: 'Surprise me with anything' },
  { label: 'Deep Dive', value: Vibe.Deep, description: 'Life, purpose, and meaning' },
  { label: 'Daily Log', value: Vibe.DailyJournal, description: 'How was your day?' },
  { label: 'Storytime', value: Vibe.Storytime, description: 'Tell a great story' },
  { label: 'Hot Take', value: Vibe.Opinion, description: 'Share your perspective' },
  { label: 'Just for Fun', value: Vibe.Funny, description: 'Keep it light and weird' },
];

export const INTERVIEW_TRACKS: InterviewTrack[] = [
  {
    id: 'behavioral',
    label: 'Behavioral',
    description: 'Past experiences, decisions, and outcomes.',
    rubric: ['Situation', 'Task', 'Action', 'Result', 'Reflection'],
  },
  {
    id: 'technical',
    label: 'Technical',
    description: 'Problem solving, clarity, and correctness.',
    rubric: ['Problem framing', 'Approach', 'Correctness', 'Complexity', 'Tradeoffs'],
  },
  {
    id: 'leadership',
    label: 'Leadership',
    description: 'Ownership, influence, and impact.',
    rubric: ['Ownership', 'Decision making', 'Stakeholder alignment', 'Execution', 'Impact'],
  },
  {
    id: 'role-specific',
    label: 'Role-Specific',
    description: 'Tailor to the job and domain.',
    rubric: ['Role alignment', 'Domain knowledge', 'Judgment', 'Impact', 'Growth'],
  },
];

export const RESOLUTION_HEIGHT = 1080;
