export function countSentences(text: string): number {
  const matches = text.match(/[.!?。！？]+/g);
  return matches ? matches.length : 0;
}

export function calculateScore(
  transcript: string,
  duration: number,
  aiInteractionCount: number,
  resolvedCount: number = 0
): { score: number; wordsPerMinute: number; sentenceCount: number } {
  // 🚨 修复：直接计算出 wordCount (数字)
  const wordCount = transcript.trim().split(/\s+/).filter(Boolean).length;
  const sentenceCount = countSentences(transcript);

  // 防止除以0
  const effectiveDuration = duration > 0 ? duration : Math.max(wordCount / 2.5, 1);
  const minutes = effectiveDuration / 60;
  const wordsPerMinute = minutes > 0 ? Math.round(wordCount / minutes) : 0;

  // 科学拦截：如果是毫无意义的极短测试（少于 15 个字）
  if (wordCount < 15 || duration < 10) {
    const penaltyScore = Math.min(20 + wordCount, 45);
    return { score: penaltyScore, wordsPerMinute, sentenceCount };
  }

  // 1. 流畅度 (30分) - 正态分布钟形曲线
  const fluencyScore = 30 * Math.exp(-Math.pow(wordsPerMinute - 160, 2) / (2 * Math.pow(50, 2)));

  // 2. 信息丰度 (30分) - 对数增长
  const densityScore = 30 * (1 - Math.exp(-wordCount / 250));

  // 3. 启发互动 (20分) - 触发大模型提问
  const interactionScore = 20 * (1 - Math.exp(-aiInteractionCount / 2.5));

  // 4. 教学闭环 (20分) - 成功解答了学生的疑问
  const resolvedScore = 20 * (1 - Math.exp(-resolvedCount / 1.5));

  // 综合相加
  let rawScore = fluencyScore + densityScore + interactionScore + resolvedScore;
  let finalScore = Math.round(Math.min(Math.max(rawScore, 40), 98));

  return {
    score: finalScore,
    wordsPerMinute,
    sentenceCount,
  };
}