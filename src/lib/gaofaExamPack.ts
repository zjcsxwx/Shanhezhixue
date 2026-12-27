/** 高级法语期末考试题库（离线冲刺 + 云端题库种子）。题目均可回溯到题型文档或《法语综合教程4（第二版）学生用书》指定页。 */
export type GaofaAnswerMode = 'choice' | 'fill' | 'subjective';

export interface GaofaQuestion {
  id: string;
  type: string;
  section: 'Vocabulaire' | 'Grammaire' | 'Traduction' | 'Lecture';
  module: string;
  knowledgePointId: string;
  answerMode: GaofaAnswerMode;
  prompt: string;
  sourceText?: string;
  options?: string[];
  correctOption?: number;
  acceptedAnswers?: string[];
  wordBank?: string[];
  hint?: string;
  reference: string;
  rubric: string[];
  maxScore: number;
  sourceRef: string;
}

export interface GaofaKnowledgePoint {
  id: string;
  title: string;
  summary: string;
  module: string;
  sourceTitle: string;
  evidenceQuote: string;
  sourcePage: number;
}

export interface GaofaGuideItem { no: string; type: string; count: number; score: number; form: string; focus: string }
export interface GaofaGuidePart { part: string; items: GaofaGuideItem[] }

export interface GaofaPack {
  id: string;
  title: string;
  examType: string;
  durationMinutes: number;
  totalScore: number;
  blueprintText: string;
  sourceDoc: string;
  textbook: string;
  sourceFiles: { examTypes: string; textbookPdf: string };
  evidenceNotes: string[];
  knowledgePoints: GaofaKnowledgePoint[];
  guide: GaofaGuidePart[];
  vocabWordBank: string[];
  questions: GaofaQuestion[];
}

