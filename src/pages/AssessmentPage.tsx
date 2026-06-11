import { useState } from 'react';
import { ArrowLeft, ChevronRight, CheckCircle2 } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

interface Question {
  id: number;
  type: 'scale' | 'ranking' | 'forced' | 'motivation' | 'open';
  category: 'G' | 'L' | 'C' | 'R' | 'special';
  question: string;
  options?: { value: string; label: string }[];
  description?: string;
}

const questions: Question[] = [
  {
    id: 1,
    type: 'scale',
    category: 'G',
    question: '当我接触一个陌生领域的信息时，我通常会先了解它产生的具体背景和条件，而不是直接判断它对我有没有用。',
  },
  {
    id: 2,
    type: 'scale',
    category: 'G',
    question: '学习新知识时，我更容易被那些抽象的概念吸引，而不是急于找到标准定义。',
  },
  {
    id: 3,
    type: 'scale',
    category: 'L',
    question: '当小组任务进展不顺时，我通常会先观察每个人的情况，再调整分工，有条不紊地进行。',
  },
  {
    id: 4,
    type: 'scale',
    category: 'L',
    question: '我认为一次好的分享，不是为了展现自我，而是为了让他们掌握能快速上手的具体思路。',
  },
  {
    id: 5,
    type: 'scale',
    category: 'C',
    question: '当我发现自己长期坚持的观点存在漏洞时，我的第一反应通常是兴奋，而不是焦虑或急于辩护。',
  },
  {
    id: 6,
    type: 'scale',
    category: 'C',
    question: '面对复杂问题，我更倾向于先追问「这个问题的前提是否成立」，而不是直接寻找现成的解决方案。',
  },
  {
    id: 7,
    type: 'scale',
    category: 'R',
    question: '看到社会热点新闻时，我通常会关注它对某个群体（比如某个县城、某个职业）的实际影响，而不是停留在抽象讨论。',
  },
  {
    id: 8,
    type: 'scale',
    category: 'R',
    question: '我认为理解一段历史，最重要的是理解普通人在其中的具体选择和生存策略，而不是记住宏大的叙事。',
  },
  {
    id: 9,
    type: 'scale',
    category: 'special',
    question: '我倾向于选择那些能快速得到实际回报（如证书、加分、简历亮点）的课外活动。',
  },
  {
    id: 10,
    type: 'scale',
    category: 'special',
    question: '在团队项目中，我更愿意独自完成自己擅长的部分。',
  },
  {
    id: 11,
    type: 'ranking',
    category: 'special',
    question: '假设周六下午你有3小时空闲，以下五种活动，你会如何排序？',
    description: '1=最想做，5=最不想做',
    options: [
      { value: 'A', label: '看一部你从未接触过的国家的小众电影' },
      { value: 'B', label: '和几个朋友聚会，讨论未来的打算' },
      { value: 'C', label: '拆解分析一个你日常使用的APP，思考它的设计逻辑' },
      { value: 'D', label: '去一个你从未去过的城市角落（老城区/城中村/工业区）观察记录' },
      { value: 'E', label: '整理本周学习笔记，建立跨课程的知识框架' },
    ],
  },
  {
    id: 12,
    type: 'ranking',
    category: 'special',
    question: '如果你要为一群陌生青少年（如乡村初中生）设计一次2小时活动，以下五种目标，你会优先追求哪些？',
    description: '1=最优先，5=最不优先',
    options: [
      { value: 'A', label: '让他们看到一种完全不同的生活方式' },
      { value: 'B', label: '让他们在活动中承担一个具体角色，并获得即时反馈' },
      { value: 'C', label: '让他们对某个习以为常的事物产生全新的认识' },
      { value: 'D', label: '让他们理解某个社会现象与自己家庭的具体关联' },
      { value: 'E', label: '让他们在活动中体验到强烈的参与感和愉悦感' },
    ],
  },
  {
    id: 13,
    type: 'ranking',
    category: 'special',
    question: '以下五种阅读材料，如果是最近三个月的你更可能主动选择哪些？',
    description: '1=最可能选择，5=最不可能选择',
    options: [
      { value: 'A', label: '关于另一个国家普通人生活的纪实作品' },
      { value: 'B', label: '一个复杂项目的复盘总结或协作手册' },
      { value: 'C', label: '一本挑战你现有认知框架的跨学科著作' },
      { value: 'D', label: '关于某个具体社区变迁的田野调查或口述史' },
      { value: 'E', label: '一本能立即提升某项实用技能的教程' },
    ],
  },
  {
    id: 14,
    type: 'ranking',
    category: 'special',
    question: '当你完成一个项目后，以下五种他人反馈，你最看重哪些？',
    description: '1=最看重，5=最不看重',
    options: [
      { value: 'A', label: '你让我看到了一个我完全陌生的视角' },
      { value: 'B', label: '因为你，这件事从混乱变得有条理了' },
      { value: 'C', label: '你推翻了我之前对这个问题的理解' },
      { value: 'D', label: '你让我意识到这件事和我的生活有关' },
      { value: 'E', label: '你的成果很专业，可以直接拿来用' },
    ],
  },
  {
    id: 15,
    type: 'forced',
    category: 'special',
    question: '你更习惯通过哪种方式消化一段复杂信息？',
    options: [
      { value: 'A', label: '找到它的原始出处，理解产生它的语境和条件' },
      { value: 'B', label: '画出它的结构图，标注关键节点和依赖关系' },
      { value: 'C', label: '把它和另一个看似无关领域的知识连接起来' },
      { value: 'D', label: '找到一个具体案例，看看它在现实中如何影响普通人' },
      { value: 'E', label: '提炼出3个可以背诵或复述的要点' },
    ],
  },
  {
    id: 16,
    type: 'forced',
    category: 'special',
    question: '面对一个争议性话题，你通常更关注：',
    options: [
      { value: 'A', label: '争议双方使用的核心概念，在不同群体中的理解差异' },
      { value: 'B', label: '如果由你来调解，你会如何设计沟通流程' },
      { value: 'C', label: '这个争议的前提假设是否本身就值得质疑' },
      { value: 'D', label: '争议中哪一方的声音在公共讨论中被系统性地忽视了' },
      { value: 'E', label: '哪一方的观点更符合当前的主流共识' },
    ],
  },
  {
    id: 17,
    type: 'forced',
    category: 'special',
    question: '你选择学习一个新技能时，最看重的条件是：',
    options: [
      { value: 'A', label: '它能帮我理解一种完全不同的思维方式' },
      { value: 'B', label: '它能让我在协作中承担更核心的角色' },
      { value: 'C', label: '它能打破我现有的知识边界' },
      { value: 'D', label: '它能帮我理解某个我关心的社会现象' },
      { value: 'E', label: '它能短期内提升我的竞争力或实用价值' },
    ],
  },
  {
    id: 18,
    type: 'motivation',
    category: 'special',
    question: '我参加的大部分课外活动，都是因为我真的感兴趣，而不是因为硬性要求或功利回报。',
  },
  {
    id: 19,
    type: 'motivation',
    category: 'special',
    question: '如果一项活动除了能获得其本身的技能和知识外，没有额外的回报，我仍然愿意投入大量时间。',
  },
  {
    id: 20,
    type: 'open',
    category: 'special',
    question: '请用一句话描述，你最近三个月因为「纯粹好奇」而做的一件小事。',
    description: '（可选但强烈建议）',
  },
];

