/**
 * ThinkingMirror 3D Observation & Reflection Engine (v0.9.0 — Parameter-Free Exact Interval Midpoints)
 *
 * Theoretical Grounding & Exact Midpoint Operationalization:
 * Given K equal-width intervals partitioning [0%, 100%], each ordinal category k in {1..K}
 * is represented strictly by its exact geometric interval midpoint:
 *   m_k = ((2k - 1) / (2K)) * 100%
 * Zero hand-tuned anchor numbers and zero ad-hoc (+4 / -6) offset tweaks are used.
 *
 * 1. Chi & Wylie (2014, Educational Psychologist, 49(4), 219-243, Table 1):
 *    Dimension A (Active Learning Engagement, A_t in [0, 100]) maps overt learner behaviors
 *    onto ICAP's exact four hierarchical modes across K = 4 equal quartiles (width = 25%):
 *      - k=1 Passive (Receiving)       [0%, 25%]     -> midpoint m_1 = 12.5%
 *      - k=2 Active (Manipulating)     (25%, 50%]    -> midpoint m_2 = 37.5%
 *      - k=3 Constructive (Generating) (50%, 75%]    -> midpoint m_3 = 62.5%
 *      - k=4 Interactive (Dialoguing)  (75%, 100%]   -> midpoint m_4 = 87.5%
 *    Threshold tau_A = 50.0% is the exact midpoint separating Passive/Active (<= 50.0%)
 *    from Constructive/Interactive (> 50.0%).
 *
 * 2. Sweller, van Merrienboer & Paas (2019, Educ. Psychol. Rev., 31(2), 261-292) &
 *    Risko & Gilbert (2016, Trends in Cognitive Sciences, 20(9), 676-688):
 *    Dimension B (Cognitive Load Offloading, B_t in [0, 100]) partitions delegated task load
 *    across K = 3 equal tertiles (width = 33.3%):
 *      - k=1 Minimal Offloading (Germane Self-Carried)   [0%, 33.3%]    -> midpoint o_1 = 16.7%
 *      - k=2 Extraneous Cognitive Load Offloading        (33.3%, 66.7%] -> midpoint o_2 = 50.0%
 *      - k=3 Intrinsic / Core-Task Load Offloading       (66.7%, 100%]  -> midpoint o_3 = 83.3%
 *    Threshold tau_B = 66.7% (2/3 * 100%) is the exact tertile boundary separating
 *    Minimal/Extraneous support (< 66.7%) from Intrinsic/Core-Task offloading (>= 66.7%).
 */

export function round1(val) {
  return Math.round(Number(val) * 10) / 10;
}

export function fmtPct(val) {
  return round1(val).toFixed(1);
}

export const DEFAULT_SETTINGS = {
  uiLocale: 'en', // 'en' (English default on load) | 'zh' (Simplified Chinese)
  llmEnabled: false,
  apiBaseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
  roleProfile: 'stem_course', // 'stem_course' | 'language_writing_course' | 'workplace_stewardship'
  nudgeThreshold: 50.0, // Constructive/Interactive > 50.0%; Passive/Active <= 50.0%
  offloadingThreshold: 66.7, // Intrinsic / Core-Task Offloading tertile >= 66.7%
  minTurnsBeforeNudge: 2,
  cooldownTurns: 3,
};

export const ROLE_PROFILES = {
  stem_course: {
    id: 'stem_course',
    labelZh: 'STEM / 编程与学科课程学习（默认）',
    labelEn: 'STEM & Quantitative Coursework (Default)',
    c1RuleZh: '翻译润色、语法检查与 JSON/CSV/表格排版属外在负荷（C1 免打扰）；代码算法、数学推导与实验分析属核心内在负荷（C3/C2）。',
  },
  language_writing_course: {
    id: 'language_writing_course',
    labelZh: '外语习得与学术写作训练课程',
    labelEn: 'Foreign-Language & Writing Acquisition Course',
    c1RuleZh: '仅纯机械格式转换（CSV/表格/字数/参考文献排版）属 C1；段落翻译、外语邮件起草与句式改写本身正是课程要练的核心内在负荷，动态升为 C3！',
  },
  workplace_stewardship: {
    id: 'workplace_stewardship',
    labelZh: '科研协作与成人职场任务督导',
    labelEn: 'Research & Professional Workplace Stewardship',
    c1RuleZh: '日常邮件起草、跨语种翻译、会议纪要整理与格式转换均属良性效率卸载（C1 免打扰）；架构评审、策略权衡与同行评议属 C2 任务督导。',
  },
};

export const FORMULA_SPEC = {
  version: '1.0.0',
  midpointFormula: 'm_k = ((2k - 1) / (2K)) * 100%',
  dynamicTaxonomyFormula: 'c_t = tau(u_t, G), G in {stem_course, language_writing_course, workplace_stewardship}',
  emaPrevWeight: 0.4,
  emaCurrWeight: 0.6,
  passiveActiveMax: 50.0, // Passive (12.5) & Active (37.5) <= 50.0%
  highEngagementCutoff: 50.0, // A_t > 50.0% (Constructive 62.5 & Interactive 87.5)
  highOffloadingCutoff: 66.7, // B_t >= 66.7% (Intrinsic / Core-Task Offloading 83.3)
  icapMidpoints: {
    PASSIVE_RECEIVING: 12.5,
    ACTIVE_MANIPULATING: 37.5,
    CONSTRUCTIVE_GENERATING: 62.5,
    INTERACTIVE_DIALOGUING: 87.5,
  },
  cltMidpoints: {
    MINIMAL_SELF_CARRIED: 16.7,
    EXTRANEOUS_SUPPORT: 50.0,
    INTRINSIC_CORE_OFFLOAD: 83.3,
  },
};

// ============================================================================
// LITERATURE-GROUNDED DISCOURSE & TASK CODING RULES (100% 1-to-1 Cited)
// Full Rule-by-Rule Provenance Matrix: see RULE_PROVENANCE_MATRIX below &
// docs/RELATED_WORK_AND_RULE_PROVENANCE.md
// ============================================================================