export const GAOFA_EXAM_TYPE = '高级法语期末考试';
export const GAOFA_TEXTBOOK_TITLE = '法语综合教程4（第二版）学生用书';
export const GAOFA_PACK: GaofaPack = {
  "id": "gaofa-final-2026",
  "title": "高级法语期末考试 · 全真模拟卷",
  "examType": "高级法语期末考试",
  "durationMinutes": 120,
  "totalScore": 100,
  "blueprintText": "复合名词复数|10|1|客观\n选词填空|5|1|客观\nNe 赘或否|10|1|客观\n时态填空|10|1|客观\n法译汉|10|2|主观\n汉译法|10|2|主观\n阅读理解|2|12.5|主观",
  "sourceDoc": "高法期末考试复习题型.docx",
  "textbook": "法语综合教程4（第二版）学生用书",
  "sourceFiles": {
    "examTypes": "D:\\Administrator\\xwechat_files\\wxid_sree3dubxs2i22_150e\\msg\\file\\2026-12\\高法期末考试复习题型.docx",
    "textbookPdf": "D:\\Administrator\\xwechat_files\\wxid_sree3dubxs2i22_150e\\msg\\file\\2026-12\\法语综合教程4（第二版）学生用书.pdf"
  },
  "evidenceNotes": [
    "题型、题数、分值来自《高法期末考试复习题型.docx》：复合名词复数10题10分、选词填空5题5分、Ne（赘或否）10题10分、时态填空10题10分（必考先将来时）、法译汉10句20分、汉译法10句20分、阅读2篇25分，合计100分。",
    "复合名词复数、Ne 赘或否、B4L4 选词填空、法译汉句子均可在《法语综合教程4（第二版）学生用书》对应页核到；时态填空按考纲“必考先将来时”编写，其中第7题取自教材 p.311 练习原题。",
    "汉译法考纲范围为第三册第8课到第四册第3课课后汉译法句。目前只收到第四册 PDF，题库覆盖第四册第1–3课课后原句中的10句；第三册第8–14课及第四册其余部分未收到，未编造。",
    "阅读理解两篇为原创练习短文（非教材原文），用于按 25 分/2 篇的题型训练；翻译参考译文为练习用译文，并非教材唯一标准答案。",
    "先将来时等语法点的讲解与变位以现代标准法语为准；若任课教师另有口径，以课堂要求为准。"
  ],
  "knowledgePoints": [
    {
      "id": "kp-compound",
      "title": "复合名词复数",
      "summary": "掌握复合名词变复数的规则与例外：词尾加 s/x，名+名、形+名、动+名等结构的复数变化。",
      "module": "vocab",
      "sourceTitle": "法语综合教程4（第二版）学生用书",
      "evidenceQuote": "Les noms composés et leur pluriel（复合名词及其复数形式）",
      "sourcePage": 69
    },
    {
      "id": "kp-vocab",
      "title": "B4L4 核心词汇",
      "summary": "在暴风雪与乡村医生语境中辨析并使用 chasse-neige、praticable、flocon、frayeur、chalet 等词汇。",
      "module": "vocab",
      "sourceTitle": "法语综合教程4（第二版）学生用书",
      "evidenceQuote": "Le médecin ne se rendit compte de l’épaisseur de la neige qu’une fois sorti de Chamonix.",
      "sourcePage": 63
    },
    {
      "id": "kp-ne",
      "title": "ne négatif 与 ne explétif",
      "summary": "分辨单独使用、仍具否定意义的 ne 与没有否定意义的赘词 ne，及 ne…que 等干扰结构。",
      "module": "grammar",
      "sourceTitle": "法语综合教程4（第二版）学生用书",
      "evidenceQuote": "« Ne » négatif et « ne » explétif（否定词ne和赘词ne）",
      "sourcePage": 30
    },
    {
      "id": "kp-futur",
      "title": "先将来时（futur antérieur）",
      "summary": "掌握先将来时的构成（avoir/être 的简单将来时 + 过去分词）及在 quand、dès que、lorsque 等时间从句中表示将来先完成的动作。",
      "module": "grammar",
      "sourceTitle": "法语综合教程4（第二版）学生用书",
      "evidenceQuote": "Ils (s’arranger, au futur antérieur) entre eux.",
      "sourcePage": 312
    },
    {
      "id": "kp-frzh",
      "title": "法译汉：长句主干与语序重组",
      "summary": "先找准主干、修饰成分与逻辑关系，再按汉语习惯重组语序，做到准确、通顺、无漏译。",
      "module": "fr_zh",
      "sourceTitle": "法语综合教程4（第二版）学生用书",
      "evidenceQuote": "N’écoutant que son devoir, un médecin va, par une violente tempête de neige, donner ses soins à un malade de la montagne.",
      "sourcePage": 63
    },
    {
      "id": "kp-zhl1",
      "title": "汉译法：第四册第1课课后句",
      "summary": "对应第四册第1课课后汉译法句与指定表达：faire appel à、en échange、faire partie de 等。",
      "module": "zh_fr",
      "sourceTitle": "法语综合教程4（第二版）学生用书",
      "evidenceQuote": "对吉卜赛人而言，音乐是他们生活乐趣中不可或缺的一部分。",
      "sourcePage": 19
    },
    {
      "id": "kp-zhl2",
      "title": "汉译法：第四册第2课课后句",
      "summary": "对应第四册第2课课后汉译法句与指定表达：éveiller le soupçon、sursauter、à plat ventre、en cas de 等。",
      "module": "zh_fr",
      "sourceTitle": "法语综合教程4（第二版）学生用书",
      "evidenceQuote": "他的怪异举止引起了邻居们对他的怀疑。",
      "sourcePage": 39
    },
    {
      "id": "kp-zhl3",
      "title": "汉译法：第四册第3课课后句",
      "summary": "对应第四册第3课课后汉译法句与指定表达：étouffer、au détriment de、censé 等。",
      "module": "zh_fr",
      "sourceTitle": "法语综合教程4（第二版）学生用书",
      "evidenceQuote": "学校的教育不应当扼杀孩子们的创造力。",
      "sourcePage": 59
    },
    {
      "id": "kp-read1",
      "title": "阅读理解：乡村医生与责任",
      "summary": "通过人物故事理解细节定位、原因概括、人物观点与结尾隐含信息。",
      "module": "reading",
      "sourceTitle": "法语综合教程4（第二版）学生用书",
      "evidenceQuote": "原创练习短文：Le médecin de campagne（非教材原文）",
      "sourcePage": 0
    },
    {
      "id": "kp-read2",
      "title": "阅读理解：广告与批判性思维",
      "summary": "理解说明文结构，概括调查结论、解释词句并判断作者态度。",
      "module": "reading",
      "sourceTitle": "法语综合教程4（第二版）学生用书",
      "evidenceQuote": "原创练习短文：Publicité et esprit critique（非教材原文）",
      "sourcePage": 0
    }
  ],
  "guide": [
    {
      "part": "Vocabulaire",
      "items": [
        {
          "no": "1",
          "type": "复合名词复数",
          "count": 10,
          "score": 10,
          "form": "写出复数形式（自动判分填空）",
          "focus": "B4L4 语法：Les noms composés et leur pluriel（教材 p.69–70）"
        },
        {
          "no": "2",
          "type": "选词填空",
          "count": 5,
          "score": 5,
          "form": "8 选 5 填空题（自动判分）",
          "focus": "B4L4 词汇：chasse-neige / praticable / flocon / frayeur / chalet 等"
        }
      ]
    },
    {
      "part": "Grammaire",
      "items": [
        {
          "no": "3",
          "type": "Ne 赘或否",
          "count": 10,
          "score": 10,
          "form": "四选一：判断 ne 是否定词还是赘词",
          "focus": "教材 p.30–31 « Ne » négatif et « Ne » explétif"
        },
        {
          "no": "4",
          "type": "时态填空",
          "count": 10,
          "score": 10,
          "form": "动词变位填空（自动判分）",
          "focus": "必考先将来时（futur antérieur），教材 p.311 示例"
        }
      ]
    },
    {
      "part": "Traduction",
      "items": [
        {
          "no": "5",
          "type": "法译汉",
          "count": 10,
          "score": 20,
          "form": "10 句，每句 2 分，对照参考译文自评",
          "focus": "B4L4 课文长句：主干、修饰成分、逻辑关系"
        },
        {
          "no": "6",
          "type": "汉译法",
          "count": 10,
          "score": 20,
          "form": "10 句，每句 2 分，对照参考译文自评",
          "focus": "考纲：第三册第8课—第四册第3课课后汉译法句；当前题库为第四册 L1–L3 真实课后句（L1 3句 + L2 4句 + L3 3句）"
        }
      ]
    },
    {
      "part": "Lecture",
      "items": [
        {
          "no": "7",
          "type": "阅读理解",
          "count": 2,
          "score": 25,
          "form": "2 篇，每篇 12.5 分，对照参考答案自评",
          "focus": "原创练习短文 2 篇；建议用法语或中文作答"
        }
      ]
    }
  ],
  "vocabWordBank": [
    "chasse-neige",
    "praticable",
    "flocons",
    "frayeur",
    "chalet",
    "talus",
    "halo",
    "quémander"
  ],
  "questions": [
    {
      "id": "q-cn-01",
      "type": "复合名词复数",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-compound",
      "answerMode": "fill",
      "prompt": "写出复合名词 « un passeport » 的复数形式（可带冠词）。",
      "acceptedAnswers": [
        "les passeports",
        "des passeports",
        "passeports"
      ],
      "reference": "les passeports。les passeports（合成词词尾加 s）",
      "rubric": [
        "拼写正确，符合复合名词复数规则"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第82页 /  printed p.69"
    },
    {
      "id": "q-cn-02",
      "type": "复合名词复数",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-compound",
      "answerMode": "fill",
      "prompt": "写出复合名词 « un portemanteau » 的复数形式（可带冠词）。",
      "acceptedAnswers": [
        "les portemanteaux",
        "des portemanteaux",
        "portemanteaux"
      ],
      "reference": "les portemanteaux。les portemanteaux（合成词词尾加 x）",
      "rubric": [
        "拼写正确，符合复合名词复数规则"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第82页 / printed p.69"
    },
    {
      "id": "q-cn-03",
      "type": "复合名词复数",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-compound",
      "answerMode": "fill",
      "prompt": "写出复合名词 « un gentilhomme » 的复数形式（可带冠词）。",
      "acceptedAnswers": [
        "les gentilshommes",
        "des gentilshommes",
        "gentilshommes"
      ],
      "reference": "les gentilshommes。les gentilshommes（例外：gentilhomme → gentilshommes）",
      "rubric": [
        "拼写正确，符合复合名词复数规则"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第82页 / printed p.69"
    },
    {
      "id": "q-cn-04",
      "type": "复合名词复数",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-compound",
      "answerMode": "fill",
      "prompt": "写出复合名词 « le chef-lieu » 的复数形式（可带冠词）。",
      "acceptedAnswers": [
        "les chefs-lieux",
        "des chefs-lieux",
        "chefs-lieux"
      ],
      "reference": "les chefs-lieux。les chefs-lieux（nom + nom：两个名词都变复数）",
      "rubric": [
        "拼写正确，符合复合名词复数规则"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第82页 / printed p.69"
    },
    {
      "id": "q-cn-05",
      "type": "复合名词复数",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-compound",
      "answerMode": "fill",
      "prompt": "写出复合名词 « le chou-fleur » 的复数形式（可带冠词）。",
      "acceptedAnswers": [
        "les choux-fleurs",
        "des choux-fleurs",
        "choux-fleurs"
      ],
      "reference": "les choux-fleurs。les choux-fleurs（nom + nom：两个名词都变复数）",
      "rubric": [
        "拼写正确，符合复合名词复数规则"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第82页 / printed p.69"
    },
    {
      "id": "q-cn-06",
      "type": "复合名词复数",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-compound",
      "answerMode": "fill",
      "prompt": "写出复合名词 « un chef-d’œuvre » 的复数形式（可带冠词）。",
      "acceptedAnswers": [
        "les chefs-d’œuvre",
        "des chefs-d’œuvre",
        "chefs-d’œuvre",
        "les chefs-d'oeuvre",
        "chefs-d'oeuvre"
      ],
      "reference": "les chefs-d’œuvre。les chefs-d’œuvre（名词作补语时补语名词不变）",
      "rubric": [
        "拼写正确，符合复合名词复数规则"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第82页 / printed p.69"
    },
    {
      "id": "q-cn-07",
      "type": "复合名词复数",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-compound",
      "answerMode": "fill",
      "prompt": "写出复合名词 « un ver à soie » 的复数形式（可带冠词）。",
      "acceptedAnswers": [
        "les vers à soie",
        "des vers à soie",
        "vers à soie"
      ],
      "reference": "les vers à soie。les vers à soie（补语名词不变）",
      "rubric": [
        "拼写正确，符合复合名词复数规则"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第82页 / printed p.69"
    },
    {
      "id": "q-cn-08",
      "type": "复合名词复数",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-compound",
      "answerMode": "fill",
      "prompt": "写出复合名词 « le grand-père » 的复数形式（可带冠词）。",
      "acceptedAnswers": [
        "les grands-pères",
        "des grands-pères",
        "grands-pères"
      ],
      "reference": "les grands-pères。les grands-pères（adjectif + nom：两个词都变复数）",
      "rubric": [
        "拼写正确，符合复合名词复数规则"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第82页 / printed p.69"
    },
    {
      "id": "q-cn-09",
      "type": "复合名词复数",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-compound",
      "answerMode": "fill",
      "prompt": "写出复合名词 « un porte-plume » 的复数形式（可带冠词）。",
      "acceptedAnswers": [
        "les porte-plume",
        "des porte-plume",
        "porte-plume"
      ],
      "reference": "les porte-plume。les porte-plume（verbe + nom：词形不变）",
      "rubric": [
        "拼写正确，符合复合名词复数规则"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第83页 / printed p.70"
    },
    {
      "id": "q-cn-10",
      "type": "复合名词复数",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-compound",
      "answerMode": "fill",
      "prompt": "写出复合名词 « le chasse-neige » 的复数形式（可带冠词）。",
      "acceptedAnswers": [
        "les chasse-neige",
        "des chasse-neige",
        "chasse-neige"
      ],
      "reference": "les chasse-neige。les chasse-neige（verbe + nom：词形不变）",
      "rubric": [
        "拼写正确，符合复合名词复数规则"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第83页 / printed p.70；第76页 B4L4 课文"
    },
    {
      "id": "q-vf-01",
      "type": "选词填空",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-vocab",
      "answerMode": "fill",
      "prompt": "Après le passage du ______, le milieu de la chaussée a été dégagé.",
      "acceptedAnswers": [
        "chasse-neige"
      ],
      "reference": "chasse-neige（扫雪车）。句意：扫雪车经过后，马路中间被清理出来了。",
      "rubric": [
        "从词库中选词并用正确形式填入，每空 1 分"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第78–80页 / printed p.65–67（B4L4 词汇）",
      "wordBank": [
        "chasse-neige",
        "praticable",
        "flocons",
        "frayeur",
        "chalet",
        "talus",
        "halo",
        "quémander"
      ]
    },
    {
      "id": "q-vf-02",
      "type": "选词填空",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-vocab",
      "answerMode": "fill",
      "prompt": "La neige était si épaisse que la route n’était plus ______ aux piétons.",
      "acceptedAnswers": [
        "praticable"
      ],
      "reference": "praticable（可通行的）。句意：雪太厚，道路行人已无法通行。",
      "rubric": [
        "从词库中选词并用正确形式填入，每空 1 分"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第78–80页 / printed p.65–67（B4L4 词汇）",
      "wordBank": [
        "chasse-neige",
        "praticable",
        "flocons",
        "frayeur",
        "chalet",
        "talus",
        "halo",
        "quémander"
      ]
    },
    {
      "id": "q-vf-03",
      "type": "选词填空",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-vocab",
      "answerMode": "fill",
      "prompt": "Les ______ tombaient si dru que l’on ne distinguait plus le tracé de la route.",
      "acceptedAnswers": [
        "flocons"
      ],
      "reference": "flocons（雪花）。句意：雪片下得如此密集，连道路的走向都看不清了。",
      "rubric": [
        "从词库中选词并用正确形式填入，每空 1 分"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第78–80页 / printed p.65–67（B4L4 词汇）",
      "wordBank": [
        "chasse-neige",
        "praticable",
        "flocons",
        "frayeur",
        "chalet",
        "talus",
        "halo",
        "quémander"
      ]
    },
    {
      "id": "q-vf-04",
      "type": "选词填空",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-vocab",
      "answerMode": "fill",
      "prompt": "À la vue de cette nuit silencieuse, le médecin fut pris d’une grande ______.",
      "acceptedAnswers": [
        "frayeur"
      ],
      "reference": "frayeur（恐惧）。句意：面对这寂静的黑夜，医生心中涌起极大的恐惧。",
      "rubric": [
        "从词库中选词并用正确形式填入，每空 1 分"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第78–80页 / printed p.65–67（B4L4 词汇）",
      "wordBank": [
        "chasse-neige",
        "praticable",
        "flocons",
        "frayeur",
        "chalet",
        "talus",
        "halo",
        "quémander"
      ]
    },
    {
      "id": "q-vf-05",
      "type": "选词填空",
      "section": "Vocabulaire",
      "module": "vocab",
      "knowledgePointId": "kp-vocab",
      "answerMode": "fill",
      "prompt": "Terrés dans leur ______, les habitants attendaient la fin de la tempête.",
      "acceptedAnswers": [
        "chalet"
      ],
      "reference": "chalet（山区木屋）。句意：居民们躲在自己的木屋里，等待暴风雪结束。",
      "rubric": [
        "从词库中选词并用正确形式填入，每空 1 分"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第78–80页 / printed p.65–67（B4L4 词汇）",
      "wordBank": [
        "chasse-neige",
        "praticable",
        "flocons",
        "frayeur",
        "chalet",
        "talus",
        "halo",
        "quémander"
      ]
    },
    {
      "id": "q-ne-01",
      "type": "Ne 赘或否",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-ne",
      "answerMode": "choice",
      "prompt": "下列句子中 ne 的语法性质是：",
      "sourceText": "Les pouvoirs publics ne cessent de recommander la prudence aux vacanciers.",
      "options": [
        "否定词 ne（négatif）",
        "赘词 ne（explétif）",
        "限制结构 ne…que",
        "疑问副词 ne（= pourquoi）"
      ],
      "correctOption": 0,
      "reference": "négatif：ne cesser de = 不停地，这里 ne 单独使用但仍有否定意义（= ne cessent pas de）。",
      "rubric": [
        "正确辨别 ne 是否具有否定意义"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第43–44页 / printed p.30–31"
    },
    {
      "id": "q-ne-02",
      "type": "Ne 赘或否",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-ne",
      "answerMode": "choice",
      "prompt": "下列句子中 ne 的语法性质是：",
      "sourceText": "J’ai bien peur que vous ne soyez déçu par ces révélations.",
      "options": [
        "否定词 ne（négatif）",
        "赘词 ne（explétif）",
        "限制结构 ne…que",
        "疑问副词 ne（= pourquoi）"
      ],
      "correctOption": 1,
      "reference": "explétif：主句表示恐惧（avoir peur que），从句动词用虚拟式，ne 无否定意义，可省略。",
      "rubric": [
        "正确辨别 ne 是否具有否定意义"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第43–44页 / printed p.30–31"
    },
    {
      "id": "q-ne-03",
      "type": "Ne 赘或否",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-ne",
      "answerMode": "choice",
      "prompt": "下列句子中 ne 的语法性质是：",
      "sourceText": "Nous nous croyons volontiers meilleurs que nous ne sommes.",
      "options": [
        "否定词 ne（négatif）",
        "赘词 ne（explétif）",
        "限制结构 ne…que",
        "疑问副词 ne（= pourquoi）"
      ],
      "correctOption": 1,
      "reference": "explétif：比较从句 que… 后的 ne 是赘词，不表示否定。",
      "rubric": [
        "正确辨别 ne 是否具有否定意义"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第43–44页 / printed p.30–31"
    },
    {
      "id": "q-ne-04",
      "type": "Ne 赘或否",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-ne",
      "answerMode": "choice",
      "prompt": "下列句子中 ne 的语法性质是：",
      "sourceText": "Voilà bien trois mois que nous n’avons vu Christian.",
      "options": [
        "否定词 ne（négatif）",
        "赘词 ne（explétif）",
        "限制结构 ne…que",
        "疑问副词 ne（= pourquoi）"
      ],
      "correctOption": 0,
      "reference": "négatif：voilà… que 引导的从句中，ne 单独使用仍表否定（= nous n’avons pas vu）。",
      "rubric": [
        "正确辨别 ne 是否具有否定意义"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第43–44页 / printed p.30–31"
    },
    {
      "id": "q-ne-05",
      "type": "Ne 赘或否",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-ne",
      "answerMode": "choice",
      "prompt": "下列句子中 ne 的语法性质是：",
      "sourceText": "La cérémonie s’est achevée autrement qu’il n’était prévu.",
      "options": [
        "否定词 ne（négatif）",
        "赘词 ne（explétif）",
        "限制结构 ne…que",
        "疑问副词 ne（= pourquoi）"
      ],
      "correctOption": 1,
      "reference": "explétif：autrement que / 比较结构中 ne 为赘词。",
      "rubric": [
        "正确辨别 ne 是否具有否定意义"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第43–44页 / printed p.30–31"
    },
    {
      "id": "q-ne-06",
      "type": "Ne 赘或否",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-ne",
      "answerMode": "choice",
      "prompt": "下列句子中 ne 的语法性质是：",
      "sourceText": "Je n’osais vous avouer mon embarras.",
      "options": [
        "否定词 ne（négatif）",
        "赘词 ne（explétif）",
        "限制结构 ne…que",
        "疑问副词 ne（= pourquoi）"
      ],
      "correctOption": 0,
      "reference": "négatif：oser + ne（不带 pas）仍表示“不敢”。",
      "rubric": [
        "正确辨别 ne 是否具有否定意义"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第43–44页 / printed p.30–31"
    },
    {
      "id": "q-ne-07",
      "type": "Ne 赘或否",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-ne",
      "answerMode": "choice",
      "prompt": "下列句子中 ne 的语法性质是：",
      "sourceText": "Elle ne peut dormir sans somnifère.",
      "options": [
        "否定词 ne（négatif）",
        "赘词 ne（explétif）",
        "限制结构 ne…que",
        "疑问副词 ne（= pourquoi）"
      ],
      "correctOption": 0,
      "reference": "négatif：pouvoir + ne（不带 pas）仍表示“不能”。",
      "rubric": [
        "正确辨别 ne 是否具有否定意义"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第43–44页 / printed p.30–31"
    },
    {
      "id": "q-ne-08",
      "type": "Ne 赘或否",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-ne",
      "answerMode": "choice",
      "prompt": "下列句子中 ne 的语法性质是：",
      "sourceText": "Acceptez son offre avant qu’il ne change d’avis.",
      "options": [
        "否定词 ne（négatif）",
        "赘词 ne（explétif）",
        "限制结构 ne…que",
        "疑问副词 ne（= pourquoi）"
      ],
      "correctOption": 1,
      "reference": "explétif：avant que 引导的状语从句中用赘词 ne，不表示否定。",
      "rubric": [
        "正确辨别 ne 是否具有否定意义"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第43–44页 / printed p.30–31"
    },
    {
      "id": "q-ne-09",
      "type": "Ne 赘或否",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-ne",
      "answerMode": "choice",
      "prompt": "下列句子中 ne 的语法性质是：",
      "sourceText": "Des barrières ont été installées pour éviter qu’on ne piétine les massifs de fleurs.",
      "options": [
        "否定词 ne（négatif）",
        "赘词 ne（explétif）",
        "限制结构 ne…que",
        "疑问副词 ne（= pourquoi）"
      ],
      "correctOption": 1,
      "reference": "explétif：éviter que 引导的从句中 ne 为赘词。",
      "rubric": [
        "正确辨别 ne 是否具有否定意义"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第43–44页 / printed p.30–31"
    },
    {
      "id": "q-ne-10",
      "type": "Ne 赘或否",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-ne",
      "answerMode": "choice",
      "prompt": "下列句子中 ne 的语法性质是：",
      "sourceText": "Si je ne me trompe, vous avez bien vécu aux États-Unis ?",
      "options": [
        "否定词 ne（négatif）",
        "赘词 ne（explétif）",
        "限制结构 ne…que",
        "疑问副词 ne（= pourquoi）"
      ],
      "correctOption": 0,
      "reference": "négatif：si 引导的从句中单独使用的 ne 有否定意义（= Si je ne me trompe pas）。",
      "rubric": [
        "正确辨别 ne 是否具有否定意义"
      ],
      "maxScore": 1,
      "sourceRef": "教材 PDF 第43–44页 / printed p.30–31"
    },
    {
      "id": "q-tense-01",
      "type": "时态填空",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-futur",
      "answerMode": "fill",
      "prompt": "用括号内动词的适当形式填空（注意先将来时）：\nQuand tu (finir) ______ tes devoirs, tu pourras regarder la télévision.",
      "acceptedAnswers": [
        "auras fini"
      ],
      "reference": "auras fini。先将来时：avoir 的简单将来时 tu auras + finir 的过去分词 fini；表示将来“做完作业”之后再看电视。",
      "rubric": [
        "时态、助动词、过去分词拼写与性数配合正确"
      ],
      "maxScore": 1,
      "sourceRef": "考纲：时态填空必考先将来时；教材示例：PDF 第324页 / printed p.311"
    },
    {
      "id": "q-tense-02",
      "type": "时态填空",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-futur",
      "answerMode": "fill",
      "prompt": "用括号内动词的适当形式填空（注意先将来时）：\nDès que nous (arriver) ______ à la gare, nous t’appellerons.",
      "acceptedAnswers": [
        "serons arrivés"
      ],
      "reference": "serons arrivés。arriver 用 être 构成复合时态：nous serons + arrivés（与主语 nous 配合）。",
      "rubric": [
        "时态、助动词、过去分词拼写与性数配合正确"
      ],
      "maxScore": 1,
      "sourceRef": "考纲：时态填空必考先将来时；教材示例：PDF 第324页 / printed p.311"
    },
    {
      "id": "q-tense-03",
      "type": "时态填空",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-futur",
      "answerMode": "fill",
      "prompt": "用括号内动词的适当形式填空（注意先将来时）：\nLorsque vous (lire) ______ ce roman, vous me direz ce que vous en pensez.",
      "acceptedAnswers": [
        "aurez lu"
      ],
      "reference": "aurez lu。avoir 的简单将来时 vous aurez + lu。",
      "rubric": [
        "时态、助动词、过去分词拼写与性数配合正确"
      ],
      "maxScore": 1,
      "sourceRef": "考纲：时态填空必考先将来时；教材示例：PDF 第324页 / printed p.311"
    },
    {
      "id": "q-tense-04",
      "type": "时态填空",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-futur",
      "answerMode": "fill",
      "prompt": "用括号内动词的适当形式填空（注意先将来时）：\nBientôt, ils (oublier) ______ cette histoire.",
      "acceptedAnswers": [
        "auront oublié"
      ],
      "reference": "auront oublié。bientôt 表示将来某时前已完成：auront oublié。",
      "rubric": [
        "时态、助动词、过去分词拼写与性数配合正确"
      ],
      "maxScore": 1,
      "sourceRef": "考纲：时态填空必考先将来时；教材示例：PDF 第324页 / printed p.311"
    },
    {
      "id": "q-tense-05",
      "type": "时态填空",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-futur",
      "answerMode": "fill",
      "prompt": "用括号内动词的适当形式填空（注意先将来时）：\nJe partirai dès que le facteur (passer) ______.",
      "acceptedAnswers": [
        "sera passé"
      ],
      "reference": "sera passé。主句用简单将来时，dès que 从句用先将来时；passer 用 être 构成复合时态。",
      "rubric": [
        "时态、助动词、过去分词拼写与性数配合正确"
      ],
      "maxScore": 1,
      "sourceRef": "考纲：时态填空必考先将来时；教材示例：PDF 第324页 / printed p.311"
    },
    {
      "id": "q-tense-06",
      "type": "时态填空",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-futur",
      "answerMode": "fill",
      "prompt": "用括号内动词的适当形式填空（注意先将来时）：\nQuand elle (se réveiller) ______, elle prendra son petit-déjeuner.",
      "acceptedAnswers": [
        "se sera réveillée",
        "elle se sera réveillée"
      ],
      "reference": "se sera réveillée。代词式动词复合时态：être 的简单将来时 se sera + réveillée，过去分词与主语 elle 配合。",
      "rubric": [
        "时态、助动词、过去分词拼写与性数配合正确"
      ],
      "maxScore": 1,
      "sourceRef": "考纲：时态填空必考先将来时；教材示例：PDF 第324页 / printed p.311"
    },
    {
      "id": "q-tense-07",
      "type": "时态填空",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-futur",
      "answerMode": "fill",
      "prompt": "用括号内动词的适当形式填空（注意先将来时）：\nIls (s’arranger) ______ entre eux.",
      "acceptedAnswers": [
        "se seront arrangés",
        "ils se seront arrangés"
      ],
      "reference": "se seront arrangés。教材第312页原题：代词式动词用 être，过去分词与主语 ils 配合。",
      "rubric": [
        "时态、助动词、过去分词拼写与性数配合正确"
      ],
      "maxScore": 1,
      "sourceRef": "考纲：时态填空必考先将来时；教材示例：PDF 第324页 / printed p.311"
    },
    {
      "id": "q-tense-08",
      "type": "时态填空",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-futur",
      "answerMode": "fill",
      "prompt": "用括号内动词的适当形式填空（注意先将来时）：\nAussitôt que tu (recevoir) ______ mon message, préviens-moi.",
      "acceptedAnswers": [
        "auras reçu"
      ],
      "reference": "auras reçu。aussitôt que 从句用先将来时表示将来先完成的动作。",
      "rubric": [
        "时态、助动词、过去分词拼写与性数配合正确"
      ],
      "maxScore": 1,
      "sourceRef": "考纲：时态填空必考先将来时；教材示例：PDF 第324页 / printed p.311"
    },
    {
      "id": "q-tense-09",
      "type": "时态填空",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-futur",
      "answerMode": "fill",
      "prompt": "用括号内动词的适当形式填空（注意先将来时）：\nDemain, quand tu (revenir) ______, nous fêterons ton anniversaire.",
      "acceptedAnswers": [
        "seras revenu",
        "tu seras revenu"
      ],
      "reference": "seras revenu。revenir 用 être 构成复合时态，过去分词与 tu 配合。",
      "rubric": [
        "时态、助动词、过去分词拼写与性数配合正确"
      ],
      "maxScore": 1,
      "sourceRef": "考纲：时态填空必考先将来时；教材示例：PDF 第324页 / printed p.311"
    },
    {
      "id": "q-tense-10",
      "type": "时态填空",
      "section": "Grammaire",
      "module": "grammar",
      "knowledgePointId": "kp-futur",
      "answerMode": "fill",
      "prompt": "用括号内动词的适当形式填空（注意先将来时）：\nDemain, nous (aller) ______ au marché.",
      "acceptedAnswers": [
        "irons"
      ],
      "reference": "irons。futur simple 作对比：没有“先完成”的含义，只用简单将来时 aller → irons。",
      "rubric": [
        "时态、助动词、过去分词拼写与性数配合正确"
      ],
      "maxScore": 1,
      "sourceRef": "考纲：时态填空必考先将来时；教材示例：PDF 第324页 / printed p.311"
    },
    {
      "id": "q-frzh-01",
      "type": "法译汉",
      "section": "Traduction",
      "module": "fr_zh",
      "knowledgePointId": "kp-frzh",
      "answerMode": "subjective",
      "prompt": "将下面的法语句子译成汉语。",
      "sourceText": "N’écoutant que son devoir, un médecin va, par une violente tempête de neige, donner ses soins à un malade de la montagne.",
      "reference": "医生只听从自己的职责，冒着猛烈的暴风雪，去为山里的一位病人诊治。",
      "rubric": [
        "准确理解原句主干与逻辑关系（1分）",
        "关键词语与语气译出，中文通顺自然（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第76页 / printed p.63；参考译文为练习用译文"
    },
    {
      "id": "q-frzh-02",
      "type": "法译汉",
      "section": "Traduction",
      "module": "fr_zh",
      "knowledgePointId": "kp-frzh",
      "answerMode": "subjective",
      "prompt": "将下面的法语句子译成汉语。",
      "sourceText": "Le médecin ne se rendit compte de l’épaisseur de la neige qu’une fois sorti de Chamonix.",
      "reference": "医生走出夏蒙尼以后，才意识到积雪有多厚。",
      "rubric": [
        "准确理解原句主干与逻辑关系（1分）",
        "关键词语与语气译出，中文通顺自然（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第76页 / printed p.63；参考译文为练习用译文"
    },
    {
      "id": "q-frzh-03",
      "type": "法译汉",
      "section": "Traduction",
      "module": "fr_zh",
      "knowledgePointId": "kp-frzh",
      "answerMode": "subjective",
      "prompt": "将下面的法语句子译成汉语。",
      "sourceText": "Le médecin eut alors conscience de l’aventure dans laquelle il se lançait.",
      "reference": "这时，医生才意识到自己正投身于怎样的一场冒险。",
      "rubric": [
        "准确理解原句主干与逻辑关系（1分）",
        "关键词语与语气译出，中文通顺自然（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第77页 / printed p.64；参考译文为练习用译文"
    },
    {
      "id": "q-frzh-04",
      "type": "法译汉",
      "section": "Traduction",
      "module": "fr_zh",
      "knowledgePointId": "kp-frzh",
      "answerMode": "subjective",
      "prompt": "将下面的法语句子译成汉语。",
      "sourceText": "Avec la chute du vent, la neige s’était mise à tomber en flocons énormes, mouillés, gros comme des pièces de cent sous, et la couche augmentait avec une rapidité déconcertante.",
      "reference": "风停之后，雪开始大片大片地落下，又湿又大，像大硬币一样，积雪以令人不安的速度越积越厚。",
      "rubric": [
        "准确理解原句主干与逻辑关系（1分）",
        "关键词语与语气译出，中文通顺自然（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第77页 / printed p.64；参考译文为练习用译文"
    },
    {
      "id": "q-frzh-05",
      "type": "法译汉",
      "section": "Traduction",
      "module": "fr_zh",
      "knowledgePointId": "kp-frzh",
      "answerMode": "subjective",
      "prompt": "将下面的法语句子译成汉语。",
      "sourceText": "Il se laissait recouvrir bêtement par la neige, incapable de raisonner, de prendre une décision.",
      "reference": "他呆呆地任凭大雪把自己盖住，既无法思考，也拿不定主意。",
      "rubric": [
        "准确理解原句主干与逻辑关系（1分）",
        "关键词语与语气译出，中文通顺自然（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第77页 / printed p.64；参考译文为练习用译文"
    },
    {
      "id": "q-frzh-06",
      "type": "法译汉",
      "section": "Traduction",
      "module": "fr_zh",
      "knowledgePointId": "kp-frzh",
      "answerMode": "subjective",
      "prompt": "将下面的法语句子译成汉语。",
      "sourceText": "Certains médecins sont souvent sûrs d’eux-mêmes. Ils inspirent la crainte, le respect, parfois l’admiration.",
      "reference": "有些医生常常很自信。他们令人畏惧、令人尊敬，有时还令人钦佩。",
      "rubric": [
        "准确理解原句主干与逻辑关系（1分）",
        "关键词语与语气译出，中文通顺自然（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第79页 / printed p.66；参考译文为练习用译文"
    },
    {
      "id": "q-frzh-07",
      "type": "法译汉",
      "section": "Traduction",
      "module": "fr_zh",
      "knowledgePointId": "kp-frzh",
      "answerMode": "subjective",
      "prompt": "将下面的法语句子译成汉语。",
      "sourceText": "Les bonnes infirmières sont celles qui aiment les bien portants et qui aiment, dans l’homme alité, le bien portant qu’il va redevenir.",
      "reference": "好护士爱的是健康的人；她们在卧床的病人身上，爱的是他即将重新成为的那个健康的人。",
      "rubric": [
        "准确理解原句主干与逻辑关系（1分）",
        "关键词语与语气译出，中文通顺自然（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第80页 / printed p.67；参考译文为练习用译文"
    },
    {
      "id": "q-frzh-08",
      "type": "法译汉",
      "section": "Traduction",
      "module": "fr_zh",
      "knowledgePointId": "kp-frzh",
      "answerMode": "subjective",
      "prompt": "将下面的法语句子译成汉语。",
      "sourceText": "Les mauvaises infirmières sont celles qui aiment les malades, qui s’occupent d’eux comme on s’occupe d’un enfant, qui les traitent comme des êtres diminués, plus ou moins satisfaits de se trouver dans cette situation.",
      "reference": "糟糕的护士是那些爱病人的人：她们像照料孩子一样照料病人，把病人当成被削弱的人，而病人多少也安于这种处境。",
      "rubric": [
        "准确理解原句主干与逻辑关系（1分）",
        "关键词语与语气译出，中文通顺自然（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第80页 / printed p.67；参考译文为练习用译文"
    },
    {
      "id": "q-frzh-09",
      "type": "法译汉",
      "section": "Traduction",
      "module": "fr_zh",
      "knowledgePointId": "kp-frzh",
      "answerMode": "subjective",
      "prompt": "将下面的法语句子译成汉语。",
      "sourceText": "Pour quelques-uns, leur maladie est l’aventure de leur vie et leur donne soudain une importance qu’ils n’espéraient plus en même temps qu’un inépuisable sujet de conversation.",
      "reference": "对某些人而言，疾病成了他们一生中的奇遇，突然赋予他们一种早已不敢奢望的重要性，同时也给了他们一个永远谈不完的话题。",
      "rubric": [
        "准确理解原句主干与逻辑关系（1分）",
        "关键词语与语气译出，中文通顺自然（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第80页 / printed p.67；参考译文为练习用译文"
    },
    {
      "id": "q-frzh-10",
      "type": "法译汉",
      "section": "Traduction",
      "module": "fr_zh",
      "knowledgePointId": "kp-frzh",
      "answerMode": "subjective",
      "prompt": "将下面的法语句子译成汉语。",
      "sourceText": "Il faut détester la maladie, comme il faut détester la pauvreté.",
      "reference": "应该憎恨疾病，就像应该憎恨贫穷一样。",
      "rubric": [
        "准确理解原句主干与逻辑关系（1分）",
        "关键词语与语气译出，中文通顺自然（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第80页 / printed p.67；参考译文为练习用译文"
    },
    {
      "id": "q-zhfr-01",
      "type": "汉译法",
      "section": "Traduction",
      "module": "zh_fr",
      "knowledgePointId": "kp-zhl1",
      "answerMode": "subjective",
      "prompt": "将下面的汉语句子译成法语，并使用指定表达。",
      "hint": "L1 指定表达：faire appel à",
      "sourceText": "这个地区的人们借助风力来发电。",
      "reference": "Dans cette région, les gens font appel à la force du vent pour produire de l’électricité.",
      "rubric": [
        "句型结构与指定表达使用正确（1分）",
        "时态、配合、拼写基本正确，句意完整（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第31页 / printed p.18；参考译文为练习用译文，非教材唯一答案"
    },
    {
      "id": "q-zhfr-02",
      "type": "汉译法",
      "section": "Traduction",
      "module": "zh_fr",
      "knowledgePointId": "kp-zhl1",
      "answerMode": "subjective",
      "prompt": "将下面的汉语句子译成法语，并使用指定表达。",
      "hint": "L1 指定表达：en échange",
      "sourceText": "今年夏天我们去你的乡下别墅度假，作为交换，我的车借给你使用。",
      "reference": "Cet été, nous irons passer nos vacances dans ta villa à la campagne ; en échange, je te prêterai ma voiture.",
      "rubric": [
        "句型结构与指定表达使用正确（1分）",
        "时态、配合、拼写基本正确，句意完整（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第31页 / printed p.18；参考译文为练习用译文，非教材唯一答案"
    },
    {
      "id": "q-zhfr-03",
      "type": "汉译法",
      "section": "Traduction",
      "module": "zh_fr",
      "knowledgePointId": "kp-zhl1",
      "answerMode": "subjective",
      "prompt": "将下面的汉语句子译成法语，并使用指定表达。",
      "hint": "L1 指定表达：faire partie de",
      "sourceText": "对吉卜赛人而言，音乐是他们生活乐趣中不可或缺的一部分。",
      "reference": "Pour les Gitans, la musique fait partie intégrante des plaisirs de leur vie.",
      "rubric": [
        "句型结构与指定表达使用正确（1分）",
        "时态、配合、拼写基本正确，句意完整（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第32页 / printed p.19；参考译文为练习用译文，非教材唯一答案"
    },
    {
      "id": "q-zhfr-04",
      "type": "汉译法",
      "section": "Traduction",
      "module": "zh_fr",
      "knowledgePointId": "kp-zhl2",
      "answerMode": "subjective",
      "prompt": "将下面的汉语句子译成法语，并使用指定表达。",
      "hint": "L2 指定表达：éveiller le soupçon",
      "sourceText": "他的怪异举止引起了邻居们对他的怀疑。",
      "reference": "Son comportement bizarre a éveillé le soupçon de ses voisins.",
      "rubric": [
        "句型结构与指定表达使用正确（1分）",
        "时态、配合、拼写基本正确，句意完整（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第52页 / printed p.39；参考译文为练习用译文，非教材唯一答案"
    },
    {
      "id": "q-zhfr-05",
      "type": "汉译法",
      "section": "Traduction",
      "module": "zh_fr",
      "knowledgePointId": "kp-zhl2",
      "answerMode": "subjective",
      "prompt": "将下面的汉语句子译成法语，并使用指定表达。",
      "hint": "L2 指定表达：sursauter",
      "sourceText": "深更半夜的电话铃声让他从床上惊跳起来。",
      "reference": "La sonnerie du téléphone en pleine nuit l’a fait sursauter dans son lit.",
      "rubric": [
        "句型结构与指定表达使用正确（1分）",
        "时态、配合、拼写基本正确，句意完整（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第52页 / printed p.39；参考译文为练习用译文，非教材唯一答案"
    },
    {
      "id": "q-zhfr-06",
      "type": "汉译法",
      "section": "Traduction",
      "module": "zh_fr",
      "knowledgePointId": "kp-zhl2",
      "answerMode": "subjective",
      "prompt": "将下面的汉语句子译成法语，并使用指定表达。",
      "hint": "L2 指定表达：à plat ventre",
      "sourceText": "和中国家长不同，法国人习惯让婴幼儿趴着睡。",
      "reference": "Contrairement aux parents chinois, les Français ont l’habitude de faire dormir les nourrissons à plat ventre.",
      "rubric": [
        "句型结构与指定表达使用正确（1分）",
        "时态、配合、拼写基本正确，句意完整（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第52页 / printed p.39；参考译文为练习用译文，非教材唯一答案"
    },
    {
      "id": "q-zhfr-07",
      "type": "汉译法",
      "section": "Traduction",
      "module": "zh_fr",
      "knowledgePointId": "kp-zhl2",
      "answerMode": "subjective",
      "prompt": "将下面的汉语句子译成法语，并使用指定表达。",
      "hint": "L2 指定表达：en cas de",
      "sourceText": "我把我的手机号码给你，万一有问题就给我来电。",
      "reference": "Je te donne mon numéro de portable ; en cas de problème, appelle-moi.",
      "rubric": [
        "句型结构与指定表达使用正确（1分）",
        "时态、配合、拼写基本正确，句意完整（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第52页 / printed p.39；参考译文为练习用译文，非教材唯一答案"
    },
    {
      "id": "q-zhfr-08",
      "type": "汉译法",
      "section": "Traduction",
      "module": "zh_fr",
      "knowledgePointId": "kp-zhl3",
      "answerMode": "subjective",
      "prompt": "将下面的汉语句子译成法语，并使用指定表达。",
      "hint": "L3 指定表达：étouffer",
      "sourceText": "学校的教育不应当扼杀孩子们的创造力。",
      "reference": "L’éducation scolaire ne devrait pas étouffer la créativité des enfants.",
      "rubric": [
        "句型结构与指定表达使用正确（1分）",
        "时态、配合、拼写基本正确，句意完整（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第72页 / printed p.59；参考译文为练习用译文，非教材唯一答案"
    },
    {
      "id": "q-zhfr-09",
      "type": "汉译法",
      "section": "Traduction",
      "module": "zh_fr",
      "knowledgePointId": "kp-zhl3",
      "answerMode": "subjective",
      "prompt": "将下面的汉语句子译成法语，并使用指定表达。",
      "hint": "L3 指定表达：au détriment de",
      "sourceText": "经济发展不能以损害环境为代价。",
      "reference": "Le développement économique ne doit pas se faire au détriment de l’environnement.",
      "rubric": [
        "句型结构与指定表达使用正确（1分）",
        "时态、配合、拼写基本正确，句意完整（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第73页 / printed p.60；参考译文为练习用译文，非教材唯一答案"
    },
    {
      "id": "q-zhfr-10",
      "type": "汉译法",
      "section": "Traduction",
      "module": "zh_fr",
      "knowledgePointId": "kp-zhl3",
      "answerMode": "subjective",
      "prompt": "将下面的汉语句子译成法语，并使用指定表达。",
      "hint": "L3 指定表达：censé(e)",
      "sourceText": "任何人都不能推托不懂法律。",
      "reference": "Nul n’est censé ignorer la loi.",
      "rubric": [
        "句型结构与指定表达使用正确（1分）",
        "时态、配合、拼写基本正确，句意完整（1分）"
      ],
      "maxScore": 2,
      "sourceRef": "PDF 第73页 / printed p.60；参考译文为练习用译文，非教材唯一答案"
    },
    {
      "id": "q-read-01",
      "type": "阅读理解",
      "section": "Lecture",
      "module": "reading",
      "knowledgePointId": "kp-read1",
      "answerMode": "subjective",
      "prompt": "阅读下面短文，回答下列问题（可用法语或中文作答）：\n1. Pourquoi le docteur Lambert est-il obligé de skier certains jours ?\n2. Pourquoi refuse-t-il de se considérer comme un héros ?\n3. Selon le texte, en quoi consiste la médecine pour lui ?\n4. Quelle inquiétude le docteur exprime-t-il à la fin du texte ?",
      "sourceText": "Depuis vingt ans, le docteur Lambert soigne les habitants d’un village de montagne. L’hiver, quand la neige bloque les routes, il n’hésite pas à chausser ses skis pour visiter ses patients. « Je ne me sens pas un héros, dit-il. Je fais simplement mon métier. » Pourtant, ses journées commencent souvent avant le lever du soleil et se terminent tard le soir. Les malades le considèrent comme un membre de leur famille. Pour lui, la médecine ne se réduit pas à prescrire des médicaments : écouter, rassurer et accompagner comptent autant que le traitement. Aujourd’hui, beaucoup de jeunes médecins préfèrent travailler en ville, où les équipements sont plus modernes et les horaires plus réguliers. Le docteur Lambert le comprend, mais il espère que de jeunes confrères viendront un jour s’installer dans la région, car la population vieillit et les besoins augmentent.",
      "reference": "1. Parce que, en hiver, la neige bloque les routes et qu’il doit quand même visiter ses patients.\n2. Parce qu’il estime qu’il fait simplement son métier.\n3. Pour lui, la médecine ne se réduit pas à prescrire des médicaments : écouter, rassurer et accompagner comptent autant que le traitement.\n4. Il craint que de jeunes médecins ne viennent pas s’installer dans la région, alors que la population vieillit et que les besoins augmentent.",
      "rubric": [
        "四问内容理解准确，事实与细节定位正确（8分）",
        "法语或中文表达清楚，能用自己的话概括（4.5分）"
      ],
      "maxScore": 12.5,
      "sourceRef": "原创练习短文（非教材原文，命题依据本学期阅读题型）"
    },
    {
      "id": "q-read-02",
      "type": "阅读理解",
      "section": "Lecture",
      "module": "reading",
      "knowledgePointId": "kp-read2",
      "answerMode": "subjective",
      "prompt": "阅读下面短文，回答下列问题（可用法语或中文作答）：\n1. Quels moyens publicitaires sont mentionnés dans le texte ?\n2. Que révèle l’enquête menée dans un lycée ?\n3. Pourquoi les spécialistes conseillent-ils de développer l’esprit critique dès l’école ?\n4. Expliquez en français l’expression « lire les petites lignes ».\n5. Quel est le ton de l’auteur ? Justifiez votre réponse.",
      "sourceText": "Les publicités envahissent notre quotidien : affiches dans la rue, annonces à la télévision, messages sur nos téléphones. Pour retenir notre attention, les publicitaires utilisent des couleurs vives, des images séduisantes et des slogans faciles à mémoriser. Certains font appel à des célébrités pour donner confiance aux consommateurs. Cependant, les jeunes sont de plus en plus conscients des stratégies utilisées. Une enquête menée dans un lycée montre que deux élèves sur trois vérifient les informations avant d’acheter un produit recommandé sur les réseaux sociaux. Ils préfèrent les avis d’autres utilisateurs aux promesses des marques. Les spécialistes conseillent donc de développer l’esprit critique dès l’école : comparer les prix, lire les petites lignes et se demander si l’on a vraiment besoin de ce que l’on désire acheter.",
      "reference": "1. Affiches dans la rue, annonces à la télévision, messages sur les téléphones ; couleurs vives, images séduisantes, slogans faciles à mémoriser, recours à des célébrités.\n2. Deux élèves sur trois vérifient les informations avant d’acheter un produit recommandé sur les réseaux sociaux ; ils préfèrent les avis d’autres utilisateurs aux promesses des marques.\n3. Pour apprendre à comparer les prix, à lire les petites lignes et à se demander si l’on a vraiment besoin de ce que l’on désire acheter.\n4. « Lire les petites lignes » signifie lire attentivement les conditions ou les mentions écrites en petits caractères, que l’on a souvent tendance à ignorer.\n5. Ton informatif et nuancé : l’auteur critique les procédés publicitaires, mais il souligne aussi que les jeunes développent leur esprit critique (réponse ouverte, justifiée par le texte).",
      "rubric": [
        "四问内容理解准确，事实与细节定位正确（8分）",
        "第五问推断合理、语言准确清晰（4.5分）"
      ],
      "maxScore": 12.5,
      "sourceRef": "原创练习短文（非教材原文，命题依据本学期阅读题型）"
    }
  ]
};