const colleges = [
  {
    id: 'G',
    name: '全球胜任力学院',
    description: '培养具有国际视野和跨文化沟通能力的全球化人才',
    courses: ['国际商务谈判', '跨文化沟通技巧', '全球治理概论'],
  },
  {
    id: 'L',
    name: '青年领导力学院',
    description: '培养具有社会责任感和领导才能的青年领袖',
    courses: ['领导力开发', '团队管理实战', '公共演讲技巧'],
  },
  {
    id: 'C',
    name: '跨界创想力学院',
    description: '培养具有创新思维和跨界整合能力的创意人才',
    courses: ['设计思维', '创新创业基础', '跨学科研究方法'],
  },
  {
    id: 'R',
    name: '红色感召力学院',
    description: '培养具有家国情怀和历史使命感的时代新人',
    courses: ['红色文化传承', '党史学习教育', '社会责任实践'],
  },
];

interface Answers {
  [key: number]: number | string | { [key: string]: number };
}

function calculateResult(answers: Answers) {
  let scores: { [key: string]: number } = { G: 0, L: 0, C: 0, R: 0 };
  let scaleScores: { [key: string]: number } = { G: 0, L: 0, C: 0, R: 0 };
  let behavioralScores: { [key: string]: number } = { G: 0, L: 0, C: 0, R: 0 };

  const categoryMap: { [key: string]: string } = {
    'A': 'G', 'B': 'L', 'C': 'C', 'D': 'R'
  };

  for (let i = 1; i <= 8; i++) {
    const q = questions[i - 1];
    if (q.type === 'scale' && q.category !== 'special') {
      const answer = answers[i] as number;
      scores[q.category] += answer;
      scaleScores[q.category] += answer;
    }
  }

  for (let i = 11; i <= 14; i++) {
    const rankings = answers[i] as { [key: string]: number };
    if (rankings) {
      Object.entries(rankings).forEach(([option, rank]) => {
        const category = categoryMap[option];
        if (category) {
          const points = 4 - (rank - 1);
          scores[category] += points;
          behavioralScores[category] += points;
        }
      });
    }
  }

  for (let i = 15; i <= 17; i++) {
    const answer = answers[i] as string;
    if (answer && answer !== 'E') {
      const category = categoryMap[answer];
      if (category) {
        scores[category] += 3;
        behavioralScores[category] += 3;
      }
    }
  }

  const question9 = answers[9] as number || 0;
  const question10 = answers[10] as number || 0;
  const question18 = answers[18] as number || 0;
  const question19 = answers[19] as number || 0;

  if (question10 >= 4) {
    scores.L *= 0.8;
  }

  const motivationSum = question18 + question19;
  let purityLevel = '高';
  if (motivationSum <= 4 || question9 >= 4) {
    purityLevel = '低';
    Object.keys(scores).forEach(key => {
      scores[key] = Math.min(scores[key], 17.5);
    });
  } else if (motivationSum >= 8 && question9 <= 2) {
    purityLevel = '高';
  } else {
    purityLevel = '中';
  }

  const scaleRank = Object.entries(scaleScores).sort((a, b) => b[1] - a[1]).map(([key]) => key);
  const behaviorRank = Object.entries(behavioralScores).sort((a, b) => b[1] - a[1]).map(([key]) => key);
  
  const deviations: string[] = [];
  Object.keys(scores).forEach(key => {
    const scaleIdx = scaleRank.indexOf(key);
    const behaviorIdx = behaviorRank.indexOf(key);
    if (Math.abs(scaleIdx - behaviorIdx) >= 2) {
      deviations.push(key);
    }
  });

  deviations.forEach(key => {
    scores[key] *= 0.9;
  });

  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const firstScore = sorted[0][1];
  const secondScore = sorted[1][1];
  
  let result = {
    scores: scores,
    sorted: sorted,
    purityLevel,
    deviations,
    firstCollege: firstScore >= 15 && purityLevel !== '低' && !deviations.includes(sorted[0][0]) ? sorted[0][0] : null,
    secondCollege: secondScore >= 10 ? sorted[1][0] : null,
    isDoubleMajor: firstScore - secondScore <= 3,
    isPending: firstScore < 15 || purityLevel === '低' || deviations.includes(sorted[0][0]),
  };

  return result;
}