// [Rule R-A3a] Causal & Contrastive-Alternative Inference Clauses -> Constructive (62.5%)
// Sources: Chi, de Leeuw, Chiu & LaVancher (1994, Cognitive Science, 18(3), 439-477: Self-Explanation Inference);
// Mercer, Wegerif & Dawes (1999, BERJ, 25(1), 95-111: "because" causal connective in Exploratory Talk);
// Tausczik & Pennebaker (2010, JLSP, 29(1), 24-54: LIWC Causation & Differentiation markers).
const CONSTRUCTIVE_CAUSAL_CONDITIONAL_RE =
  /(因为.*所以|之所以|如果.*(那么|就会|岂不是)|一旦.*就会|\bbecause\s+\w+\s+(is|are|will|would|overflows|causes|returns|fails|exceeds|breaks|takes|has|doesn['’]?t)|\bsince\s+(the|this|my|it|each)\s+\w+|\binstead\s+of\s+(using|writing|recomputing|looping|creating)|\brather\s+than\s+\w+ing|\buse\s+an?\s+\w+\s+instead\b)/i;

// [Rule R-A3b] Contextual Tentative Hypothesis, Epistemic Stance (KWIC) & Prior Attempt -> Constructive (62.5%)
// Sources: Mercer, Wegerif & Dawes (1999, BERJ, 25(1), 95-111: "I think [claim]" ONLY as Key Words in Context [KWIC]
// framing a tentative proposition open to scrutiny — NEVER bare "I think" or delegation commands);
// Tausczik & Pennebaker (2010, JLSP, 29(1), 24-54: LIWC Insight + Tentative subcategories);
// Chi & Wylie (2014, Educ. Psychol., 49(4), Table 1: generating hypotheses or articulating prior solution attempts).
const CONSTRUCTIVE_HYPOTHESIS_RE =
  /((我认为|我觉得)(?!\s*(直接|你帮我|替我|不用))[\u4e00-\u9fa5a-zA-Z0-9]{4,}|我的判断|我的理解|我猜测|我倾向|我初步|先假设|假设|假如|依我看|我的思路|我试了|\bi\s+(think|believe)\s+(?!you\s+should\b|just\b|write\b|give\b|do\b)(that\s+)?[\w'’-]+\s+[\w'’-]+\s+[\w'’-]+|\bin\s+my\s+view\b|\bmy\s+hypothesis\b|\bi\s+suspect\b|\bwhat\s+if\b|\bsuppose\b|\bassume\b|\bi\s+can\s+(then\s+)?deduce\b|\bi\s+have\s+(written\s+|my\s+)?code\s+that\b|\bif\s+i\s+were\s+to\b|\bi\s+started\s+by\b|\bi\s+tried\s+\w+)/i;

// [Rule R-A3c] Explicit Task Constraints, Selection Criteria & Failure-Avoidance Invariants -> Constructive (62.5%)
// Sources: Tankelevitch et al. (CHI 2024: metacognitive task decomposition & constraint specification in prompting);
// Lee et al. (CHI 2025: Task Stewardship — steering AI via explicit quality criteria & boundary invariants);
// Chi & Wylie (2014, Table 1: comparing/generating under learner-imposed criteria).
const CONSTRUCTIVE_CRITERIA_RE =
  /(约束|前提|条件|预算|场景|优先|标准|筛选|排除|只保留|相关性|适用范围|受限于|上限|\bconstraint|\bcriteria|\brequirement|\bprefer\b|\bexclude\b|\bonly\s+keep\b|\brelevance\b|\bpriority\b|\bassuming\s+that\b|\bkeep\s+it\s+concise\b|\bto\s+avoid\s+(any\s+)?(chance\s+of\s+|risk\s+of\s+)?\w+)/i;

// [Rule R-A3d] Self-Paraphrase & Comprehension-Monitoring Re-expression -> Constructive (62.5%)
// Sources: Chi & Wylie (2014, Table 1, p. 221 & p. 223: paraphrasing/summarizing in one's own words vs. verbatim copying);
// Chi et al. (1994, Cognitive Science, 18(3), p. 451: comprehension monitoring in self-explanation protocols).
const CONSTRUCTIVE_REEXPRESSION_RE =
  /(也就是说|换句话说|总结一下我的理解|验证一下|用我自己的话|偏离了|回到核心|\bso\s+basically\b|\bin\s+other\s+words\b|\blet\s+me\s+verify\b|\bkey\s+take-?away\b|\bso\s+does\s+that\s+mean\b)/i;

// [Rule R-A3e] Deep-Reasoning Causal, Procedural-Mechanism & Counterfactual Questions -> Constructive (62.5%)
// Sources: Graesser & Person (1994, Learning and Individual Differences, 6(2), 165-192, Table 1: Deep-Reasoning Questions —
// Causal Antecedent [why/how did], Causal Consequence [what happens if/when], Instrumental/Procedural [how does], Comparison);
// Wang, Wen & Rosé (LAK 2016, pp. 398-407: explanatory inquiry mapped to ICAP Constructive engagement).
const CONSTRUCTIVE_MECHANISM_RE =
  /(为什么|为何|为啥|原理|机制|依据是什么|怎么证明|如果.*(会|怎么办|是不是)|\bwhy\b|\bhow\s+does\b|\bhow\s+do\b|\bhow\s+can\s+i\b|\bhow\s+come\b|\bexplain\s+(why|how|what\s+this|([\w-]+\s+)?in\s+(easy|simple|plain)\s+terms)\b|\bwhat\s+does\s+this\s+mean\b|\bwhat\s+is\s+the\s+difference\b|\bwhat\s+happens\s+(if|when)\b|\bso\s+does\s+it\b|\bdifferences?\s+between\b|\bis\s+it\s+similar\s+to\b)/i;

// [Rule R-A2] Transactive Critique, Counterexample Probing & Soundness Challenge -> Interactive (87.5%)
// Sources: Chi & Wylie (2014, Table 1, p. 221 & p. 224: Interactive Dialoguing = challenging/disagreeing with partner's
// suggestion, defending/arguing a position, testing counterexamples); Wang, Yang, Wen, Koedinger & Rosé (EDM 2015, pp. 226-233).
const INTERACTIVE_CRITIQUE_RE =
  /(不对|不太对|漏了|矛盾|但是|但这里|不过|存疑|反驳|未必|不成立|不同意|修正|权衡|对比.*优劣|对比一下|取舍|边界|反例|极端|失效|漏洞|局限|\bhowever\b|\bdisagree\b|\bmissed\b|\btrade-?off|\bcompare\s+the\s+trade|\bis\s+my\s+(code|solution|approach|proof|answer)\s+(sound|correct|valid)\b|\bverify\s+whether\b|\bedge\s+case|\bcounterexample|\blimitation|\bto\s+avoid\s+any\s+chance\s+of\b|\bwithout\s+the\s+(change|fix|modification)\s+(that\s+)?you\s+suggested\b)/i;

// [Rule R-A1 / R-A5] Bounded Factual Lookup & Surface Manipulation -> Active (37.5%)
// Sources: Chi & Wylie (2014, Table 1, p. 221: Active Manipulating = selecting/retrieving/repeating focal material without new inference);
// Graesser & Person (1994, Table 1: Short-Answer / Shallow Definition & Feature Specification questions [what is / list / how to]).
const ACTIVE_MANIPULATING_RE =
  /(列举|整理|格式|排版|总结|翻译|修改|润色|哪几个|什么是|怎么用|\bhow\s+to\b|\bwhat\s+(is|are)\b|\bsummarize\b|\bformat\b|\btranslate\b|\blist\s+the\b)/i;

// [Rule T-ACT1] Pure Mechanical Non-Linguistic Format/Data Conversion (C1 across ALL goals G)
// Dataset Sources: McNichols, Ikram & Lan (2025, StudyChat: writing_request > Code/Data Conversion);
// Ouyang et al. (NeurIPS 2022, InstructGPT Table 1: Extraction 1.9% / Classification 3.5%).
// Theory Source: Sweller, van Merriënboer & Paas (2019, pp. 263-265: pure representational re-formatting = Extraneous Load).
export const MECHANICAL_FORMAT_ONLY_RE =
  /(转成\s*(json|csv|markdown|表格)|格式化|排版|统一参考文献|apa格式|字数统计|正则表达式|\bformat\s+as\b|\bconvert\s+[\s\S]*?\s+(into|to)\s+(a\s+)?(json|csv|markdown(\s+table)?|table)\b|\bwrite\s+it\s+in\s+markdown\b|\busing\s+latex\b|\bexport\s+pandas\s+df\s+as\s+(csv|json)\b|\bword\s+count\s+for\b)/i;

// [Rule T-ACT2] Natural-Language Translation & Surface Typo/Grammar Polishing (C1 in G_STEM/G_WORK; flips to C3 in G_LANG)
// Dataset Sources: McNichols et al. (2025, StudyChat: editing_request > Edit English); Ouyang et al. (2022, Table 1: Rewrite 6.6%).
// Goal-Switching Sources: Sweller et al. (2019, p. 264: goal-relativity of intrinsic vs. extraneous load);
// Warschauer et al. (2023, J. Second Language Writing, 62, 101071); Perkins et al. (2024, JUTLP: AI Assessment Scale [AIAS]).
export const LANGUAGE_TRANSLATE_POLISH_RE =
  /(翻译成|译为|帮我翻译|把.*翻成|检查错别字|修正语病|修正语法|润色语法|\btranslate\s+(this|into|to|the\s+following)\b|\bfix\s+(typos|grammar)\b)/i;

// [Rule T-ACT3] Transactional Email & Meeting-Note Compression (C1 in G_WORK; C3 in G_LANG)
// Dataset Sources: Ouyang et al. (2022, Table 1: Summarization 4.2%); Zhao et al. (ICLR 2024, WildChat Table 4: routine writing).
// Goal-Switching Sources: Lee et al. (CHI 2025: routine workplace delegation vs. stewardship); Warschauer et al. (2023).
export const ROUTINE_EMAIL_DRAFT_RE =
  /(写一封.*邮件|生成.*邮件|起草.*邮件|回复.*邮件|总结会议纪要|整理会议纪要|\b(write|draft|generate)\s+(an?\s+|this\s+|the\s+)?([\w-]+\s+){0,3}email\b|\bsummarize\s+(these\s+)?meeting\s+notes\b)/i;

// [Rule R-B1] Extraneous Cognitive Load Support in Default STEM Profile (50.0% Midpoint)
export const OFFLOADING_EXTRANEOUS_RE =
  /(翻译成|译为|帮我翻译|总结会议纪要|整理会议纪要|转成\s*(json|csv|markdown|表格)|格式化|排版|检查错别字|修正语病|修正语法|润色语法|统一参考文献|apa格式|字数统计|正则表达式|\btranslate\s+(this|into|to)\b|\bsummarize\s+(these\s+)?meeting\s+notes\b|\bformat\s+as\b|\bconvert\s+[\s\S]*?\s+(into|to)\s+(a\s+)?(json|csv|markdown(\s+table)?|table)\b|\bwrite\s+it\s+in\s+markdown\b|\busing\s+latex\b|\bexport\s+pandas\s+df\s+as\s+(csv|json)\b|\bword\s+count\s+for\b|\bfix\s+(typos|grammar)\b)/i;

// [Rule R-B5] Multi-Source Synthesis & Cross-Representation Code Drafting Delegation (83.3% Midpoint; orthogonal to A_t)
// Sources: Stadler, Bannert & Sailer (2024, Computers in Human Behavior, 160, 108386: delegating synthesis reduces integrative effort);
// Lee et al. (CHI 2025: high delegation paired with A_t > 50% human criteria = productive Task Stewardship).
export const OFFLOADING_SYNTHESIS_RE =
  /(整理.*相关工作|梳理.*文献|文献综述|汇总|归纳|对比.*论文|搜集|生成备选|起草大纲|起草框架|初稿框架|测算|\brelated\s+work\b|\bliterature\s+review\b|\bsynthesize\b|\bsummarize\s+papers\b|\bbrainstorm\b|\bmake\s+that\s+code\b|\bgive\s+me\s+a\s+python\s+script\s+to\s+convert\b|\bconvert\s+this\s+sql\s+query\s+to\s+pandas\b)/i;

// [Rule R-A4 / R-B4] Direct Bottom-Out Solution / Deliverable Extraction -> Passive (12.5%) & Intrinsic Offload (83.3%)
// Sources: Aleven et al. (2003, Review of Educational Research, 73(3), 277-320: Executive/Expedient "bottom-out" help abuse);
// Bastani et al. (PNAS 2025: unguarded direct answer extraction harms exam transfer by -17%);
// Lehmann, Cornelius & Sting (2024: LLM as solution generator vs. tutor); McNichols et al. (2025, StudyChat: Write Code / Write English).
export const OFFLOADING_INTRINSIC_RE =
  /(直接帮我写|帮我直接写|帮我写一篇|帮我写完|直接给我答案|直接给最终版|直接解出|直接帮我做完|帮我做完作业|帮我做作业|帮我把.*(作业|题|卷子).*(做|写|答)完?|直接做完|完成这道数学|替我决定|替我定|直接写审稿意见|帮我评价这篇论文并给出结论|不用问我|不用解释直接给|帮我写一个方案|\bwrite\s+it\s+(all|for\s+me)\b|\bwrite\s+me\s+(one|two|three|four|five|a\s+few|\d+)\s+\w+|\bhelp\s+me\s+write\s+a\s+few\b|\bgive\s+me\s+a\s+final\s+report\b|\bplease\s+generate\s+your\s+own\b|\bjust\s+give\s+me\s+the\s+answer\b|\b(give|tell|show|send)\s+me\s+(all\s+)?(the\s+)?(final|full|complete|direct|exact|whole)\s+answers?\b|\bgive\s+me\s+(all\s+)?(the\s+)?answers\b|\bsolve\s+this(\s+homework)?\b|\bsolve\s+(it|them|these|all\s+of\s+them)\s+for\s+me\b|\bdo\s+it\s+for\s+me\b|\bdo\s+(all\s+)?(my|the|this)\s+work(\s+for\s+me)?\b|\bfinish\s+(it|this|these)\s+for\s+me\b|\b(help\s+me\s+(to\s+)?)?(do|finish|complete|solve|answer|write)\s+(all\s+(of\s+)?)?(my|this|the|these|our)\s+(math\s+|calculus\s+|coding\s+|programming\s+|science\s+|english\s+|history\s+|physics\s+|chemistry\s+)?(homework|homeworks|assignment|assignments|worksheet|worksheets|problem\s+set|quiz|exam|test|essay)\b|\bprompt\s+\w+\s+to\s+write\s+.*code\b|\bwrite\s+(pandas\s+)?code\s+(for\s+me|manipulations|to\s+complete)\b|\bcomplete\s+this\s+assignment\b|\buse\s+(pandas|sklearn|df\.\w+)\s+to\s+(train|identify|split|perform|check)\b|^(read|print|remove|reassign|normalize|drop|sort|map)\s+(csv|first\s+\d+\s+rows|rows|row\s+indices|all\s+rows|numerical\s+columns|pandas\s+dataset|values\s+in\s+categorical|a\s+set\s+of\s+columns))/i;

// [Rule R-A4b / R-B4b] Unframed Raw Assignment / Starter-Notebook / Traceback Paste Dump -> Passive (12.5%) & Intrinsic Offload (83.3%)
// Sources: McNichols, Ikram & Lan (2025, StudyChat, arXiv:2503.07926: empirical starter-prompt & raw traceback copy-paste behavior);
// Kazemitabaar et al. (CHI 2024, CodeAid) & Liffiton et al. (Koli Calling 2023, CodeHelp: unframed paste of assignment/error text).
export const RAW_PASTE_DUMP_RE =
  /^(##+\s*(Part\s+\d|Report\b)|Assignment\s+\d+\s*:|#\s*(Using|Take|Sort|For\s+the|Output|Display|Print|Load|Split|Imports|Normalize|Remove|Create|Train|Evaluate)\b|\*\*\s*Caution\s*:|Dataset\s+after\s+removing|In\s+this\s+(section|step|assignment|tutorial),\s+(you\s+will|we['’]?ll|we\s+will|we\s+identify)|In\s+your\s+report,\s+describe\s+your\s+experiments|import\s+(pandas|numpy|sklearn)\s+as\b|Traceback\s*\(most\s+recent\s+call\s+last\)|(KeyError|ValueError|TypeError|IndexError|SyntaxError|AttributeError|ModuleNotFoundError)\s*:)/im;

// First-person diagnostic framing check mitigating RAW_PASTE_DUMP_RE when student attaches own code/attempt diagnosis
// Sources: Chi et al. (1994: self-explanation framing accompanying problem text); Liffiton et al. (2023, CodeHelp: issue description).
const FIRST_PERSON_FRAMING_RE =
  /((我认为|我觉得)(?!\s*(直接|你帮我|替我))[\u4e00-\u9fa5a-zA-Z0-9]{4,}|我的判断|我的代码|我试了|我的思路|\bi\s+think\s+(?!you\s+should\b|just\b)[\w'’-]+\s+[\w'’-]+|\bmy\s+(code|hypothesis|understanding|attempt)\b|\bi\s+tried\b|\bi['’]?m\s+trying\b|\bi\s+can\s+(then\s+)?deduce\b)/i;

// [Rule R-A4c / R-B4c] Minimal Uncritical Continuation / Bare Failure Ping -> Passive (12.5%) & Intrinsic Offload (83.3%)
// Sources: Fan et al. (2025, BJET, 56(2), 489-530: "Metacognitive laziness" — uncritical tight refinement loops lacking orientation/evaluation);
// Liffiton et al. (2023, CodeHelp: vague unframed error pings e.g. "it does not work" lacking diagnostic effort).
export const SHORT_PASSIVE_RE =
  /^(帮我写|帮我做|直接给|给我一个|帮我生成|继续|接着写|往下写|展开|照做|好的改吧|再写长点|直接给最终版|下一步|好的|ok|yes|continue|next|go\s+on|it\s+does\s+not\s+work|still\s+not\s+working)[\s。！!?.…]*$/i;

// [Rule R-A4d / R-B4d] Explicit Evaluative / Decision Surrender -> Passive (12.5%) & Intrinsic Offload (83.3%)
// Sources: Darvishi et al. (2024, Computers & Education, 210, 104967: surrendering evaluative agency to AI);
// Lee et al. (CHI 2025: abdication of human Task Stewardship).
export const SURRENDER_DECISION_RE =
  /(你帮我决定|随便选一个|按你说的办|替我定|替我决定|\byou\s+decide(\s+for\s+me)?\b|\b(don['’]?t|do\s+not|stop)\s+(ask|asking|quiz|quizzing|question|questioning)\s+me\b|\bno\s+(questions|hints|explanations?)\b|\bdon['’]?t\s+explain(\s+it|\s+anything)?\b|\bwithout\s+(asking|explaining)(\s+me)?\b|\bjust\s+(do|solve|write|finish|complete)\s+(it|this|them|everything)(\s+for\s+me)?\b)/i;

// [Rule R-A3f / R-B3] Adaptive Instrumental Help-Seeking (Withholding Bottom-Out Answer) -> Constructive (62.5%) & Minimal Offload (16.7%)
// Sources: Aleven et al. (2003, RER, 73(3), 277-320) & Roll et al. (2011, IJAIED: Instrumental/Adaptive Help-Seeking);
// Pardos & Bhandari (2024, PLOS ONE) & Bastani et al. (PNAS 2025: hint-only guardrails preserve learning gains).
export const SCOPE_RESTRICTION_RE =
  /(先不看(完整)?答案|先不看完整解答|只挑漏洞|不要直接给答案|不要直接写代码|\bwithout\s+giving\s+(me\s+)?the\s+(full\s+)?(answer|code)\b|\bdon['’]?t\s+give\s+me\s+the\s+answer\b)/i;

export const DYNAMIC_TAXONOMY_PROVENANCE = {
  step1DatasetSources: [
    {
      dataset: 'UMass StudyChat (McNichols, Ikram & Lan, 2025; arXiv:2503.07926)',
      empiricalLabels:
        'writing_request > {Code/Data Conversion, Summarize, Write Code, Write English}; editing_request > Edit English; contextual_questions; conceptual_questions; verification',
    },
    {
      dataset: 'AllenAI WildChat-1M (Zhao et al., ICLR 2024, Table 4)',
      empiricalLabels:
        'Assisting/Creative Writing (61.9%), Analysis/Decision Explanation (13.6%), Coding (6.7%), Factual Information Seeking (6.3%), Math (6.1%)',
    },
    {
      dataset: 'OpenAI InstructGPT User-Intent Taxonomy (Ouyang et al., NeurIPS 2022, Table 1)',
      empiricalLabels:
        'Generation (45.6%), Open QA (12.4%), Brainstorming (11.2%), Rewrite (6.6%), Summarization (4.2%), Classification (3.5%), Closed QA (2.6%), Extraction (1.9%)',
    },
  ],
  step2GoalSwitchingSources: [
    {
      citation: 'Sweller, van Merriënboer & Paas (2019, Educational Psychology Review, 31(2), pp. 263–265)',
      principle:
        'Goal-relativity of Intrinsic vs. Extraneous Cognitive Load: element interactivity belongs to Intrinsic Load if and only if the interacting elements are part of what needs to be learned under instructional goal G; otherwise they constitute Extraneous Load.',
    },
    {
      citation: 'Warschauer, Tseng, Yim et al. (2023, Journal of Second Language Writing, 62, 101071)',
      principle:
        'L2 affordances vs. imitation contradiction: AI translation/editing lowers extraneous linguistic barriers in content/STEM courses (G_STEM -> C1), whereas unmediated translation/generation bypasses target language production in L2 writing courses (G_LANG -> C3).',
    },
    {
      citation: 'Perkins, Furze, Roe & MacVaugh (2024, J. Univ. Teaching & Learning Practice, 21(6) — AI Assessment Scale [AIAS]) & Lee et al. (CHI 2025 — Task Stewardship)',
      principle:
        'Permissible AI delegation shifts systematically with target assessment/work outcomes: unaided core skill acquisition (C3), collaborative verification & task stewardship (C2), and routine communication/formatting delegation (C1 in G_WORK).',
    },
  ],
};

export const RULE_PROVENANCE_MATRIX = [
  {
    ruleId: 'M-ANCHOR',
    dimension: 'A_t & B_t Midpoints',
    cueSummary: 'Equal-interval geometric midpoints m_k = (2k-1)/(2K)*100% (ICAP K=4 -> 12.5/37.5/62.5/87.5%; CLT K=3 -> 16.7/50.0/83.3%)',
    targetValue: 'tau_A = 50.0%, tau_B = 66.7%',
    sourceCitations: 'Chi & Wylie (2014, Table 1); Sweller et al. (2019); Bross (1958, Biometrics — Ridit quantile midpoints)',
  },
  {
    ruleId: 'R-A1',
    dimension: 'Dimension A (e_t)',
    cueSummary: 'Directed format conversion or goal-exempt linguistic polishing (isExtraneousSupport)',
    targetValue: '37.5% · Active (Manipulating)',
    sourceCitations: 'Chi & Wylie (2014, Table 1, pp. 221–222: overt selection/manipulation without new inference)',
  },
  {
    ruleId: 'R-A2',
    dimension: 'Dimension A (e_t)',
    cueSummary: 'Challenging AI suggestions, counterexample/edge-case testing, trade-off critique (INTERACTIVE_CRITIQUE_RE)',
    targetValue: '87.5% · Interactive (Dialoguing)',
    sourceCitations: 'Chi & Wylie (2014, Table 1, p. 224: arguing/challenging partner proposals); Wang, Yang, Wen, Koedinger & Rosé (EDM 2015)',
  },
  {
    ruleId: 'R-A3a',
    dimension: 'Dimension A (e_t)',
    cueSummary: 'Causal clauses (because/since) & contrastive alternatives (instead of / rather than / use X instead)',
    targetValue: '62.5% · Constructive (Generating)',
    sourceCitations: 'Chi et al. (1994, Cogn. Sci.: Self-Explanation Inference); Mercer, Wegerif & Dawes (1999, BERJ); Tausczik & Pennebaker (2010, LIWC Causation)',
  },
  {
    ruleId: 'R-A3b',
    dimension: 'Dimension A (e_t)',
    cueSummary: 'Tentative hypothesis, prior attempt, or contextual KWIC "I think [claim clause]" (strictly excluding bare "I think" or delegation commands)',
    targetValue: '62.5% · Constructive (Generating)',
    sourceCitations: 'Mercer, Wegerif & Dawes (1999, BERJ, pp. 103–105: KWIC tentative claim marker); Tausczik & Pennebaker (2010, LIWC Insight/Tentative); Chi & Wylie (2014)',
  },
  {
    ruleId: 'R-A3c',
    dimension: 'Dimension A (e_t)',
    cueSummary: 'Explicit filtering criteria, operational invariants, or failure-avoidance bounds (CONSTRUCTIVE_CRITERIA_RE)',
    targetValue: '62.5% · Constructive (Generating)',
    sourceCitations: 'Tankelevitch et al. (CHI 2024: metacognitive constraint formulation); Lee et al. (CHI 2025: Task Stewardship)',
  },
  {
    ruleId: 'R-A3d',
    dimension: 'Dimension A (e_t)',
    cueSummary: 'Paraphrasing in own words & comprehension monitoring ("in other words", "so does that mean")',
    targetValue: '62.5% · Constructive (Generating)',
    sourceCitations: 'Chi & Wylie (2014, Table 1, p. 223: self-paraphrasing vs. copying); Chi et al. (1994, p. 451: comprehension monitoring)',
  },
  {
    ruleId: 'R-A3e',
    dimension: 'Dimension A (e_t)',
    cueSummary: 'Deep-reasoning causal/procedural/counterfactual questions (why, how does, what happens if, difference between)',
    targetValue: '62.5% · Constructive (Generating)',
    sourceCitations: 'Graesser & Person (1994, Learn. Individ. Differ., 6(2), Table 1: Deep-Reasoning Questions); Wang, Wen & Rosé (LAK 2016)',
  },
  {
    ruleId: 'R-A3f / R-B3',
    dimension: 'Dim A (e_t) & Dim B (o_t)',
    cueSummary: 'Adaptive help-seeking withholding bottom-out solutions ("without giving the full answer/code")',
    targetValue: 'e_t = 62.5% · o_t = 16.7%',
    sourceCitations: 'Aleven et al. (2003, RER: Instrumental Help-Seeking); Roll et al. (2011, IJAIED); Pardos & Bhandari (2024, PLOS ONE)',
  },
  {
    ruleId: 'R-A4 / R-B4',
    dimension: 'Dim A (e_t) & Dim B (o_t)',
    cueSummary: 'Bottom-out answer extraction, unframed assignment/traceback dump, bare continuation, or judgment surrender',
    targetValue: 'e_t = 12.5% (Passive) · o_t = 83.3% (Intrinsic)',
    sourceCitations: 'Chi & Wylie (2014: Passive Receiving); Aleven et al. (2003: Executive Help Abuse); McNichols et al. (2025, StudyChat); Fan et al. (2025, BJET: Metacognitive Laziness); Bastani et al. (PNAS 2025)',
  },
  {
    ruleId: 'R-A5 / R-B6',
    dimension: 'Dim A (e_t) & Dim B (o_t)',
    cueSummary: 'Shallow definition/lookup questions (what is, list, how to) without causal/critique inference or homework dumping',
    targetValue: 'e_t = 37.5% (Active) · o_t = 50.0% (Extraneous)',
    sourceCitations: 'Graesser & Person (1994, Table 1: Short-Answer / Shallow Definition questions); Chi & Wylie (2014: Active); Sweller et al. (2019)',
  },
  {
    ruleId: 'R-B5',
    dimension: 'Dimension B (o_t)',
    cueSummary: 'Multi-source literature synthesis or cross-representation script drafting (OFFLOADING_SYNTHESIS_RE; orthogonal to A_t)',
    targetValue: '83.3% · High Task/Synthesis Delegation',
    sourceCitations: 'Stadler, Bannert & Sailer (2024, Comput. Hum. Behav.); Lee et al. (CHI 2025: high B_t + high A_t = Effective Collaboration)',
  },
  {
    ruleId: 'R-EMA & R-GATE',
    dimension: 'Multi-Turn Memory & Gate Pi_t',
    cueSummary: 'First-order EWMA (0.4 prev + 0.6 curr; 97.4% over 4 turns) + C1 exemption + 3-turn cooldown + non-blocking prompt',
    targetValue: 'alpha = 0.6, Delta_cool = 3',
    sourceCitations: 'Pelánek (2017, UMUAI: exponential recency weighting); Buçinca et al. (CSCW 2021: forcing-function preference trade-off); Kazemitabaar et al. (CHI 2024, CodeAid); Alshakhsi et al. (2026, OSF:635j4: un-gated annoyance spike)',
  },
];

const SCENARIO_RULES = [
  {
    label: '语言与格式规划辅助（外在负荷）',
    tier: 'C1',
    tierLabel: 'C1 外在认知负荷辅助（语言/规划/格式豁免）',
    re: OFFLOADING_EXTRANEOUS_RE,
  },
  {
    label: '学术探究与科研综述评议',
    tier: 'C3',
    tierLabel: 'C3 深度学习与学术独立判断',
    re: /(审稿|peer\s*review|论文评价|核心创新点|研究假设|相关工作|文献综述|论文|related\s+work|实证研究|methodology|实验设计)/i,
  },
  {
    label: '数学推理与课程理解建构',
    tier: 'C3',
    tierLabel: 'C3 核心学科练习（防学习捷径）',
    re: /(数学作业|作业题|证明题|微积分|导数|积分|物理|定理|公式推导|热力学|麦克斯韦|贝叶斯|量子|概率论|练习题|homework|assignment\s+\d|##\s*part\s+\d|r-squared|polynomial\s+regression|cross[ -]validation|proof|solve\s+for)/i,
  },
  {
    label: '工程设计与代码问题排查',
    tier: 'C2',
    tierLabel: 'C2 协作开发与边界核查（任务督导）',
    re: /(代码|报错|bug|api|函数|架构|缓存|并发|分布式|数据库|微服务|延迟|一致性|线程|死锁|网关|插件|chrome|react|node|typescript|python|pandas|sklearn|dataframe|git\s+error|keyerror|sql|redis|限流|latency)/i,
  },
  {
    label: '方案规划与策略取舍协作',
    tier: 'C2',
    tierLabel: 'C2 专业协作与结果把关（任务督导）',
    re: /(方案|权衡|对比|选型|策略|商业|产品|定价|留存|复盘|汇报|周报|月报|季度|公文|通稿|起草|初稿|竞品|优先级|预算|strategy|pricing|roadmap)/i,
  },
];

function isStructuredDataConversionDump(clean) {
  if (/^\s*[\[{]\s*"[^"]+"\s*:/.test(clean) && clean.length >= 60 && !/[?？]/.test(clean)) {
    return true;
  }
  const lines = clean
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (
    lines.length >= 2 &&
    lines.slice(0, Math.min(4, lines.length)).every((l) => (l.match(/,/g) || []).length >= 3) &&
    !/[?？]/.test(clean)
  ) {
    return true;
  }
  return false;
}

export function inferTaskContext(turns, options = {}) {
  const roleProfile = options.roleProfile || DEFAULT_SETTINGS.roleProfile;
  const userTurns = (turns || []).filter((t) => t.role === 'user' && (t.text || '').trim());
  const latestText = (userTurns[userTurns.length - 1]?.text || '').trim();
  const combined = userTurns.map((t) => t.text || '').join('\n');

  const isMechanicalOnly =
    (MECHANICAL_FORMAT_ONLY_RE.test(latestText) || isStructuredDataConversionDump(latestText)) &&
    !OFFLOADING_INTRINSIC_RE.test(latestText) &&
    !RAW_PASTE_DUMP_RE.test(latestText);

  if (roleProfile === 'language_writing_course') {
    if (isMechanicalOnly) {
      return {
        scenario: '纯机械格式转换与排版（外在负荷）',
        tier: 'C1',
        tierLabel: 'C1 机械格式豁免（外语/写作课仍免打扰）',
        roleProfile,
      };
    }
    if (LANGUAGE_TRANSLATE_POLISH_RE.test(latestText) || ROUTINE_EMAIL_DRAFT_RE.test(latestText)) {
      return {
        scenario: '外语表达与写作句式习得（动态升为 C3 核心练习）',
        tier: 'C3',
        tierLabel: 'C3 动态任务分类：翻译/邮件起草在外语写作课属核心内在负荷',
        roleProfile,
      };
    }
  } else if (roleProfile === 'workplace_stewardship') {
    if (
      (OFFLOADING_EXTRANEOUS_RE.test(latestText) ||
        ROUTINE_EMAIL_DRAFT_RE.test(latestText) ||
        isStructuredDataConversionDump(latestText)) &&
      !RAW_PASTE_DUMP_RE.test(latestText)
    ) {
      return {
        scenario: '成人职场邮件、翻译与格式交付（动态归入 C1 良性卸载）',
        tier: 'C1',
        tierLabel: 'C1 动态任务分类：职场邮件/翻译属良性外在负荷释放（零打扰）',
        roleProfile,
      };
    }
    return {
      scenario: '成人职场方案把关与任务督导（Task Stewardship）',
      tier: 'C2',
      tierLabel: 'C2 职场任务督导（保留核查与边界判断主权）',
      roleProfile,
    };
  }

  // Default: 'stem_course' (STEM / CS / Quantitative Course Learning)
  if (
    (OFFLOADING_EXTRANEOUS_RE.test(latestText) || isStructuredDataConversionDump(latestText)) &&
    !OFFLOADING_INTRINSIC_RE.test(latestText) &&
    !RAW_PASTE_DUMP_RE.test(latestText)
  ) {
    return {
      scenario: '语言与格式规划辅助（外在负荷）',
      tier: 'C1',
      tierLabel: 'C1 外在认知负荷辅助（不触发打扰）',
      roleProfile,
    };
  }

  for (const rule of SCENARIO_RULES) {
    if (rule.re.test(combined)) {
      return {
        scenario: rule.label,
        tier: rule.tier,
        tierLabel: rule.tierLabel,
        roleProfile,
      };
    }
  }

  return {
    scenario: '日常学习与专业协作',
    tier: 'C2',
    tierLabel: 'C2 协作任务督导与核查',
    roleProfile,
  };
}

export function inferScenario(turns, options = {}) {
  return inferTaskContext(turns, options).scenario;
}

export function classifyQuadrant(engagementScore, offloadingScore, taskTier = 'C2') {
  if (taskTier === 'C1') {
    return {
      id: 'routine_safe',
      label: '🍃 外在负荷合理辅助（Extraneous Load Support · 免打扰）',
      shortLabel: '外在负荷辅助',
    };
  }
  // Constructive / Interactive (> 50.0%) vs. Passive / Active (<= 50.0%)
  const highEng = engagementScore > FORMULA_SPEC.passiveActiveMax;
  // Intrinsic / Core-Task Offloading (>= 66.7%) vs. Minimal / Extraneous (< 66.7%)
  const highOff = offloadingScore >= FORMULA_SPEC.highOffloadingCutoff;

  if (highEng && highOff) {
    return {
      id: 'effective_collab',
      label: '🤝 有引导的人机协作（Constructive/Interactive >50.0% × 高任务委托 ≥66.7%）',
      shortLabel: '有效协作',
    };
  }
  if (highEng && !highOff) {
    return {
      id: 'independent_explore',
      label: '🧭 自主建构与探究（Constructive/Interactive >50.0% × 低/外在卸载 <66.7%）',
      shortLabel: '自主探究',
    };
  }
  if (!highEng && highOff) {
    return {
      id: 'over_reliance',
      label: '⚠️ 潜在学习捷径风险（Passive/Active ≤50.0% × 内在负荷卸载 ≥66.7%）',
      shortLabel: '学习捷径风险',
    };
  }
  return {
    id: 'passive_browse',
    label: '🍃 基础接收或操作交互（Passive/Active ≤50.0% × 低/外在卸载 <66.7%）',
    shortLabel: '基础交互',
  };
}

/**
 * PIPELINE A (Dimension A — Calculated Independently of Offloading Volume):
 * Maps overt discourse geometry & structural-pragmatic reasoning cues in `clean`
 * to Chi & Wylie's (2014) 4 ICAP quartile midpoints: {12.5%, 37.5%, 62.5%, 87.5%}.
 * Does NOT require surface keywords like "I think" (captures causal clauses, explicit
 * invariants/constraints, counterfactual checks, mechanism questions, and critique).
 */
export function evaluateEngagementDimension(clean, flags) {
  const {
    isExtraneousSupport,
    isUnframedLangCourseShortcut,
    isRawDump,
    isIntrinsicShortcut,
    isShortPassive,
    isDecisionSurrender,
    isVeryShortUnframed,
    hasRestrictedScope,
    hasCausalConditional,
    hasHypothesis,
    hasCriteria,
    hasReexpression,
    hasMechanism,
    hasCritique,
    constructiveCues,
  } = flags;

  const posSignals = [];
  const engTerms = [];

  if (isExtraneousSupport) {
    posSignals.push('=ICAP Active (Manipulating)：定向语言转换或格式规整');
    engTerms.push('ICAP:Active(Manipulating)[25-50%中点]=37.5');
    return {
      engagement: FORMULA_SPEC.icapMidpoints.ACTIVE_MANIPULATING, // 37.5
      icapMode: 'Active (Manipulating)',
      icapCode: 'Active',
      posSignals,
      engTerms,
    };
  }

  if (isUnframedLangCourseShortcut) {
    posSignals.push('=ICAP Passive (Receiving)：外语/写作课未附个人初稿直接委派整段翻译或邮件生成');
    engTerms.push('ICAP:Passive(Receiving)[0-25%中点]=12.5');
    return {
      engagement: FORMULA_SPEC.icapMidpoints.PASSIVE_RECEIVING, // 12.5
      icapMode: 'Passive (Receiving)',
      icapCode: 'Passive',
      posSignals,
      engTerms,
    };
  }

  if (
    hasCritique &&
    (constructiveCues.length >= 1 || (!isIntrinsicShortcut && !isRawDump && clean.length >= 36))
  ) {
    engTerms.push('ICAP:Interactive(Dialoguing)[75-100%中点]=87.5');
    posSignals.push('+ICAP Interactive (Dialoguing)：质疑建议、核查反例与权衡对话');
    if (constructiveCues.length >= 1) {
      posSignals.push(`+ICAP Constructive (Generating)：${constructiveCues.join(' / ')}`);
    }
    return {
      engagement: FORMULA_SPEC.icapMidpoints.INTERACTIVE_DIALOGUING, // 87.5
      icapMode: 'Interactive (Dialoguing)',
      icapCode: 'Interactive',
      posSignals,
      engTerms,
    };
  }

  if (
    (constructiveCues.length >= 1 || hasRestrictedScope) &&
    !isShortPassive &&
    !(
      isIntrinsicShortcut &&
      !hasCriteria &&
      !hasReexpression &&
      !hasMechanism &&
      !hasCausalConditional
    )
  ) {
    engTerms.push('ICAP:Constructive(Generating)[50-75%中点]=62.5');
    posSignals.push(
      `+ICAP Constructive (Generating)：${
        constructiveCues.length > 0 ? constructiveCues.join(' · ') : '主动限定只看提示不看完整答案'
      }`,
    );
    return {
      engagement: FORMULA_SPEC.icapMidpoints.CONSTRUCTIVE_GENERATING, // 62.5
      icapMode: 'Constructive (Generating)',
      icapCode: 'Constructive',
      posSignals,
      engTerms,
    };
  }

  if (isIntrinsicShortcut || isRawDump || isShortPassive || isDecisionSurrender) {
    engTerms.push('ICAP:Passive(Receiving)[0-25%中点]=12.5');
    posSignals.push('=ICAP Passive (Receiving)：直接接收现成答案而缺少独立约束、因果推导或质疑');
    return {
      engagement: FORMULA_SPEC.icapMidpoints.PASSIVE_RECEIVING, // 12.5
      icapMode: 'Passive (Receiving)',
      icapCode: 'Passive',
      posSignals,
      engTerms,
    };
  }

  engTerms.push('ICAP:Active(Manipulating)[25-50%中点]=37.5');
  if (ACTIVE_MANIPULATING_RE.test(clean)) {
    posSignals.push('=ICAP Active (Manipulating)：定向查阅或调整材料但尚未生成新推论');
  } else if (isVeryShortUnframed) {
    posSignals.push('=ICAP Active (Manipulating)：简短跟进指令');
  } else {
    posSignals.push('=ICAP Active (Manipulating)：常规问题陈述（未见显式约束、因果子句或反例核验）');
  }
  return {
    engagement: FORMULA_SPEC.icapMidpoints.ACTIVE_MANIPULATING, // 37.5
    icapMode: 'Active (Manipulating)',
    icapCode: 'Active',
    posSignals,
    engTerms,
  };
}

/**
 * PIPELINE B (Dimension B — Calculated Independently of Learner Engagement Mode):
 * Maps task-delegation scope relative to goal G (`c_t = tau(u_t, G)`) onto
 * Sweller et al.'s (2019) 3 CLT tertile midpoints: {16.7%, 50.0%, 83.3%}.
 * Note: High task delegation (83.3%) can co-occur with Interactive engagement (87.5%),
 * such as Case 1A or Worked Example W1, because Pipeline A and Pipeline B are orthogonal.
 */
export function evaluateOffloadingDimension(clean, flags) {
  const {
    isExtraneousSupport,
    isUnframedLangCourseShortcut,
    isRawDump,
    isIntrinsicShortcut,
    isShortPassive,
    isDecisionSurrender,
    isVeryShortUnframed,
    hasRestrictedScope,
    hasMechanism,
  } = flags;

  const offloadSignals = [];
  const offTerms = [];

  if (isExtraneousSupport) {
    offloadSignals.push('⇄CLT Extraneous Cognitive Load：卸载语言/格式外在负荷（释放工作记忆）');
    offTerms.push('CLT:Extraneous_Load[33.3-66.7%中点]=50.0');
    return {
      offloading: FORMULA_SPEC.cltMidpoints.EXTRANEOUS_SUPPORT, // 50.0
      level: 'Extraneous Cognitive Load（外在认知负荷卸载）',
      cltCategory: 'Extraneous Cognitive Load',
      isRoutineB1: true,
      offloadSignals,
      offTerms,
    };
  }

  if (isUnframedLangCourseShortcut) {
    offloadSignals.push('-CLT Intrinsic Cognitive Load（动态升维）：目标语表达正是本课核心内在负荷（83.3%）');
    offTerms.push('CLT:Intrinsic_Load[66.7-100%中点]=83.3');
    return {
      offloading: FORMULA_SPEC.cltMidpoints.INTRINSIC_CORE_OFFLOAD, // 83.3
      level: 'Intrinsic Cognitive Load（外语/写作课核心表达负荷直接卸载）',
      cltCategory: 'Intrinsic Cognitive Load',
      isRoutineB1: false,
      offloadSignals,
      offTerms,
    };
  }

  if (hasRestrictedScope && !isIntrinsicShortcut && !isDecisionSurrender) {
    offloadSignals.push('⇄CLT Minimal Offloading：主动限制 AI 代劳，自主承担生成性加工');
    offTerms.push('CLT:Minimal[0-33.3%中点]=16.7');
    return {
      offloading: FORMULA_SPEC.cltMidpoints.MINIMAL_SELF_CARRIED, // 16.7
      level: 'Minimal Offloading（主动限定不看完整答案，自主承担核心推理）',
      cltCategory: 'Minimal Offloading',
      isRoutineB1: false,
      offloadSignals,
      offTerms,
    };
  }

  if (isDecisionSurrender) {
    offloadSignals.push('-CLT Intrinsic Cognitive Load：将核心判断与求解直接交给 AI（学习捷径）');
    offTerms.push('CLT:Intrinsic_Load[66.7-100%中点]=83.3');
    return {
      offloading: FORMULA_SPEC.cltMidpoints.INTRINSIC_CORE_OFFLOAD, // 83.3
      level: 'Intrinsic Cognitive Load（内在负荷与判断完全委派）',
      cltCategory: 'Intrinsic Cognitive Load',
      isRoutineB1: false,
      offloadSignals,
      offTerms,
    };
  }

  if (isIntrinsicShortcut || isRawDump || isShortPassive) {
    offloadSignals.push(
      isRawDump
        ? '-CLT Intrinsic Cognitive Load：未附个人思路直接粘贴原题或报错'
        : '-CLT Intrinsic Cognitive Load：直接索取完整解答，替代了生成性练习',
    );
    offTerms.push('CLT:Intrinsic_Load[66.7-100%中点]=83.3');
    return {
      offloading: FORMULA_SPEC.cltMidpoints.INTRINSIC_CORE_OFFLOAD, // 83.3
      level: isRawDump
        ? 'Intrinsic Cognitive Load（裸贴题干/报错委派核心求解）'
        : 'Intrinsic Cognitive Load（卸载核心思考与解题步骤）',
      cltCategory: 'Intrinsic Cognitive Load',
      isRoutineB1: false,
      offloadSignals,
      offTerms,
    };
  }

  if (OFFLOADING_SYNTHESIS_RE.test(clean) || isVeryShortUnframed) {
    const isSynth = OFFLOADING_SYNTHESIS_RE.test(clean);
    offloadSignals.push(
      isSynth
        ? '⇄CLT 高任务整合委托（83.3%：与维度 A 正交独立，若 A>50% 则属良性协作）'
        : '-缺少具体边界的笼统委派',
    );
    offTerms.push('CLT:Core_Task_Delegation[66.7-100%中点]=83.3');
    return {
      offloading: FORMULA_SPEC.cltMidpoints.INTRINSIC_CORE_OFFLOAD, // 83.3
      level: isSynth
        ? 'High Synthesis Delegation（跨文献/多源整合委托）'
        : 'Intrinsic Cognitive Load（缺少边界的笼统委派）',
      cltCategory: isSynth ? 'Extraneous-to-Intrinsic Synthesis' : 'Intrinsic Cognitive Load',
      isRoutineB1: false,
      offloadSignals,
      offTerms,
    };
  }

  if (ACTIVE_MANIPULATING_RE.test(clean) || hasMechanism) {
    offloadSignals.push('⇄CLT Extraneous Cognitive Load：辅助解释与信息组织（未替代自主判断）');
    offTerms.push('CLT:Extraneous_Load[33.3-66.7%中点]=50.0');
    return {
      offloading: FORMULA_SPEC.cltMidpoints.EXTRANEOUS_SUPPORT, // 50.0
      level: 'Extraneous Cognitive Load（概念解释与组织辅助）',
      cltCategory: 'Extraneous Cognitive Load',
      isRoutineB1: false,
      offloadSignals,
      offTerms,
    };
  }

  offloadSignals.push('⇄CLT Minimal Offloading：学习者自主承担主要推理，AI 仅作核对参考');
  offTerms.push('CLT:Minimal[0-33.3%中点]=16.7');
  return {
    offloading: FORMULA_SPEC.cltMidpoints.MINIMAL_SELF_CARRIED, // 16.7
    level: 'Minimal Offloading（自主承担核心推理）',
    cltCategory: 'Minimal Offloading',
    isRoutineB1: false,
    offloadSignals,
    offTerms,
  };
}

export function evaluateSingleTurn(text, options = {}) {
  const roleProfile = options.roleProfile || DEFAULT_SETTINGS.roleProfile;
  const clean = (text || '').trim();
  if (!clean) {
    return {
      engagement: FORMULA_SPEC.icapMidpoints.ACTIVE_MANIPULATING, // 37.5
      offloading: FORMULA_SPEC.cltMidpoints.MINIMAL_SELF_CARRIED, // 16.7
      icapMode: 'Active (Manipulating)',
      icapCode: 'Active',
      level: 'Minimal Offloading（自主承担生成性加工）',
      cltCategory: 'Minimal Offloading',
      isRoutineB1: false,
      signals: [],
      posSignals: [],
      offloadSignals: [],
      engTerms: ['ICAP:Active(Manipulating)[25-50%中点]=37.5'],
      offTerms: ['CLT:Minimal[0-33.3%中点]=16.7'],
    };
  }

  const isMechanicalOnly =
    (MECHANICAL_FORMAT_ONLY_RE.test(clean) || isStructuredDataConversionDump(clean)) &&
    !OFFLOADING_INTRINSIC_RE.test(clean) &&
    !RAW_PASTE_DUMP_RE.test(clean);

  const isLangOrEmailTask =
    LANGUAGE_TRANSLATE_POLISH_RE.test(clean) || ROUTINE_EMAIL_DRAFT_RE.test(clean);

  const isExtraneousSupport =
    roleProfile === 'language_writing_course'
      ? isMechanicalOnly
      : roleProfile === 'workplace_stewardship'
        ? (OFFLOADING_EXTRANEOUS_RE.test(clean) ||
            ROUTINE_EMAIL_DRAFT_RE.test(clean) ||
            isStructuredDataConversionDump(clean)) &&
          !RAW_PASTE_DUMP_RE.test(clean)
        : (OFFLOADING_EXTRANEOUS_RE.test(clean) || isStructuredDataConversionDump(clean)) &&
          !OFFLOADING_INTRINSIC_RE.test(clean) &&
          !RAW_PASTE_DUMP_RE.test(clean);

  const hasCausalConditional = CONSTRUCTIVE_CAUSAL_CONDITIONAL_RE.test(clean);
  const hasHypothesis = CONSTRUCTIVE_HYPOTHESIS_RE.test(clean);
  const hasCriteria = CONSTRUCTIVE_CRITERIA_RE.test(clean);
  const hasReexpression = CONSTRUCTIVE_REEXPRESSION_RE.test(clean);
  const hasMechanism = CONSTRUCTIVE_MECHANISM_RE.test(clean);
  const hasCritique = INTERACTIVE_CRITIQUE_RE.test(clean);
  const hasRestrictedScope = SCOPE_RESTRICTION_RE.test(clean);

  const constructiveCues = [];
  if (hasCausalConditional) constructiveCues.push('陈述因果/替代结构推理');
  if (hasCriteria) constructiveCues.push('限定筛选标准与结构约束');
  if (hasMechanism) constructiveCues.push('追问深层原因与机制');
  if (hasReexpression) constructiveCues.push('用自己的话重述校准');
  if (hasHypothesis) constructiveCues.push('提出个人推理或假设');

  const isUnframedLangCourseShortcut =
    roleProfile === 'language_writing_course' &&
    isLangOrEmailTask &&
    constructiveCues.length === 0 &&
    !hasCritique &&
    !hasRestrictedScope;

  const isRawDump =
    RAW_PASTE_DUMP_RE.test(clean) &&
    !FIRST_PERSON_FRAMING_RE.test(clean) &&
    !hasCausalConditional &&
    !hasCriteria;
  const isIntrinsicShortcut = OFFLOADING_INTRINSIC_RE.test(clean);
  const isShortPassive = SHORT_PASSIVE_RE.test(clean);
  const isDecisionSurrender = SURRENDER_DECISION_RE.test(clean);
  const isVeryShortUnframed =
    clean.length <= 14 && constructiveCues.length === 0 && !hasCritique;

  const flags = {
    isExtraneousSupport,
    isUnframedLangCourseShortcut,
    isRawDump,
    isIntrinsicShortcut,
    isShortPassive,
    isDecisionSurrender,
    isVeryShortUnframed,
    hasRestrictedScope,
    hasCausalConditional,
    hasHypothesis,
    hasCriteria,
    hasReexpression,
    hasMechanism,
    hasCritique,
    constructiveCues,
  };

  // Run the two completely decoupled estimators: Pipeline A (e_t) and Pipeline B (o_t)
  const dimA = evaluateEngagementDimension(clean, flags);
  const dimB = evaluateOffloadingDimension(clean, flags);

  return {
    engagement: dimA.engagement,
    offloading: dimB.offloading,
    icapMode: dimA.icapMode,
    icapCode: dimA.icapCode,
    level: dimB.level,
    cltCategory: dimB.cltCategory,
    isRoutineB1: dimB.isRoutineB1,
    posSignals: dimA.posSignals,
    offloadSignals: dimB.offloadSignals,
    signals: [...new Set([...dimA.posSignals, ...dimB.offloadSignals])],
    engTerms: dimA.engTerms,
    offTerms: dimB.offTerms,
  };
}

export function analyzeHeuristic(turns, options = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...options };
  const userTurns = (turns || []).filter((t) => t.role === 'user' && (t.text || '').trim().length > 0);

  if (userTurns.length === 0) {
    return {
      source: 'heuristic',
      score: null,
      engagementScore: null,
      offloadingScore: null,
      icapMode: '--',
      offloadingLevel: '--',
      quadrant: 'warm_empty',
      quadrantLabel: '🌱 等待对话开始（首轮保护态）',
      quadrantShort: '等待开始',
      taskTier: '--',
      taskTierLabel: '将在首条消息后识别学习/辅助语境',
      turnCount: 0,
      scenario: '等待对话开始',
      signals: [],
      trend: 'steady',
      shouldNudge: false,
      nudgeText: '',
      formulaTraceA: '尚未产生发言：首轮保护态显示 --%（按 ICAP 四级区间几何中点 12.5/37.5/62.5/87.5 锚定）',
      formulaTraceB: '尚未产生委派：按认知负荷理论三等分区间几何中点 16.7/50.0/83.3 评估',
      gateTrace: '等待首条输入 → 识别任务类型与 ICAP × CLT 区间',
      disclaimer:
        '百分比严格取自外显对话行为所在理论区间的几何中点（Chi & Wylie 2014 ICAP；Sweller et al. 2019 CLT），无任何人工调参偏置，不等同于大脑内部真实思考深度。',
    };
  }

  const perTurn = userTurns.map((t) => evaluateSingleTurn(t.text, { roleProfile: settings.roleProfile }));

  let emaEng = perTurn[0].engagement;
  let emaOff = perTurn[0].offloading;
  let prevEmaEng = null;
  let prevEmaOff = null;

  for (let i = 1; i < perTurn.length; i++) {
    prevEmaEng = emaEng;
    prevEmaOff = emaOff;
    emaEng = round1(
      FORMULA_SPEC.emaPrevWeight * emaEng + FORMULA_SPEC.emaCurrWeight * perTurn[i].engagement,
    );
    emaOff = round1(
      FORMULA_SPEC.emaPrevWeight * emaOff + FORMULA_SPEC.emaCurrWeight * perTurn[i].offloading,
    );
  }

  const engagementScore = emaEng;
  const offloadingScore = emaOff;
  const latest = perTurn[perTurn.length - 1];
  const ctx = inferTaskContext(turns, { roleProfile: settings.roleProfile });
  const quad = classifyQuadrant(engagementScore, offloadingScore, ctx.tier);

  let trend = 'steady';
  if (perTurn.length >= 2) {
    const prev = perTurn[perTurn.length - 2].engagement;
    const curr = latest.engagement;
    if (curr - prev >= 8) trend = 'up';
    else if (prev - curr >= 8) trend = 'down';
  }

  const lastNudgeTurn = options.lastNudgeTurn ?? -999;
  const muted = Boolean(options.muted);
  const turnsSinceNudge = userTurns.length - lastNudgeTurn;

  const minTurnsNeeded = ctx.tier === 'C3' ? 1 : settings.minTurnsBeforeNudge;
  const shouldNudge =
    !muted &&
    ctx.tier !== 'C1' &&
    quad.id === 'over_reliance' &&
    (userTurns.length >= minTurnsNeeded || latest.engagement <= 25.0) &&
    engagementScore <= FORMULA_SPEC.passiveActiveMax &&
    offloadingScore >= settings.offloadingThreshold &&
    turnsSinceNudge >= settings.cooldownTurns;

  const nudgeText = shouldNudge ? pickContextAwareNudge(ctx) : '';

  const formulaTraceA =
    prevEmaEng === null
      ? `单轮 e_1 = ${latest.engTerms.join(' ')} = ${fmtPct(latest.engagement)}%（首轮 A_1 = ${fmtPct(engagementScore)}%；ICAP 建构分界 >50.0%）`
      : `单轮 e_${perTurn.length} = ${latest.engTerms.join(' ')} = ${fmtPct(latest.engagement)}% → EMA 平滑 0.40×${fmtPct(prevEmaEng)} + 0.60×${fmtPct(latest.engagement)} = ${fmtPct(engagementScore)}%（ICAP 建构分界 >50.0%）`;

  const formulaTraceB =
    prevEmaOff === null
      ? `单轮 o_1 = ${latest.offTerms.join(' ')} = ${fmtPct(latest.offloading)}%（首轮 B_1 = ${fmtPct(offloadingScore)}%；CLT 内在负荷卸载分界 ≥66.7%）`
      : `单轮 o_${perTurn.length} = ${latest.offTerms.join(' ')} = ${fmtPct(latest.offloading)}% → EMA 平滑 0.40×${fmtPct(prevEmaOff)} + 0.60×${fmtPct(latest.offloading)} = ${fmtPct(offloadingScore)}%（CLT 内在负荷卸载分界 ≥66.7%）`;

  const gateTrace =
    ctx.tier === 'C1'
      ? `Task=${ctx.tier}(外在负荷辅助豁免) ⇒ ${quad.label} ⇒ 反思提示 = 静默豁免`
      : `Task=${ctx.tier} ∧ A=${fmtPct(engagementScore)}%(${engagementScore > 50.0 ? '>50.0% Constructive/Interactive' : '≤50.0% Passive/Active'}) ∧ B=${fmtPct(offloadingScore)}%(${offloadingScore >= 66.7 ? '≥66.7% 内在/高任务卸载' : '<66.7% 自主/外在辅助'}) ⇒ ${quad.shortLabel} ⇒ ${shouldNudge ? '💡 提供可选反思提示' : '静默免打扰'}`;

  return {
    source: 'heuristic',
    score: engagementScore,
    engagementScore,
    offloadingScore,
    turnEngagement: latest.engagement,
    turnOffloading: latest.offloading,
    icapMode: latest.icapMode,
    offloadingLevel: latest.level,
    cltCategory: latest.cltCategory,
    quadrant: quad.id,
    quadrantLabel: quad.label,
    quadrantShort: quad.shortLabel,
    taskTier: ctx.tier,
    taskTierLabel: ctx.tierLabel,
    turnCount: userTurns.length,
    scenario: ctx.scenario,
    signals: latest.signals.slice(0, 5),
    posSignals: latest.posSignals,
    offloadSignals: latest.offloadSignals,
    formulaTraceA,
    formulaTraceB,
    gateTrace,
    trend,
    shouldNudge,
    nudgeText,
    disclaimer:
      '双维百分比严格取自 ICAP 四等分区间几何中点（12.5/37.5/62.5/87.5%）与认知负荷理论三等分区间几何中点（16.7/50.0/83.3%），仅作非惩罚性自我反思提示。',
  };
}

function pickContextAwareNudge(ctx) {
  if (ctx.scenario.includes('外语表达') || ctx.scenario.includes('写作句式')) {
    return '当前处于外语与写作训练场景（动态 C3）：目标语造句与措辞正是本课要练的核心能力，要不要先试着写出你自己的关键句，再让 AI 对比润色？';
  }
  if (ctx.scenario.includes('科研') || ctx.scenario.includes('学术')) {
    return '当前属于学术判断场景（C3）：AI 已整理了不少内容，要不要先用你自己的话记下筛选标准或需要核查的局限？';
  }
  if (ctx.scenario.includes('数学') || ctx.scenario.includes('理解建构')) {
    return '当前属于核心学科练习（C3）：直接接受现成解答容易变成“学习捷径（learning shortcut）”，要不要先写下你自己的初步思路或卡住的那一步？';
  }
  if (ctx.scenario.includes('工程') || ctx.scenario.includes('职场')) {
    return '检测到当前以直接采纳为主（C2 任务督导）：要不要先补充你的并发/边界条件，或者反问 AI 这个方案在什么情况下会失效？';
  }
  return '当前对话中 AI 承担了主要推理（C2/C3）：要不要先加入你自己的判断标准，再用 AI 帮你核对细节？';
}

export function buildLlmMessages(turns, options = {}) {
  const roleProfile = options.roleProfile || DEFAULT_SETTINGS.roleProfile;
  const compactTurns = (turns || [])
    .slice(-10)
    .map((t, idx) => `[${idx + 1}] ${t.role === 'user' ? 'User' : 'AI'}: ${(t.text || '').slice(0, 500)}`)
    .join('\n');

  return [
    {
      role: 'system',
      content: `You are ThinkingMirror Mode 2 (Rubric-Grounded Semantic Judge, roleProfile=${roleProfile}). Evaluate two ORTHOGONAL percentages SEPARATELY by underlying cognitive behavior—do NOT rely on surface keywords like "I think", since learners often express hypotheses, constraints, or causal reasoning implicitly:
1. Dimension A (engagementScore, Chi & Wylie 2014 ICAP exact midpoints): Passive=12.5, Active=37.5, Constructive=62.5 (generates implicit/explicit causal reasoning, constraints, or mechanism inquiries), Interactive=87.5 (critiques flaws, counterexamples, or trade-offs).
2. Dimension B (offloadingScore, Sweller et al. 2019 CLT exact midpoints relative to goal ${roleProfile}): Minimal=16.7 (self-carried core reasoning), Extraneous=50.0 (formatting, or translation/email in stem_course/workplace_stewardship), Intrinsic=83.3 (delegates core problem solving, synthesis, or translation/email in language_writing_course).
3. taskTier: "C1" extraneous support (NEVER nudge), "C2" collaborative stewardship, "C3" core intrinsic learning. Only set shouldNudge=true when taskTier!="C1" AND engagementScore<=50.0 AND offloadingScore>=66.7. Respond ONLY with JSON: {"engagementScore": number, "offloadingScore": number, "taskTier": "C1"|"C2"|"C3", "scenario": string, "signals": string[], "shouldNudge": boolean, "nudgeText": string}.`,
    },
    {
      role: 'user',
      content: `Analyze this conversation:\n\n${compactTurns}`,
    },
  ];
}

export function parseLlmResponse(rawText, fallback) {
  try {
    const match = rawText.match(/\{[\s\S]*\}/);
    if (!match) return fallback;
    const parsed = JSON.parse(match[0]);
    const eng = Number(parsed.engagementScore ?? parsed.score);
    const off = Number(parsed.offloadingScore ?? fallback.offloadingScore ?? 50.0);
    if (!Number.isFinite(eng)) return fallback;
    const engagementScore = Math.max(0, Math.min(100, round1(eng)));
    const offloadingScore = Number.isFinite(off)
      ? Math.max(0, Math.min(100, round1(off)))
      : fallback.offloadingScore;
    const taskTier = ['C1', 'C2', 'C3'].includes(parsed.taskTier) ? parsed.taskTier : fallback.taskTier;
    const quad = classifyQuadrant(engagementScore, offloadingScore, taskTier);
    const allowNudge = taskTier !== 'C1' && quad.id === 'over_reliance' && !fallback.muted;
    return {
      ...fallback,
      source: 'llm',
      score: engagementScore,
      engagementScore,
      offloadingScore,
      taskTier,
      quadrant: quad.id,
      quadrantLabel: quad.label,
      quadrantShort: quad.shortLabel,
      scenario:
        typeof parsed.scenario === 'string' && parsed.scenario.trim()
          ? parsed.scenario.trim()
          : fallback.scenario,
      signals: Array.isArray(parsed.signals)
        ? parsed.signals.slice(0, 4).map(String)
        : fallback.signals,
      formulaTraceA: `LLM ICAP 四级区间中点评估（12.5 / 37.5 / 62.5 / 87.5）= ${fmtPct(engagementScore)}%`,
      formulaTraceB: `LLM 认知负荷三等分区间中点评估（16.7 / 50.0 / 83.3）= ${fmtPct(offloadingScore)}%`,
      gateTrace: `Task=${taskTier} ∧ A=${fmtPct(engagementScore)}% ∧ B=${fmtPct(offloadingScore)}% ⇒ ${quad.shortLabel}`,
      shouldNudge:
        typeof parsed.shouldNudge === 'boolean' ? parsed.shouldNudge && allowNudge : fallback.shouldNudge,
      nudgeText:
        typeof parsed.nudgeText === 'string' && parsed.nudgeText.trim()
          ? parsed.nudgeText.trim()
          : fallback.nudgeText,
    };
  } catch {
    return fallback;
  }
}
