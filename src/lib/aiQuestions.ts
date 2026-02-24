const GENERIC_QUESTIONS = [
  "Wait, can you slow down? Can you explain that using a simple, everyday example?",
  "I'm a bit confused. Why does that happen exactly?",
  "Hmm, how does that connect to what you said at the beginning?",
  "Can you break that down into smaller steps? I'm getting lost.",
  "What would happen if that didn't work the way you described?",
  "Could you give me an analogy for that? I learn better with comparisons.",
  "What's the most important thing I should remember from what you just said?",
  "Why is this concept important? What problem does it actually solve?",
  "How would you explain this to a 10-year-old?",
  "What are the common mistakes people make when learning this?",
];

const KEYWORD_QUESTIONS: Record<string, string[]> = {
  math: [
    "Can you show me a step-by-step calculation for that?",
    "What happens if one of the variables changes? Does the result change?",
    "Is there a visual way to understand this formula?",
  ],
  science: [
    "What experiment would prove this is true?",
    "Are there any real-world applications of this?",
    "What happens at the molecular level when this occurs?",
  ],
  history: [
    "What caused this event in the first place?",
    "How did this change things for people at the time?",
    "Are there any parallels to events happening today?",
  ],
  code: [
    "Can you walk me through what happens line by line?",
    "What would break if we removed that part?",
    "Why did you choose this approach instead of another?",
  ],
  programming: [
    "What does that function actually return?",
    "How does memory work in this scenario?",
    "Can you trace through an example input and output?",
  ],
};

export function generateAIQuestion(context: string): string {
  const lower = context.toLowerCase();

  for (const [keyword, questions] of Object.entries(KEYWORD_QUESTIONS)) {
    if (lower.includes(keyword)) {
      const pool = questions;
      return pool[Math.floor(Math.random() * pool.length)];
    }
  }

  return GENERIC_QUESTIONS[Math.floor(Math.random() * GENERIC_QUESTIONS.length)];
}

export function countSentences(text: string): number {
  const matches = text.match(/[.!?]+/g);
  return matches ? matches.length : 0;
}

export function getLastNSentences(text: string, n: number): string {
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  return sentences.slice(-n).join(' ');
}

export function calculateScore(
  transcript: string,
  duration: number,
  aiInteractionCount: number
): { score: number; wordsPerMinute: number; sentenceCount: number } {
  const words = transcript.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const sentenceCount = countSentences(transcript);
  const minutes = duration / 60;
  const wordsPerMinute = minutes > 0 ? Math.round(wordCount / minutes) : 0;

  let score = 0;

  const wpmScore = Math.min(wordsPerMinute / 150, 1) * 40;
  score += wpmScore;

  const lengthScore = Math.min(wordCount / 200, 1) * 30;
  score += lengthScore;

  const sentenceScore = Math.min(sentenceCount / 20, 1) * 20;
  score += sentenceScore;

  const engagementScore = Math.min(aiInteractionCount / 3, 1) * 10;
  score += engagementScore;

  return {
    score: Math.round(Math.min(score, 100)),
    wordsPerMinute,
    sentenceCount,
  };
}