export default function AssessmentPage() {
  const { navigate } = useSession();
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [showResult, setShowResult] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof calculateResult> | null>(null);

  const currentQuestion = questions[currentStep];

  const handleScaleAnswer = (value: number) => {
    setAnswers(prev => ({ ...prev, [currentQuestion.id]: value }));
  };

  const handleRankingAnswer = (option: string, rank: number) => {
    setAnswers(prev => {
      const current = (prev[currentQuestion.id] as { [key: string]: number }) || {};
      const newRankings: { [key: string]: number } = { ...current };
      
      Object.keys(newRankings).forEach(key => {
        if (newRankings[key] === rank) {
          delete newRankings[key];
        }
      });
      
      newRankings[option] = rank;
      return { ...prev, [currentQuestion.id]: newRankings };
    });
  };

  const handleForcedAnswer = (value: string) => {
    setAnswers(prev => ({ ...prev, [currentQuestion.id]: value }));
  };

  const handleOpenAnswer = (value: string) => {
    setAnswers(prev => ({ ...prev, [currentQuestion.id]: value }));
  };

  const handleNext = async () => {
    if (currentStep < questions.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      const calculated = calculateResult(answers);
      setResult(calculated);
      setShowResult(true);

      if (user && calculated.firstCollege) {
        const college = colleges.find(c => c.id === calculated.firstCollege);
        if (college) {
          try {
            await supabase.from('profiles').update({
              college_id: college.id,
              college_name: college.name
            }).eq('id', user.id);
          } catch (e) {
            console.error('Failed to update college info:', e);
          }
        }
      }
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    } else {
      navigate('home');
    }
  };

  const canProceed = (): boolean => {
    if (currentQuestion.type === 'open') return true;
    return answers[currentQuestion.id] !== undefined;
  };

  if (showResult && result) {
    const getCollegeName = (id: string) => colleges.find(c => c.id === id)?.name || id;

    return (
      <div className="min-h-screen bg-bgLight text-textDark flex flex-col font-sans">
        <header className="px-4 md:px-8 py-4 border-b border-borderSoft flex items-center justify-between bg-white/80 sticky top-0 z-20 backdrop-blur-md shadow-sm">
          <div className="flex items-center gap-4">
            <button onClick={handleBack} className="p-2 -ml-2 text-textLight hover:text-textDark transition-colors rounded-full hover:bg-softBlue">
              <ArrowLeft className="w-5 h-5 md:w-6 md:h-6" />
            </button>
            <h1 className="font-bold text-lg md:text-xl">培养方案推荐</h1>
          </div>
        </header>

        <div className="max-w-4xl mx-auto w-full p-4 md:p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-bold text-accent">测</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-textDark mb-2">您的专属培养方案</h2>
            <p className="text-textLight">根据您的思维评测结果，为您推荐以下学院课程</p>
          </div>

          {result.isPending ? (
            <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-6 mb-8">
              <p className="text-yellow-800 font-medium mb-2">待体验</p>
              <p className="text-yellow-700 text-sm">
                您的测评结果显示需要进一步探索。建议多参与各类活动，体验不同领域后重新测评。
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {result.firstCollege && (
                <div className="bg-white rounded-2xl border-2 border-accent p-6 shadow-card">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-xl bg-accent flex items-center justify-center flex-shrink-0">
                      <span className="text-xl font-bold text-white">1</span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-xl font-bold text-textDark">{getCollegeName(result.firstCollege)}</h3>
                        <span className="bg-accent text-white text-xs px-3 py-1 rounded-full">主修</span>
                      </div>
                      <p className="text-textLight text-sm mb-4">
                        {colleges.find(c => c.id === result.firstCollege)?.description}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {colleges.find(c => c.id === result.firstCollege)?.courses.map((course, i) => (
                          <span key={i} className="bg-accent/10 text-accent text-xs px-3 py-1 rounded-full">
                            {course}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {result.secondCollege && (
                <div className="bg-white rounded-2xl border border-borderSoft p-6 shadow-soft">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-lg font-bold text-accent">2</span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-lg font-bold text-textDark">{getCollegeName(result.secondCollege)}</h3>
                        {result.isDoubleMajor ? (
                          <span className="bg-yellow-500 text-white text-xs px-2 py-0.5 rounded-full">双主修</span>
                        ) : (
                          <span className="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full">辅修</span>
                        )}
                      </div>
                      <p className="text-textLight text-sm mb-4">
                        {colleges.find(c => c.id === result.secondCollege)?.description}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {colleges.find(c => c.id === result.secondCollege)?.courses.map((course, i) => (
                          <span key={i} className="bg-softBlue text-accent text-xs px-3 py-1 rounded-full">
                            {course}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-8 bg-white rounded-2xl border border-borderSoft p-6 shadow-soft">
            <h3 className="font-bold text-textDark mb-4">能力维度得分</h3>
            <div className="space-y-4">
              {result.sorted.map(([category, score]) => (
                <div key={category}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-textLight">{getCollegeName(category)}</span>
                    <span className="text-sm font-medium text-textDark">{score.toFixed(1)}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className="h-2 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min((score / 35) * 100, 100)}%`,
                        backgroundColor: category === result.firstCollege ? '#4C8DAE' : '#B8D8E8'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 bg-white rounded-2xl border border-borderSoft p-6 shadow-soft">
            <h3 className="font-bold text-textDark mb-4">站外课程推荐</h3>
            <div className="space-y-3">
              {[
                { title: '国际视野拓展系列课程', source: 'Coursera', category: '全球胜任力' },
                { title: '青年领导力发展计划', source: 'edX', category: '青年领导力' },
                { title: '创新设计思维实战', source: 'Udemy', category: '跨界创想力' },
              ].map((course, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-bgLight rounded-xl">
                  <div>
                    <p className="font-medium text-textDark text-sm">{course.title}</p>
                    <p className="text-textLight text-xs">{course.source} · {course.category}</p>
                  </div>
                  <button className="text-accent text-sm font-medium flex items-center gap-1 hover:text-deepBlue transition-colors">
                    查看 <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 text-center">
            <button
              onClick={() => navigate('home')}
              className="bg-accent hover:bg-deepBlue text-white font-bold px-8 py-3 rounded-xl transition-all shadow-soft hover:shadow-card"
            >
              开始学习之旅
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bgLight text-textDark flex flex-col font-sans">
      <header className="px-4 md:px-8 py-4 border-b border-borderSoft flex items-center justify-between bg-white/80 sticky top-0 z-20 backdrop-blur-md shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={handleBack} className="p-2 -ml-2 text-textLight hover:text-textDark transition-colors rounded-full hover:bg-softBlue">
            <ArrowLeft className="w-5 h-5 md:w-6 md:h-6" />
          </button>
          <h1 className="font-bold text-lg md:text-xl">思维评测</h1>
        </div>
        <div className="text-textLight text-sm">
          {currentStep + 1} / {questions.length}
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4 md:p-8">
        <div className="max-w-lg w-full">
          <div className="bg-white rounded-2xl border border-borderSoft p-6 md:p-8 shadow-card">
            <div className="mb-6">
              <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                <div
                  className="bg-accent h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((currentStep + 1) / questions.length) * 100}%` }}
                />
              </div>
            </div>

            <div className="mb-6">
              <p className="text-xs text-accent font-medium mb-2">
                {currentQuestion.type === 'scale' && '认知偏好量表'}
                {currentQuestion.type === 'ranking' && '情境排序题'}
                {currentQuestion.type === 'forced' && '信息处理迫选'}
                {currentQuestion.type === 'motivation' && '动机纯度验证'}
                {currentQuestion.type === 'open' && '开放题'}
              </p>
              <h2 className="text-xl font-bold text-textDark">
                题{currentQuestion.id}：{currentQuestion.question}
              </h2>
              {currentQuestion.description && (
                <p className="text-sm text-textLight mt-2">{currentQuestion.description}</p>
              )}
            </div>

            {(currentQuestion.type === 'scale' || currentQuestion.type === 'motivation') && (
              <div className="space-y-2">
                {[1, 2, 3, 4, 5].map(value => (
                  <button
                    key={value}
                    onClick={() => handleScaleAnswer(value)}
                    className={`w-full p-3 rounded-xl text-left transition-all duration-200 border-2 flex items-center gap-3 ${
                      (answers[currentQuestion.id] as number) === value
                        ? 'border-accent bg-softBlue'
                        : 'border-borderSoft hover:border-accent/50 hover:bg-softBlue/50'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      (answers[currentQuestion.id] as number) === value
                        ? 'bg-accent text-white'
                        : 'bg-gray-100 text-textLight'
                    }`}>
                      {value}
                    </div>
                    <span className="text-textDark">
                      {value === 1 && '完全不同意'}
                      {value === 2 && '不太同意'}
                      {value === 3 && '一般'}
                      {value === 4 && '比较同意'}
                      {value === 5 && '完全同意'}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {currentQuestion.type === 'ranking' && currentQuestion.options && (
              <div className="space-y-3">
                {currentQuestion.options.map((option, index) => {
                  const rankings = (answers[currentQuestion.id] as { [key: string]: number }) || {};
                  const currentRank = rankings[option.value];
                  const usedRanks = Object.values(rankings);
                  
                  return (
                    <div key={option.value} className="flex items-center gap-3">
                      <select
                        value={currentRank || ''}
                        onChange={(e) => handleRankingAnswer(option.value, parseInt(e.target.value))}
                        className="w-16 h-10 rounded-lg border border-borderSoft bg-white text-textDark focus:outline-none focus:border-accent/50"
                      >
                        <option value="">--</option>
                        {[1, 2, 3, 4, 5].map(rank => (
                          <option key={rank} value={rank} disabled={usedRanks.includes(rank) && currentRank !== rank}>
                            {rank}
                          </option>
                        ))}
                      </select>
                      <div className={`flex-1 p-3 rounded-lg border-2 ${
                        currentRank ? 'border-accent bg-softBlue/50' : 'border-borderSoft'
                      }`}>
                        <span className="text-textDark text-sm">{option.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {currentQuestion.type === 'forced' && currentQuestion.options && (
              <div className="space-y-3">
                {currentQuestion.options.map((option, index) => (
                  <button
                    key={option.value}
                    onClick={() => handleForcedAnswer(option.value)}
                    className={`w-full p-4 rounded-xl text-left transition-all duration-200 border-2 flex items-center gap-3 ${
                      (answers[currentQuestion.id] as string) === option.value
                        ? 'border-accent bg-softBlue'
                        : 'border-borderSoft hover:border-accent/50 hover:bg-softBlue/50'
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
                      (answers[currentQuestion.id] as string) === option.value
                        ? 'bg-accent text-white'
                        : 'bg-gray-100 text-textLight'
                    }`}>
                      {(answers[currentQuestion.id] as string) === option.value && <CheckCircle2 className="w-4 h-4" />}
                      {!(answers[currentQuestion.id] as string) === option.value && option.value}
                    </div>
                    <span className="text-textDark">{option.label}</span>
                  </button>
                ))}
              </div>
            )}

            {currentQuestion.type === 'open' && (
              <textarea
                value={(answers[currentQuestion.id] as string) || ''}
                onChange={(e) => handleOpenAnswer(e.target.value)}
                placeholder="请输入您的回答（可选但强烈建议）"
                className="w-full h-32 bg-bgLight border border-borderSoft text-textDark px-4 py-3 rounded-xl focus:outline-none focus:border-accent/50 resize-none"
              />
            )}

            <div className="mt-8 flex gap-3">
              {currentStep > 0 && (
                <button
                  onClick={handleBack}
                  className="flex-1 py-3 rounded-xl border border-borderSoft text-textDark font-medium hover:bg-bgLight transition-colors"
                >
                  上一题
                </button>
              )}
              <button
                onClick={handleNext}
                disabled={!canProceed()}
                className="flex-1 py-3 rounded-xl bg-accent hover:bg-deepBlue disabled:bg-gray-200 disabled:text-gray-400 text-white font-bold transition-all shadow-soft"
              >
                {currentStep < questions.length - 1 ? '下一题' : '查看结果'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}