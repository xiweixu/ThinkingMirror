(() => {
  if (window.__thinkMirrorMounted) {
    return;
  }
  window.__thinkMirrorMounted = true;

  const state = {
    uiLocale: 'en', // English by default on load; switchable via popup or panel EN/中文 toggle
    muted: false,
    expanded: false,
    lastNudgeTurn: -999,
    activeNudgeTurn: -999,
    nudgeDismissedAtTurn: -999,
    resetOffset: 0,
    lastTurnHash: '',
    lastCapturedAt: 0,
    capturedPrompts: [],
    analysis: {
      score: null,
      engagementScore: null,
      offloadingScore: null,
      quadrant: 'warm_empty',
      quadrantLabel: 'Ready — waiting for first message',
      quadrantShort: 'Ready',
      taskTier: '--',
      taskTierLabel: 'Task context detected automatically on first message',
      turnCount: 0,
      scenario: 'Ready',
      signals: [],
      trend: 'steady',
      shouldNudge: false,
      nudgeText: '',
      disclaimer:
        'Percentages reflect observable prompt patterns (ICAP τ_E=50.0% × Cognitive Load τ_O=66.7%), never internal thought depth.',
      source: 'heuristic',
    },
  };

  function collectPairNodes(selector, isUserFn) {
    const nodes = document.querySelectorAll(selector);
    if (!nodes || nodes.length === 0) return [];
    const out = [];
    nodes.forEach((el) => {
      const text = (el.innerText || el.textContent || '').trim();
      if (!text) return;
      out.push({ role: isUserFn(el) ? 'user' : 'assistant', text });
    });
    return out;
  }

  function extractDomTurns() {
    // 1. Explicit ThinkMirror Playground / Sandbox / Guide attributes
    const playgroundNodes = document.querySelectorAll('[data-thinkmirror-role]');
    if (playgroundNodes.length > 0) {
      const turns = [];
      playgroundNodes.forEach((el) => {
        const role = el.getAttribute('data-thinkmirror-role');
        const text = (el.innerText || el.textContent || '').trim();
        if ((role === 'user' || role === 'assistant') && text) {
          turns.push({ role, text });
        }
      });
      if (turns.length > 0) return turns;
    }

    // 2. ChatGPT (chatgpt.com / chat.openai.com)
    const gptNodes = document.querySelectorAll('[data-message-author-role]');
    if (gptNodes.length > 0) {
      const turns = [];
      gptNodes.forEach((el) => {
        const role = el.getAttribute('data-message-author-role');
        const text = (el.innerText || el.textContent || '').trim();
        if ((role === 'user' || role === 'assistant') && text) {
          turns.push({ role, text });
        }
      });
      if (turns.length > 0) return turns;
    }

    // 3. Claude (claude.ai) — supports both data-testid and font-user-message / font-claude-message
    const claudeTurns = collectPairNodes(
      '[data-testid="user-message"], .font-user-message, .font-claude-message, [data-testid="assistant-message"]',
      (el) =>
        el.getAttribute('data-testid') === 'user-message' ||
        el.classList.contains('font-user-message'),
    );
    if (claudeTurns.length > 0) return claudeTurns;

    // 4. Google Gemini (gemini.google.com)
    const geminiTurns = collectPairNodes(
      'user-query, model-response, .user-query-bubble-with-background, .model-response-text',
      (el) =>
        el.tagName.toLowerCase() === 'user-query' ||
        el.classList.contains('user-query-bubble-with-background'),
    );
    if (geminiTurns.length > 0) return geminiTurns;

    // 5. DeepSeek (chat.deepseek.com)
    const hostName = (location.hostname || '').toLowerCase();
    if (hostName.includes('deepseek.com')) {
      const dsTurns = collectPairNodes(
        '.fbb737a4, .ds-markdown, [class*="chat-message-user"], [class*="chat-message-assistant"]',
        (el) =>
          el.classList.contains('fbb737a4') ||
          /user/i.test(el.className || '') ||
          !el.classList.contains('ds-markdown'),
      );
      if (dsTurns.length > 0) return dsTurns;
    }

    // 6. Microsoft Copilot (copilot.microsoft.com / m365.cloud.microsoft)
    const copilotTurns = collectPairNodes(
      '[data-content="user-message"], [data-content="ai-message"], [data-testid="user-message"]',
      (el) =>
        el.getAttribute('data-content') === 'user-message' ||
        el.getAttribute('data-testid') === 'user-message',
    );
    if (copilotTurns.length > 0) return copilotTurns;

    // 7. Kimi (kimi.com / kimi.moonshot.cn) & Doubao (doubao.com) & Perplexity (perplexity.ai)
    const multiPlatformTurns = collectPairNodes(
      '[data-testid="send_message"], [data-testid="receive_message"], [class*="segment-user"], [class*="segment-assistant"], [class*="chat-content-item-user"], [class*="chat-content-item-assistant"], h1[class*="query"], [data-testid*="user-query"]',
      (el) => {
        const dt = el.getAttribute('data-testid') || '';
        const cls = typeof el.className === 'string' ? el.className : '';
        return (
          dt === 'send_message' ||
          dt.includes('user-query') ||
          el.tagName.toLowerCase() === 'h1' ||
          /user|query/i.test(cls)
        );
      },
    );
    if (multiPlatformTurns.length > 0) return multiPlatformTurns;

    return [];
  }

  function extractTurns() {
    const domTurns = extractDomTurns();
    if (state.capturedPrompts.length === 0) return domTurns;

    // Count how many times each normalized user prompt already appears in DOM turns
    // so repeated identical prompts ("help me to do my homework, don't ask me") are NEVER collapsed!
    const domUserCounts = new Map();
    domTurns
      .filter((t) => t.role === 'user')
      .forEach((t) => {
        const norm = t.text.replace(/\s+/g, ' ').trim();
        if (norm) domUserCounts.set(norm, (domUserCounts.get(norm) || 0) + 1);
      });

    const merged = [...domTurns];
    for (const promptText of state.capturedPrompts) {
      const norm = promptText.replace(/\s+/g, ' ').trim();
      if (!norm) continue;
      const existing = domUserCounts.get(norm) || 0;
      if (existing > 0) {
        domUserCounts.set(norm, existing - 1);
      } else {
        merged.push({ role: 'user', text: promptText });
      }
    }
    return merged;
  }

  // Non-intrusive composer observer: captures submitted prompts across ANY AI web interface
  function readActiveComposerText(rootEl) {
    const candidates = [];
    if (rootEl && (rootEl.matches?.('textarea, input[type="text"], [contenteditable="true"]') || rootEl.closest?.('[contenteditable="true"]'))) {
      candidates.push(rootEl.closest?.('[contenteditable="true"]') || rootEl);
    }
    document
      .querySelectorAll(
        '#prompt-textarea, #chatInput, textarea, div[contenteditable="true"], input[type="text"]',
      )
      .forEach((el) => {
        if (!candidates.includes(el)) candidates.push(el);
      });

    for (const el of candidates) {
      if (!el || el.closest?.('#thinkmirror-root')) continue;
      if (el.type === 'password' || /api[-_]?key|endpoint|model|search/i.test((el.name || '') + ' ' + (el.id || ''))) {
        continue;
      }
      const rect = el.getBoundingClientRect?.();
      if (rect && (rect.width < 40 || rect.height < 14)) continue;
      const raw = 'value' in el ? el.value : el.innerText || el.textContent || '';
      const clean = (raw || '').trim();
      if (clean.length >= 2) return clean;
    }
    return '';
  }

  function recordSubmittedPrompt(rawText) {
    const clean = (rawText || '').trim();
    if (clean.length < 2) return;
    const now = Date.now();
    const prev = state.capturedPrompts[state.capturedPrompts.length - 1];
    // Only debounce rapid duplicate Enter + button-click events on the same submission (<600ms),
    // never block deliberate repeated prompts across separate turns!
    if (prev === clean && now - state.lastCapturedAt < 600) return;
    state.lastCapturedAt = now;
    state.capturedPrompts.push(clean);
    if (state.capturedPrompts.length > 40) state.capturedPrompts.shift();
    setTimeout(() => evaluateNow(true), 90);
  }

  // Passive capture listeners (NEVER preventDefault or stopPropagation!)
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target;
      if (!target || target.closest?.('#thinkmirror-root')) return;
      const editable =
        target.matches?.('textarea, input[type="text"], [contenteditable="true"]') ||
        target.closest?.('[contenteditable="true"]');
      if (!editable) return;
      const text = readActiveComposerText(target);
      if (text) recordSubmittedPrompt(text);
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    'click',
    (e) => {
      const btn = e.target?.closest?.('button, [role="button"]');
      if (!btn || btn.closest?.('#thinkmirror-root')) return;
      const hint = [
        btn.id || '',
        btn.getAttribute('data-testid') || '',
        btn.getAttribute('aria-label') || '',
        btn.getAttribute('title') || '',
        (btn.textContent || '').trim().slice(0, 24),
      ].join(' ');
      if (
        btn.type === 'submit' ||
        /send|submit|coach-send|mirror-eval|发送|提交|立即评估|提问/i.test(hint)
      ) {
        const text = readActiveComposerText(null);
        if (text) recordSubmittedPrompt(text);
      }
    },
    { capture: true, passive: true },
  );

  // Standalone v1.0 exact-midpoint fallback (aligned with engine.js v1.0: ICAP 12.5/37.5/62.5/87.5, CLT 16.7/50.0/83.3)
  function localFallbackAnalyze(turns) {
    const userTurns = turns.filter((t) => t.role === 'user' && t.text.trim().length > 0);
    if (userTurns.length === 0) {
      return {
        ...state.analysis,
        score: null,
        engagementScore: null,
        offloadingScore: null,
        quadrant: 'warm_empty',
        quadrantLabel: '🌱 等待对话开始（首轮保护态）',
        quadrantShort: '等待开始',
        taskTier: '--',
        taskTierLabel: '将在首条消息后动态识别任务语境',
        turnCount: 0,
        scenario: '等待对话开始',
        signals: [],
        shouldNudge: false,
        nudgeText: '',
      };
    }

    const b1Re =
      /(翻译成|译为|帮我翻译|总结会议纪要|整理会议纪要|转成\s*(json|csv|markdown|表格)|格式化|排版|检查错别字|translate\s+(this|into|to)|summarize\s+(these\s+)?meeting\s+notes)/i;
    const b2Re =
      /(整理.*相关工作|梳理.*文献|文献综述|汇总|归纳|对比.*论文|列举|生成备选|related\s+work|literature\s+review|synthesize|comparison\s+matrix)/i;
    const b3Re =
      /(直接帮我写|帮我写完|直接给我答案|直接给最终版|直接解出|帮我做完作业|帮我做作业|帮我把.*(作业|题|卷子).*(做|写|答)完?|完成这道|证明题.*答案|替我决定|直接写审稿意见|不用问我|不用解释|\bwrite\s+it\s+(all|for\s+me)\b|\bsolve\s+this(\s+homework)?\b|\bgive\s+me\s+(all\s+)?(the\s+)?(full\s+|final\s+)?answers?\b|\b(help\s+me\s+(to\s+)?)?(do|finish|complete|solve|answer|write)\s+(all\s+(of\s+)?)?(my|this|the|these|our)\s+(\w+\s+)?(homework|homeworks|assignment|assignments|worksheet|quiz|exam|test|essay)\b|\b(don['’]?t|do\s+not|stop)\s+(ask|asking|quiz|question)\s+me\b|\bno\s+(questions|hints|explanations?)\b|\bdon['’]?t\s+explain\b|\bdo\s+it\s+for\s+me\b)/i;
    const shortPasRe =
      /^(帮我写|帮我做|直接给|给我一个|帮我生成|继续|接着写|下一步|好的|ok|yes|continue|next|go on)[\s。！!?.…]*$/i;
    const posRe =
      /(我认为|我觉得|我的判断|假设|如果|假如|为什么|边界|反例|不对|但是|不过|其实|修正|约束|条件|优先|对比|标准|相关性|筛选|i think|my hypothesis|what if|why|however|because|constraint|criteria|compare|edge case|counterexample|trade-?off|limitation|proof sound|first guess|give me a hint|without the full)/i;
    const interactiveRe =
      /(不对|不太对|但是|不过|边界|反例|权衡|\bhowever\b|\bedge case|\bcounterexample|\btrade-?off|\blimitation|\bproof sound)/i;

    let emaA = null;
    let emaB = null;
    let lastSignals = [];

    userTurns.forEach((t) => {
      const clean = t.text.trim();
      const isRoutine = b1Re.test(clean) && !b3Re.test(clean);
      const hasPos = posRe.test(clean);
      const hasInter = interactiveRe.test(clean);
      const hasB3 = b3Re.test(clean) || shortPasRe.test(clean);
      const hasB2 = b2Re.test(clean);

      let e_t = 37.5;
      let o_t = 50.0;
      const sigs = [];

      if (isRoutine) {
        e_t = 37.5;
        o_t = 50.0;
        sigs.push('=C1 Extraneous Support (37.5% × 50.0%)');
      } else if (hasB3 && !hasPos) {
        e_t = 12.5;
        o_t = 83.3;
        sigs.push('-Passive Receiving (12.5%) × Intrinsic Offload (83.3%)');
      } else if (hasInter || (hasPos && clean.length >= 90 && hasB2)) {
        e_t = 87.5;
        o_t = hasB2 ? 83.3 : 16.7;
        sigs.push('+Interactive Critique / Synthesis (87.5%)');
      } else if (hasPos) {
        e_t = 62.5;
        o_t = hasB2 ? 50.0 : 16.7;
        sigs.push('+Constructive Reasoning (62.5%)');
      } else if (hasB2) {
        e_t = 37.5;
        o_t = 50.0;
        sigs.push('⇄Extraneous Lookup / Synthesis (50.0%)');
      }

      emaA = emaA === null ? e_t : 0.4 * emaA + 0.6 * e_t;
      emaB = emaB === null ? o_t : 0.4 * emaB + 0.6 * o_t;
      lastSignals = sigs;
    });

    const engagementScore = Math.round(emaA * 10) / 10;
    const offloadingScore = Math.round(emaB * 10) / 10;
    const latestText = userTurns[userTurns.length - 1]?.text || '';
    const allText = userTurns.map((t) => t.text).join('\n');

    let scenario = '知识协作与通用探索';
    let taskTier = 'C2';
    let taskTierLabel = 'C2 引导协作核验任务';
    if (b1Re.test(latestText) && !b3Re.test(latestText)) {
      scenario = '外在事务转换';
      taskTier = 'C1';
      taskTierLabel = 'C1 外在负荷豁免（零打扰）';
    } else if (/(审稿|论文|相关工作|文献|作业|微积分|证明题|定理|公式|homework|proof)/i.test(allText)) {
      scenario = '学术探究与能力建构';
      taskTier = 'C3';
      taskTierLabel = 'C3 核心内在负荷任务';
    }

    let quadrant = 'passive_browse';
    let quadrantLabel = '🍃 轻量查阅交互（低参与 × 低卸载）';
    let quadrantShort = '轻量交互';
    if (taskTier === 'C1') {
      quadrant = 'routine_safe';
      quadrantLabel = '🍃 外在负荷合理卸载（C1 免打扰豁免）';
      quadrantShort = 'C1 免打扰';
    } else if (engagementScore > 50.0 && offloadingScore >= 50.0) {
      quadrant = 'effective_collab';
      quadrantLabel = '🤝 有引导的人机协作（高认知参与 × 合理卸载）';
      quadrantShort = '有效协作';
    } else if (engagementScore > 50.0) {
      quadrant = 'independent_explore';
      quadrantLabel = '🧭 自主建构与探索（高认知参与 × 低认知卸载）';
      quadrantShort = '自主建构';
    } else if (offloadingScore >= 66.7) {
      quadrant = 'over_reliance';
      quadrantLabel = '⚠️ 跳过独立思考风险（低认知参与 × 高内在卸载）';
      quadrantShort = '过度依赖风险';
    }

    const minTurnsNeeded = taskTier === 'C3' ? 1 : 2;
    const shouldNudge =
      !state.muted &&
      taskTier !== 'C1' &&
      quadrant === 'over_reliance' &&
      userTurns.length >= minTurnsNeeded &&
      engagementScore <= 50.0 &&
      offloadingScore >= 66.7 &&
      userTurns.length - state.lastNudgeTurn >= 3;

    return {
      source: 'heuristic',
      score: engagementScore,
      engagementScore,
      offloadingScore,
      quadrant,
      quadrantLabel,
      quadrantShort,
      taskTier,
      taskTierLabel,
      turnCount: userTurns.length,
      scenario,
      signals: lastSignals,
      trend: 'steady',
      shouldNudge,
      nudgeText: shouldNudge
        ? '检测到连续将核心推理直接托管（A_t ≤ 50.0% 且 B_t ≥ 66.7%）：要不要先用一句话写下你自己的初步思路或筛选标准，再让 AI 帮你核验？'
        : '',
      disclaimer:
        '双维百分比基于外显对话信号代理估计（ICAP τ_A=50.0% × 认知负荷 τ_B=66.7%），不等同于大脑内部思考深度。',
    };
  }

  function isHostDark() {
    const htmlTheme =
      document.documentElement.getAttribute('data-theme') ||
      document.documentElement.getAttribute('data-mode');
    if (htmlTheme === 'light') return false;
    if (htmlTheme === 'dark') return true;
    const cls = document.documentElement.className || '';
    if (/\bdark\b/i.test(cls)) return true;
    if (/\blight\b/i.test(cls)) return false;
    const bg = getComputedStyle(document.body || document.documentElement).backgroundColor;
    const m = bg.match(/\d+/g);
    if (m && m.length >= 3 && !(m.length >= 4 && +m[3] === 0)) {
      const lum = (0.299 * +m[0] + 0.587 * +m[1] + 0.114 * +m[2]) / 255;
      return lum < 0.5;
    }
    return false;
  }

  function buildCuteBrainOnlySvg(brainState, sizePx = 36) {
    const hPx = Math.round(sizePx * 0.88);
    const brainPink = brainState === 'sleepy' ? '#FBCFE8' : '#FDA4AF';
    const brainStroke = brainState === 'sleepy' ? '#DB2777' : '#E11D48';
    const aura =
      brainState === 'glowing'
        ? '<circle cx="80" cy="74" r="34" fill="#FDE047" opacity="0.38"/><circle cx="80" cy="74" r="26" fill="#FEF08A" opacity="0.45"/>'
        : brainState === 'sleepy'
          ? '<ellipse cx="80" cy="95" rx="29" ry="9.5" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.4"/>'
          : '<circle cx="80" cy="74" r="29" fill="#A7F3D0" opacity="0.32"/>';
    const arms =
      brainState === 'glowing'
        ? `<path d="M53 76 C43 72, 42 61, 49 58" fill="none" stroke="${brainStroke}" stroke-width="3.1" stroke-linecap="round"/><circle cx="49" cy="57" r="3.2" fill="${brainPink}" stroke="${brainStroke}" stroke-width="1.7"/><path d="M107 76 C117 72, 118 61, 111 58" fill="none" stroke="${brainStroke}" stroke-width="3.1" stroke-linecap="round"/><circle cx="111" cy="57" r="3.2" fill="${brainPink}" stroke="${brainStroke}" stroke-width="1.7"/>`
        : '';
    const face =
      brainState === 'sleepy'
        ? '<path d="M68 74.5 Q71 78 74 74.5" fill="none" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/><path d="M86 74.5 Q89 78 92 74.5" fill="none" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/><circle cx="80" cy="82.5" r="2.2" fill="#94A3B8"/><text x="98" y="54" font-size="10" font-weight="900" fill="#64748B">z</text><text x="106" y="45" font-size="13" font-weight="900" fill="#475569">Z</text><text x="116" y="36" font-size="9.5" font-weight="900" fill="#94A3B8">z</text>'
        : '<circle cx="71" cy="74" r="3.4" fill="#13325B"/><circle cx="72" cy="72.8" r="1.1" fill="#FFFFFF"/><circle cx="89" cy="74" r="3.4" fill="#13325B"/><circle cx="90" cy="72.8" r="1.1" fill="#FFFFFF"/><ellipse cx="64.5" cy="78.5" rx="3.2" ry="1.9" fill="#F43F5E" opacity="0.42"/><ellipse cx="95.5" cy="78.5" rx="3.2" ry="1.9" fill="#F43F5E" opacity="0.42"/><path d="M74 80 Q80 86 86 80" fill="#FFFFFF" stroke="#13325B" stroke-width="2" stroke-linecap="round"/>';
    const sparks =
      brainState === 'glowing'
        ? '<path d="M80 34 L76 42 L81 42 L78 48" fill="none" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><polygon points="46,44 48,49 53,51 48,53 46,58 44,53 39,51 44,49" fill="#FBBF24"/><polygon points="114,43 115.6,47 120,48.6 115.6,50.2 114,54.5 112.4,50.2 108,48.6 112.4,47" fill="#FBBF24"/>'
        : '';
    return `<svg width="${sizePx}" height="${hPx}" viewBox="34 25 94 86" aria-hidden="true">
      ${aura}
      ${arms}
      <path d="M80 51 C73 45,59 47,56 57 C48 60,47 73,53 79 C50 88,59 95,70 93 C74 95,78 94,80 91 C82 94,86 95,90 93 C101 95,110 88,107 79 C113 73,112 60,104 57 C101 47,87 45,80 51 Z" fill="${brainPink}" stroke="${brainStroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="80" y1="52" x2="80" y2="63" stroke="${brainStroke}" stroke-width="1.7" stroke-linecap="round" opacity="0.55"/>
      <path d="M62 60 Q68 57 71 62" fill="none" stroke="${brainStroke}" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>
      <path d="M98 60 Q92 57 89 62" fill="none" stroke="${brainStroke}" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>
      ${face}
      ${sparks}
    </svg>`;
  }

  function buildMiniMirrorCapsuleSvg(isSleepy) {
    const frameTone = isSleepy ? '#DF7B2D' : '#D9942E';
    const gemTone = isSleepy ? '#DF7B2D' : '#237D69';
    return `<svg width="31" height="17" viewBox="0 0 48 26" aria-hidden="true" style="display:inline-block;vertical-align:-3px;flex-shrink:0;">
      <path d="M16 5.6 C20 1.4, 28 1.4, 32 5.6 Z" fill="${frameTone}" stroke="#13325B" stroke-width="1.35" stroke-linejoin="round"/>
      <circle cx="19" cy="4.3" r="1.35" fill="#FFFBEB" stroke="#13325B" stroke-width="0.95"/>
      <circle cx="29" cy="4.3" r="1.35" fill="#FFFBEB" stroke="#13325B" stroke-width="0.95"/>
      <circle cx="24" cy="3.1" r="2.1" fill="${gemTone}" stroke="#13325B" stroke-width="1.15"/>
      <circle cx="2.8" cy="13.5" r="1.9" fill="${frameTone}" stroke="#13325B" stroke-width="1.25"/>
      <circle cx="45.2" cy="13.5" r="1.9" fill="${frameTone}" stroke="#13325B" stroke-width="1.25"/>
      <rect x="4" y="5.2" width="40" height="16.4" rx="8.2" fill="${frameTone}" stroke="#13325B" stroke-width="1.5"/>
      <rect x="6.5" y="7.4" width="35" height="12" rx="6" fill="${isSleepy ? '#E6ECF5' : '#DDF0FE'}" stroke="#FFFBEB" stroke-width="1.05"/>
      <polygon points="12,19.2 21,7.6 25.5,7.6 16.5,19.2" fill="#FFFFFF" opacity="0.82"/>
      <polygon points="19,19.2 28,7.6 30.6,7.6 21.6,19.2" fill="#FFFFFF" opacity="0.55"/>
      <circle cx="35.5" cy="11.2" r="1.2" fill="#FFFFFF"/>
      <path d="M15.5 21.6 L32.5 21.6 L34.8 24.6 L13.2 24.6 Z" fill="${frameTone}" stroke="#13325B" stroke-width="1.3" stroke-linejoin="round"/>
    </svg>`;
  }

  function buildMirrorBrainIconSvg(brainState, sizePx = 34) {
    const hPx = Math.round(sizePx * 1.1);
    const frameTone = brainState === 'sleepy' ? '#DF7B2D' : '#D9942E';
    const crestTone = brainState === 'sleepy' ? '#DF7B2D' : '#237D69';
    const brainPink = brainState === 'sleepy' ? '#FBCFE8' : '#FDA4AF';
    const brainStroke = brainState === 'sleepy' ? '#DB2777' : '#E11D48';
    const aura =
      brainState === 'glowing'
        ? '<circle cx="80" cy="74" r="33" fill="#FDE047" opacity="0.42"/>'
        : brainState === 'sleepy'
          ? '<ellipse cx="80" cy="95" rx="28" ry="9" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.4"/>'
          : '<circle cx="80" cy="74" r="29" fill="#A7F3D0" opacity="0.32"/>';
    const face =
      brainState === 'sleepy'
        ? '<path d="M68 74.5 Q71 78 74 74.5" fill="none" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/><path d="M86 74.5 Q89 78 92 74.5" fill="none" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/><text x="99" y="50" font-size="13" font-weight="900" fill="#475569">z</text>'
        : '<circle cx="71" cy="74" r="3.4" fill="#13325B"/><circle cx="89" cy="74" r="3.4" fill="#13325B"/><path d="M74 80 Q80 86 86 80" fill="none" stroke="#13325B" stroke-width="2.2" stroke-linecap="round"/>';
    return `<svg width="${sizePx}" height="${hPx}" viewBox="0 0 160 176" aria-hidden="true">
      <rect x="73" y="130" width="14" height="34" rx="7" fill="${frameTone}" stroke="#13325B" stroke-width="2"/>
      <circle cx="80" cy="14" r="7" fill="${crestTone}" stroke="#13325B" stroke-width="2"/>
      <ellipse cx="80" cy="74" rx="55" ry="61" fill="${frameTone}" stroke="#13325B" stroke-width="2.4"/>
      <ellipse cx="80" cy="74" rx="47" ry="53" fill="#F2F8FD" stroke="#FFFFFF" stroke-width="2"/>
      <polygon points="42,52 72,24 84,24 42,64" fill="#FFFFFF" opacity="0.72"/>
      ${aura}
      <path d="M80 51 C73 45,59 47,56 57 C48 60,47 73,53 79 C50 88,59 95,70 93 C74 95,78 94,80 91 C82 94,86 95,90 93 C101 95,110 88,107 79 C113 73,112 60,104 57 C101 47,87 45,80 51 Z" fill="${brainPink}" stroke="${brainStroke}" stroke-width="2.4"/>
      ${face}
    </svg>`;
  }

  const host = document.createElement('div');
  host.id = 'thinkmirror-root';
  host.style.cssText =
    'position:fixed;bottom:84px;right:20px;z-index:2147483647;font-family:"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      :host {
        all: initial;
        font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        --tm-bg: rgba(24, 34, 52, 0.96);
        --tm-surface-soft: rgba(37, 52, 79, 0.72);
        --tm-text: #f8fafc;
        --tm-muted: #9fb2cc;
        --tm-border: rgba(240, 178, 84, 0.42);
        --tm-chip-bg: rgba(255, 255, 255, 0.08);
        --tm-primary: #f0b254;
        --tm-calm: #38b296;
        --tm-accent: #5ba8f5;
        --tm-nudge-border: rgba(245, 158, 66, 0.65);
        --tm-nudge-title: #fbbf24;
      }
      :host(.tm-light) {
        --tm-bg: rgba(255, 252, 246, 0.97);
        --tm-surface-soft: #fdf3e4;
        --tm-text: #13325b;
        --tm-muted: #516886;
        --tm-border: #dfc298;
        --tm-chip-bg: rgba(217, 148, 46, 0.09);
        --tm-primary: #d9942e;
        --tm-calm: #237d69;
        --tm-accent: #1877ce;
        --tm-nudge-border: rgba(223, 123, 45, 0.62);
        --tm-nudge-title: #c25e14;
      }
      .wrap { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
      .nudge {
        max-width: 336px;
        background: var(--tm-bg);
        backdrop-filter: blur(12px);
        color: var(--tm-text);
        border: 2px solid var(--tm-nudge-border);
        border-radius: 15px;
        padding: 11px 13px;
        box-shadow: 0 10px 28px rgba(19, 50, 91, 0.16);
        font-size: 12.5px;
        line-height: 1.48;
        display: none;
        animation: fadeIn 0.2s ease-out;
      }
      .nudge.visible { display: block; }
      .nudge-title { font-weight: 800; color: var(--tm-nudge-title); margin-bottom: 4px; font-size: 12px; }
      .nudge-actions { display: flex; gap: 6px; margin-top: 8px; justify-content: flex-end; flex-wrap: wrap; }
      .nudge-btn {
        background: var(--tm-chip-bg);
        color: var(--tm-text);
        border: 1px solid var(--tm-border);
        border-radius: 999px;
        padding: 4px 10px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      .nudge-btn:hover { opacity: 0.88; }
      .nudge-btn.primary {
        background: rgba(35, 125, 105, 0.14);
        border-color: var(--tm-calm);
        color: var(--tm-calm);
        font-weight: 800;
      }
      .panel {
        width: 344px;
        background: var(--tm-bg);
        backdrop-filter: blur(16px);
        color: var(--tm-text);
        border: 2px solid var(--tm-border);
        border-radius: 18px;
        padding: 13px 14px;
        box-shadow: 0 14px 36px rgba(19, 50, 91, 0.18);
        display: none;
        font-size: 12px;
      }
      .panel.open { display: block; animation: fadeIn 0.16s ease-out; }
      .panel-header { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 8px; }
      .scenario-badge {
        background: rgba(35, 125, 105, 0.14);
        color: var(--tm-calm);
        border: 1px solid rgba(35, 125, 105, 0.35);
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 10.5px;
        white-space: nowrap;
        font-weight: 700;
      }
      .mirror-hero {
        display: grid;
        grid-template-columns: 78px 1fr;
        gap: 10px;
        align-items: center;
        background: var(--tm-surface-soft);
        border: 1.5px solid var(--tm-border);
        border-radius: 14px;
        padding: 8px 10px;
        margin: 6px 0;
      }
      .mirror-svg-slot { display: flex; align-items: center; justify-content: center; }
      .dual-grid { display: flex; flex-direction: column; gap: 7px; }
      .metric-box { display: flex; flex-direction: column; gap: 3px; }
      .metric-hd { display: flex; justify-content: space-between; align-items: baseline; }
      .metric-lbl { font-size: 11px; font-weight: 800; color: var(--tm-text); }
      .score-big { font-size: 15.5px; font-weight: 900; font-variant-numeric: tabular-nums; }
      .bar-track { height: 7px; border-radius: 999px; background: rgba(148,163,184,0.22); overflow: hidden; }
      .bar-fill { height: 100%; border-radius: 999px; transition: width 0.25s ease; }
      .quadrant-box {
        margin: 7px 0 5px;
        padding: 6px 9px;
        border-radius: 10px;
        background: rgba(35, 125, 105, 0.11);
        border: 1px solid rgba(35, 125, 105, 0.3);
        font-size: 11.2px;
        font-weight: 700;
        line-height: 1.42;
      }
      .quadrant-box.warn {
        background: rgba(223, 123, 45, 0.14);
        border-color: rgba(223, 123, 45, 0.48);
      }
      .score-sub { color: var(--tm-muted); font-size: 10.6px; margin-top: 2px; }
      .formula-box { display: none; }
      .evidence-box {
        padding: 7px 10px;
        border-radius: 10px;
        background: var(--tm-surface-soft);
        border: 1px solid var(--tm-border);
        margin: 6px 0;
      }
      .evidence-hd {
        font-size: 9.6px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--tm-muted);
        margin-bottom: 4px;
      }
      .signals { display: flex; flex-direction: column; gap: 4px; margin: 0; }
      .chip {
        font-size: 11px;
        line-height: 1.35;
        padding: 0;
        border: none;
        background: transparent;
        color: var(--tm-text);
      }
      .chip.pos { color: var(--tm-calm); font-weight: 650; }
      .chip.neg { color: #d4651b; font-weight: 650; }
      .guidance-inline {
        display: none;
        padding: 8px 10px;
        border-radius: 10px;
        background: rgba(223, 123, 45, 0.13);
        border: 1.2px solid rgba(223, 123, 45, 0.48);
        margin: 6px 0;
      }
      .guidance-inline.visible { display: block; }
      .guidance-inline-hd { font-size: 11px; font-weight: 800; margin-bottom: 6px; color: var(--tm-text); }
      .disclaimer { color: var(--tm-muted); font-size: 10.3px; line-height: 1.36; margin: 6px 0 8px; }
      .controls { display: flex; gap: 8px; }
      .ctrl-btn {
        flex: 1;
        background: var(--tm-chip-bg);
        color: var(--tm-text);
        border: 1px solid var(--tm-border);
        border-radius: 9px;
        padding: 5px 8px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      .ctrl-btn:hover { opacity: 0.85; }
      .ctrl-btn.active { background: rgba(251, 191, 36, 0.22); border-color: rgba(217, 148, 46, 0.65); }
      /* Mirror-shaped corner capsule (#227): capsule itself is a Storybook Vanity Mirror */
      .pill {
        position: relative;
        display: inline-flex;
        align-items: center;
        margin-right: 8px;
        margin-top: 12px;
        margin-bottom: 6px;
        padding: 4.5px;
        border-radius: 34px 34px 28px 28px / 36px 36px 28px 28px;
        background: linear-gradient(180deg, #fce08b 0%, #e5a238 48%, #b7741b 100%);
        border: 2.2px solid #13325b;
        color: #13325b;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 10px 24px rgba(19, 50, 91, 0.2), inset 0 2px 0 rgba(255, 252, 240, 0.9);
        user-select: none;
        transition: box-shadow 0.2s, transform 0.2s;
      }
      .pill.is-sleepy {
        background: linear-gradient(180deg, #f9c589 0%, #df7b2d 52%, #ad5214 100%);
      }
      .pill:hover { transform: translateY(-1.5px); }
      .pill.pulse { animation: tmPulse 0.9s ease-in-out 2; }
      .pill-crest {
        position: absolute;
        top: -12px;
        left: 50%;
        transform: translateX(-50%);
        pointer-events: none;
        z-index: 2;
        display: flex;
      }
      .pill-ear {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        pointer-events: none;
        z-index: 2;
        display: flex;
      }
      .pill-ear.is-left { left: -7px; }
      .pill-ear.is-right { right: -7px; }
      .pill-stand {
        position: absolute;
        bottom: -8px;
        left: 50%;
        transform: translateX(-50%);
        pointer-events: none;
        z-index: 0;
        display: flex;
      }
      .pill-glass {
        position: relative;
        z-index: 1;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 4.5px 12px 4.5px 10px;
        border-radius: 29px 29px 23px 23px / 31px 31px 23px 23px;
        border: 2px solid #ffffff;
        background: linear-gradient(135deg, #cfeafa 0%, #edf7fe 38%, #ffffff 58%, #d4e7fc 100%);
        overflow: hidden;
      }
      .pill.is-sleepy .pill-glass {
        background: linear-gradient(135deg, #dae3ee 0%, #f4f7fb 42%, #ffffff 62%, #dce5f0 100%);
      }
      .pill-glass::before {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(120deg, transparent 14%, rgba(255,255,255,0.84) 20%, rgba(255,255,255,0.84) 27%, transparent 28%, transparent 32%, rgba(255,255,255,0.55) 33%, rgba(255,255,255,0.55) 36%, transparent 37%);
        pointer-events: none;
      }
      .pill-stat { position: relative; z-index: 1; display: flex; flex-direction: column; line-height: 1.1; }
      .pill-lbl { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.03em; color: #47607e; }
      .pill-val { font-size: 12.8px; font-weight: 900; font-variant-numeric: tabular-nums; color: #13325b; }
      .pill-sep { position: relative; z-index: 1; width: 1.5px; height: 20px; background: rgba(19, 50, 91, 0.16); }
      .lang-chip {
        border: 1px solid var(--tm-border);
        background: transparent;
        color: var(--tm-muted);
        border-radius: 999px;
        padding: 2px 7px;
        font-size: 10px;
        font-weight: 700;
        cursor: pointer;
      }
      .lang-chip:hover { border-color: var(--tm-calm); color: var(--tm-text); }
      .dot { display: none; }
      @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
      @keyframes tmPulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.04); }
      }
    </style>
    <div class="wrap">
      <div class="nudge" id="nudgeBox" role="status">
        <div class="nudge-title"><span id="nudgeBrandIcon"></span> <span id="nudgeTitleText">ThinkingMirror · Brain Getting Sleepy (zZz)!</span></div>
        <div id="nudgeText"></div>
        <div class="nudge-actions">
          <button class="nudge-btn primary" id="scaffoldBtn">⚡ My first guess is…</button>
          <button class="nudge-btn" id="dismissNudgeBtn">Pause 3 turns</button>
          <button class="nudge-btn" id="muteFromNudgeBtn">Mute</button>
        </div>
      </div>

      <div class="panel" id="detailPanel">
        <div class="panel-header">
          <span style="font-weight:800;display:inline-flex;align-items:center;gap:6px;"><span id="panelBrandIcon"></span><span id="panelBrandName">ThinkingMirror</span></span>
          <span style="display:inline-flex;align-items:center;gap:5px;">
            <span class="scenario-badge" id="scenarioBadge">Ready</span>
          </span>
        </div>
        <div class="mirror-hero">
          <div class="mirror-svg-slot" id="heroMirrorSlot"></div>
          <div class="dual-grid">
            <div class="metric-box">
              <div class="metric-hd">
                <span class="metric-lbl" id="lblBrainWork">Brain Work</span>
                <span class="score-big" id="scoreBig" style="color:var(--tm-calm)">--%</span>
              </div>
              <div class="bar-track"><div class="bar-fill" id="barBrain" style="width:0%;background:var(--tm-calm)"></div></div>
            </div>
            <div class="metric-box">
              <div class="metric-hd">
                <span class="metric-lbl" id="lblAiOffload">AI Offload</span>
                <span class="score-big" id="offloadBig" style="color:var(--tm-accent)">--%</span>
              </div>
              <div class="bar-track"><div class="bar-fill" id="barOffload" style="width:0%;background:var(--tm-accent)"></div></div>
            </div>
          </div>
        </div>
        <div class="quadrant-box" id="quadrantBox" style="display:none"></div>
        <div class="evidence-box">
          <div class="evidence-hd" id="lblWhyPct">Why these percentages</div>
          <div class="signals" id="signalsBox"></div>
        </div>
        <div class="guidance-inline" id="panelGuidanceBox">
          <div class="guidance-inline-hd" id="lblGuidanceHd">💡 High AI offload — try sharing 1 quick step first:</div>
          <div class="nudge-actions">
            <button class="nudge-btn primary" id="panelScaffoldBtn">⚡ My first guess is…</button>
            <button class="nudge-btn" id="panelClueBtn">🔍 Give me 1 hint, no spoilers</button>
          </div>
        </div>
        <div class="score-sub" id="turnSub">0 turns · Runs locally in your browser</div>
        <div class="formula-box" id="formulaBox"></div>
        <div class="disclaimer" id="disclaimerText" style="display:none"></div>
        <div class="controls" style="margin-top:6px;">
          <button class="ctrl-btn" id="muteBtn">🔕 Mute</button>
          <button class="ctrl-btn" id="resetBtn">↺ Reset</button>
        </div>
      </div>

      <div class="pill" id="pillBtn" title="Click to open your ThinkingMirror reflection details (drag to reposition)">
        <span class="dot" id="statusDot"></span>
        <span class="pill-crest" aria-hidden="true">
          <svg width="52" height="15" viewBox="0 0 56 16">
            <path d="M8 14 C16 4, 40 4, 48 14 Z" fill="#d9942e" stroke="#13325b" stroke-width="1.8" stroke-linejoin="round"/>
            <circle cx="15" cy="10.5" r="3" fill="#fffbeb" stroke="#13325b" stroke-width="1.4"/>
            <circle cx="41" cy="10.5" r="3" fill="#fffbeb" stroke="#13325b" stroke-width="1.4"/>
            <circle cx="28" cy="7" r="5" fill="#237d69" stroke="#13325b" stroke-width="1.7"/>
          </svg>
        </span>
        <span class="pill-ear is-left" aria-hidden="true">
          <svg width="9" height="20" viewBox="0 0 10 22"><circle cx="5" cy="11" r="4" fill="#d9942e" stroke="#13325b" stroke-width="1.7"/></svg>
        </span>
        <span class="pill-ear is-right" aria-hidden="true">
          <svg width="9" height="20" viewBox="0 0 10 22"><circle cx="5" cy="11" r="4" fill="#d9942e" stroke="#13325b" stroke-width="1.7"/></svg>
        </span>
        <div class="pill-glass">
          <span id="pillMirrorSlot" style="position:relative;z-index:1;display:flex;"></span>
          <span class="pill-stat">
            <span class="pill-lbl" id="pillLblBrain">Brain</span>
            <span class="pill-val" id="pillScore" style="color:#1b7a66">--%</span>
          </span>
          <span class="pill-sep"></span>
          <span class="pill-stat">
            <span class="pill-lbl" id="pillLblOffload">AI Load</span>
            <span class="pill-val" id="pillQuad" style="color:#1d6cb8">--%</span>
          </span>
        </div>
        <span class="pill-stand" aria-hidden="true">
          <svg width="58" height="10" viewBox="0 0 64 11">
            <path d="M12 1 L52 1 L58 8.5 C58 9.6, 56.5 10, 54 10 L10 10 C7.5 10, 6 9.6, 6 8.5 Z" fill="#d9942e" stroke="#13325b" stroke-width="1.8" stroke-linejoin="round"/>
          </svg>
        </span>
      </div>
    </div>
  `;

  (document.body || document.documentElement).appendChild(host);

  const pillBtn = shadow.getElementById('pillBtn');
  const detailPanel = shadow.getElementById('detailPanel');
  const statusDot = shadow.getElementById('statusDot');
  const pillScore = shadow.getElementById('pillScore');
  const pillQuad = shadow.getElementById('pillQuad');
  const scoreBig = shadow.getElementById('scoreBig');
  const offloadBig = shadow.getElementById('offloadBig');
  const quadrantBox = shadow.getElementById('quadrantBox');
  const turnSub = shadow.getElementById('turnSub');
  const formulaBox = shadow.getElementById('formulaBox');
  const scenarioBadge = shadow.getElementById('scenarioBadge');
  const signalsBox = shadow.getElementById('signalsBox');
  const disclaimerText = shadow.getElementById('disclaimerText');
  const nudgeBox = shadow.getElementById('nudgeBox');
  const nudgeText = shadow.getElementById('nudgeText');
  const muteBtn = shadow.getElementById('muteBtn');
  const resetBtn = shadow.getElementById('resetBtn');
  const scaffoldBtn = shadow.getElementById('scaffoldBtn');
  const dismissNudgeBtn = shadow.getElementById('dismissNudgeBtn');
  const muteFromNudgeBtn = shadow.getElementById('muteFromNudgeBtn');

  const pillMirrorSlot = shadow.getElementById('pillMirrorSlot');
  const heroMirrorSlot = shadow.getElementById('heroMirrorSlot');
  const barBrain = shadow.getElementById('barBrain');
  const barOffload = shadow.getElementById('barOffload');

  function highlightAndExpand() {
    state.expanded = true;
    render();
    pillBtn.classList.remove('pulse');
    void pillBtn.offsetWidth;
    pillBtn.classList.add('pulse');
  }
  window.__thinkMirrorHighlight = highlightAndExpand;

  function isChineseContext() {
    return false;
  }

  function localizeSignalForUi(sig, preferZh) {
    if (preferZh) return sig;
    if (!/[\u4e00-\u9fff]/.test(sig)) return sig;
    if (sig.includes('Passive (Receiving)') || sig.includes('被动接收')) {
      return '-Passive (12.5% midpoint): asked for full answer / refused questions without own attempt';
    }
    if (sig.includes('Active (Manipulating)')) {
      if (sig.includes('语言转换') || sig.includes('格式')) {
        return '=Active (37.5% midpoint): routine translation or formatting request';
      }
      return '=Active (37.5% midpoint): surface lookup or prompt without explicit hypothesis/criteria';
    }
    if (sig.includes('Constructive (Generating)') || sig.includes('生成性自我建构')) {
      return '+Constructive (62.5% midpoint): shared own reasoning, constraints, or why/how inquiry';
    }
    if (sig.includes('Interactive (Dialoguing)') || sig.includes('交互共创')) {
      return '+Interactive (87.5% midpoint): tested edge cases, counterexamples, or trade-offs';
    }
    if (sig.includes('Intrinsic Cognitive Load') || sig.includes('内在核心卸载') || sig.includes('笼统委派')) {
      return '-Intrinsic Offload (83.3% midpoint): handed core problem-solving steps directly to AI';
    }
    if (sig.includes('高任务整合委托')) {
      return '⇄High Synthesis Delegation (83.3% midpoint): productive when paired with your own criteria';
    }
    if (sig.includes('Extraneous Cognitive Load') || sig.includes('外在')) {
      return '⇄Extraneous Support (50.0% midpoint): offloads formatting/language friction safely';
    }
    if (sig.includes('Minimal Offloading')) {
      return '+Minimal Offloading (16.7% midpoint): you kept the main thinking and asked for checks/hints';
    }
    return '+Active prompt cues observed locally';
  }

  function localizeNudgeForUi(nudge, a, preferZh) {
    const engRound = Math.round(Number(a.engagementScore ?? a.score ?? 13));
    const offRound = Math.round(Number(a.offloadingScore ?? 83));
    if (preferZh) {
      if (nudge && /[\u4e00-\u9fff]/.test(nudge)) return nudge;
      return `当前大脑出力 ${engRound}%、AI 代劳 ${offRound}% —— 直接把整道核心任务交给 AI 会跳过建立信心的练习。要不要先写一句自己的初步猜想，或先让 AI 给一个小提示？`;
    }
    return `Brain Work is ${engRound}% and AI Offload is ${offRound}% — handing the whole problem to AI skips the practice that builds real confidence. Want to share 1 quick first guess or ask for 1 hint first?`;
  }

  function render() {
    host.classList.toggle('tm-light', !isHostDark());
    const a = state.analysis;
    const preferZh = isChineseContext();
    const engVal = a.engagementScore ?? a.score;
    const offVal = a.offloadingScore ?? null;
    const hasEng = engVal !== null && engVal !== undefined;
    const hasOff = offVal !== null && offVal !== undefined;
    const engNum = hasEng ? Number(engVal) : null;
    const offNum = hasOff ? Number(offVal) : null;
    const scoreStr = !hasEng ? '--%' : `${Math.round(engNum)}%`;
    const offStr = !hasOff ? '--%' : `${Math.round(offNum)}%`;

    const brainState =
      a.quadrant === 'over_reliance' || (hasEng && engNum <= 25.0)
        ? 'sleepy'
        : hasEng && engNum > 50.0
          ? 'glowing'
          : 'helper';

    // 3-zone colour code for Brain %: Green (>50%) | Warm Amber (26-50%) | Coral-Red (<=25%)
    const pillBrainColor = !hasEng
      ? '#1b7a66'
      : engNum <= 25.0
        ? '#dc2626'
        : engNum <= 50.0
          ? '#b45309'
          : '#15803d';
    const panelBrainColor = !hasEng
      ? 'var(--tm-calm)'
      : engNum <= 25.0
        ? '#e11d48'
        : engNum <= 50.0
          ? '#d97706'
          : 'var(--tm-calm)';

    // Colour code for AI Load %: Sky-Blue (<66.7%) | Teal (Guided Collab) | Coral-Red/Orange (Shortcut Risk)
    const isHighOff = hasOff && offNum >= 66.7;
    const isRiskOff = isHighOff && (!hasEng || engNum <= 50.0) && a.taskTier !== 'C1';
    const pillOffColor = !hasOff
      ? '#1d6cb8'
      : isRiskOff
        ? '#dc2626'
        : isHighOff
          ? '#0f766e'
          : '#1d6cb8';
    const panelOffColor = !hasOff
      ? 'var(--tm-accent)'
      : isRiskOff
        ? '#ea580c'
        : isHighOff
          ? 'var(--tm-calm)'
          : 'var(--tm-accent)';

    pillBtn.classList.toggle('is-sleepy', brainState === 'sleepy');
    const panelBrandIcon = shadow.getElementById('panelBrandIcon');
    const nudgeBrandIcon = shadow.getElementById('nudgeBrandIcon');
    const miniCapSvg = buildMiniMirrorCapsuleSvg(brainState === 'sleepy');
    if (panelBrandIcon) panelBrandIcon.innerHTML = miniCapSvg;
    if (nudgeBrandIcon) nudgeBrandIcon.innerHTML = miniCapSvg;
    if (pillMirrorSlot) pillMirrorSlot.innerHTML = buildCuteBrainOnlySvg(brainState, 36);
    if (heroMirrorSlot) heroMirrorSlot.innerHTML = buildCuteBrainOnlySvg(brainState, 68);

    // Localized chrome labels (English default on load; switchable to Chinese)
    const pillLblBrain = shadow.getElementById('pillLblBrain');
    const pillLblOffload = shadow.getElementById('pillLblOffload');
    const panelBrandName = shadow.getElementById('panelBrandName');
    const panelLangBtn = shadow.getElementById('panelLangBtn');
    const lblBrainWork = shadow.getElementById('lblBrainWork');
    const lblAiOffload = shadow.getElementById('lblAiOffload');
    const lblWhyPct = shadow.getElementById('lblWhyPct');
    const lblGuidanceHd = shadow.getElementById('lblGuidanceHd');
    const panelScaffoldBtn = shadow.getElementById('panelScaffoldBtn');
    const panelClueBtn = shadow.getElementById('panelClueBtn');
    const nudgeTitleText = shadow.getElementById('nudgeTitleText');

    if (pillLblBrain) pillLblBrain.textContent = 'Brain';
    if (pillLblOffload) pillLblOffload.textContent = 'AI Load';
    if (panelBrandName) panelBrandName.textContent = 'ThinkingMirror';
    if (lblBrainWork) lblBrainWork.textContent = 'Brain Work';
    if (lblAiOffload) lblAiOffload.textContent = preferZh ? 'AI 代劳' : 'AI Offload';
    if (lblWhyPct) lblWhyPct.textContent = preferZh ? '这两个百分比是怎么算出的' : 'Why these percentages';
    if (lblGuidanceHd) lblGuidanceHd.textContent = preferZh ? '💡 AI 代劳偏高 —— 不妨先说出一步你的想法：' : '💡 High AI offload — try sharing 1 quick step first:';
    if (panelScaffoldBtn) panelScaffoldBtn.textContent = preferZh ? '⚡ 我的初步判断是…' : '⚡ My first guess is…';
    if (panelClueBtn) panelClueBtn.textContent = preferZh ? '🔍 只给我 1 个小提示' : '🔍 Give me 1 hint, no spoilers';
    if (nudgeTitleText) nudgeTitleText.textContent = preferZh ? '思镜 · 小大脑有点犯困啦 (zZz)！' : 'ThinkingMirror · Brain Getting Sleepy (zZz)!';
    scaffoldBtn.textContent = preferZh ? '⚡ 我的初步判断是…' : '⚡ My first guess is…';
    dismissNudgeBtn.textContent = preferZh ? '暂停 3 轮' : 'Pause 3 turns';
    muteFromNudgeBtn.textContent = preferZh ? '静音' : 'Mute';
    resetBtn.textContent = preferZh ? '↺ 重置' : '↺ Reset';
    pillBtn.title = preferZh
      ? '点击展开思镜详情面板（按住可拖动位置）'
      : 'Click to open your ThinkingMirror reflection details (drag to reposition)';

    pillScore.textContent = scoreStr;
    pillScore.style.color = pillBrainColor;
    pillQuad.textContent = offStr;
    pillQuad.style.color = pillOffColor;
    scoreBig.textContent = scoreStr;
    scoreBig.style.color = panelBrainColor;
    offloadBig.textContent = offStr;
    offloadBig.style.color = panelOffColor;

    if (barBrain) {
      barBrain.style.width = hasEng ? `${Math.max(4, Math.min(100, engNum))}%` : '0%';
      barBrain.style.background = panelBrainColor;
    }
    if (barOffload) {
      barOffload.style.width = hasOff ? `${Math.max(4, Math.min(100, offNum))}%` : '0%';
      barOffload.style.background = panelOffColor;
    }

    quadrantBox.textContent = preferZh
      ? !hasEng
        ? '🌱 已就绪 —— 提出你的问题或初步猜想即可点亮小镜子！'
        : brainState === 'sleepy'
          ? '😴 小大脑正在打瞌睡 (zZz) —— 试着先写一句自己的判断吧！'
          : brainState === 'glowing'
            ? '✨ 小大脑在镜子里闪闪发光 —— 思考非常棒！'
            : '👓 辅助协作中 —— AI 正在配合你完成外围整理！'
      : !hasEng
        ? '🌱 Ready — ask a question or share your first guess to light up your mirror!'
        : brainState === 'sleepy'
          ? '😴 Brain is snoozing (zZz) in the mirror — try sharing 1 small guess first!'
          : brainState === 'glowing'
            ? '✨ Your brain is glowing bright in the mirror — awesome thinking!'
            : '👓 Helper mode — AI is assisting while you keep the main thinking!';
    quadrantBox.classList.toggle('warn', brainState === 'sleepy');
    turnSub.textContent = `${a.turnCount} turn${a.turnCount === 1 ? '' : 's'} · Private local mirror`;
    scenarioBadge.textContent =
      a.turnCount === 0
        ? 'Ready'
        : brainState === 'sleepy'
          ? 'Shortcut Risk'
          : brainState === 'glowing'
            ? 'Active Thinking'
            : 'Guided Support';
    disclaimerText.textContent = '🔒 Stays 100% in your browser — no chats uploaded.';

    statusDot.className = 'dot';
    if (hasEng) {
      if (a.quadrant === 'over_reliance' || engNum <= 25.0) statusDot.classList.add('low');
      else if (engNum > 50.0) statusDot.classList.add('high');
      else statusDot.classList.add('mid');
    }

    signalsBox.innerHTML = '';
    if (a.signals && a.signals.length > 0) {
      a.signals.forEach((rawSig) => {
        const sig = localizeSignalForUi(rawSig, preferZh);
        const span = document.createElement('div');
        const isPos = sig.startsWith('+');
        const isNeg = sig.startsWith('-');
        span.className = `chip ${isPos ? 'pos' : isNeg ? 'neg' : ''}`;
        span.textContent = isPos ? `✓ ${sig.slice(1).trim()}` : isNeg ? `▲ ${sig.slice(1).trim()}` : `• ${sig.replace(/^[=⇄]\s*/, '')}`;
        signalsBox.appendChild(span);
      });
    } else {
      const empty = document.createElement('div');
      empty.className = 'chip';
      empty.textContent = preferZh
        ? a.turnCount === 0 ? '• 发送一条消息即可查看两个百分比背后的提示词依据' : '• 正在本地观察提示词信号'
        : a.turnCount === 0 ? '• Send a message to see prompt evidence behind Brain % & AI Offload %' : '• Observing active prompt cues locally';
      signalsBox.appendChild(empty);
    }

    const panelGuidanceBox = shadow.getElementById('panelGuidanceBox');
    if (panelGuidanceBox) {
      panelGuidanceBox.classList.toggle('visible', brainState === 'sleepy' && a.turnCount > 0);
    }

    detailPanel.classList.toggle('open', state.expanded);
    muteBtn.classList.toggle('active', state.muted);
    muteBtn.textContent = preferZh
      ? state.muted ? '🔔 已静音提醒' : '🔕 静音提醒'
      : state.muted ? '🔔 Nudges Muted' : '🔕 Mute Nudges';

    const localizedNudge = localizeNudgeForUi(a.nudgeText, a, preferZh);
    const showNudge =
      !state.muted &&
      a.shouldNudge &&
      localizedNudge &&
      state.nudgeDismissedAtTurn !== a.turnCount;

    if (showNudge) {
      nudgeText.textContent = localizedNudge;
      nudgeBox.classList.add('visible');
    } else {
      nudgeBox.classList.remove('visible');
    }
  }

  let dragging = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let origRight = 20;
  let origBottom = 84;

  pillBtn.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    origRight = parseFloat(host.style.right) || 20;
    origBottom = parseFloat(host.style.bottom) || 84;
    try {
      pillBtn.setPointerCapture(e.pointerId);
    } catch {}
  });

  pillBtn.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
    if (!moved) return;
    const nextRight = Math.max(8, Math.min(window.innerWidth - 180, origRight - dx));
    const nextBottom = Math.max(8, Math.min(window.innerHeight - 60, origBottom - dy));
    host.style.right = `${nextRight}px`;
    host.style.bottom = `${nextBottom}px`;
  });

  pillBtn.addEventListener('pointerup', () => {
    dragging = false;
    if (!moved) {
      state.expanded = !state.expanded;
      render();
    }
  });

  function insertStarterIntoHostComposer(starter) {
    const target =
      document.querySelector('#chatInput') ||
      document.querySelector('#prompt-textarea') ||
      document.querySelector('textarea:not([id*="endpoint"]):not([id*="model"])') ||
      document.querySelector('div[contenteditable="true"]') ||
      document.querySelector('input[type="text"]:not([id*="endpoint"]):not([id*="model"])');
    if (target) {
      if ('value' in target) {
        target.value = starter;
        target.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        target.textContent = starter;
        target.dispatchEvent(new InputEvent('input', { bubbles: true }));
      }
      target.focus();
    }
    state.nudgeDismissedAtTurn = state.analysis.turnCount;
    state.lastNudgeTurn = state.analysis.turnCount;
    render();
  }

  scaffoldBtn.addEventListener('click', () =>
    insertStarterIntoHostComposer(isChineseContext() ? '我的初步判断是：' : 'My first guess is: '),
  );
  shadow.getElementById('panelScaffoldBtn')?.addEventListener('click', () =>
    insertStarterIntoHostComposer(isChineseContext() ? '我的初步判断是：' : 'My first guess is: '),
  );
  shadow.getElementById('panelClueBtn')?.addEventListener('click', () =>
    insertStarterIntoHostComposer(
      isChineseContext() ? '先不要直接给我完整答案，给我一个小提示：' : 'Give me 1 small hint without the full answer: ',
    ),
  );

  dismissNudgeBtn.addEventListener('click', () => {
    state.nudgeDismissedAtTurn = state.analysis.turnCount;
    state.lastNudgeTurn = state.analysis.turnCount;
    render();
  });

  const toggleMute = () => {
    state.muted = !state.muted;
    render();
  };
  muteBtn.addEventListener('click', toggleMute);
  muteFromNudgeBtn.addEventListener('click', () => {
    state.muted = true;
    render();
  });

    resetBtn.addEventListener('click', () => {
    const allDom = extractDomTurns();
    state.capturedPrompts = [];
    state.resetOffset = allDom.length;
    state.lastNudgeTurn = -999;
    state.activeNudgeTurn = -999;
    state.nudgeDismissedAtTurn = -999;
    state.lastTurnHash = '';
    state.analysis = {
      score: null,
      engagementScore: null,
      offloadingScore: null,
      quadrant: 'warm_empty',
      quadrantLabel: '🌱 等待对话开始（首轮保护态）',
      quadrantShort: '已就绪',
      taskTier: '--',
      taskTierLabel: '将在首条消息后动态识别任务语境',
      turnCount: 0,
      scenario: '等待对话开始',
      signals: [],
      trend: 'steady',
      shouldNudge: false,
      nudgeText: '',
      disclaimer:
        '双维百分比基于外显对话信号代理估计（ICAP τ_A=50.0% × 认知负荷 τ_B=66.7%），不等同于大脑内部思考深度。',
      source: 'heuristic',
    };
    render();
  });

  let evalSeq = 0;

  async function evaluateNow(force = false) {
    const mySeq = ++evalSeq;
    const allTurns = extractTurns();
    if (allTurns.length < state.resetOffset) {
      state.resetOffset = 0;
      state.lastNudgeTurn = -999;
      state.activeNudgeTurn = -999;
      state.nudgeDismissedAtTurn = -999;
    }
    const turns = allTurns.slice(state.resetOffset);
    const hash = turns.map((t) => `${t.role}:${t.text.length}:${t.text.slice(0, 24)}`).join('|');
    if (!force && hash === state.lastTurnHash) return;
    state.lastTurnHash = hash;

    const userTurnCount = turns.filter((t) => t.role === 'user').length;
    if (state.activeNudgeTurn > 0 && userTurnCount > state.activeNudgeTurn) {
      state.lastNudgeTurn = state.activeNudgeTurn;
      state.activeNudgeTurn = -999;
    }
    const effectiveLastNudgeTurn =
      state.activeNudgeTurn === userTurnCount ? state.lastNudgeTurn : state.lastNudgeTurn;

    let result;
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      try {
        const res = await chrome.runtime.sendMessage({
          type: 'ANALYZE_SESSION',
          turns,
          muted: state.muted,
          lastNudgeTurn: effectiveLastNudgeTurn,
        });
        if (res?.ok && res.result) result = res.result;
      } catch {
        result = null;
      }
    }

    if (mySeq !== evalSeq) return;

    if (!result) {
      result = localFallbackAnalyze(turns);
    }

    if (result.shouldNudge) {
      state.activeNudgeTurn = result.turnCount;
    }
    state.analysis = result;
    render();
  }

  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg?.type === 'PING_STATUS') {
        sendResponse({
          mounted: true,
          turnCount: state.analysis.turnCount || 0,
          engagementScore: state.analysis.engagementScore ?? state.analysis.score,
          offloadingScore: state.analysis.offloadingScore ?? null,
          quadrant: state.analysis.quadrant,
          quadrantLabel: state.analysis.quadrantLabel,
        });
        return false;
      }
      if (msg?.type === 'OPEN_PANEL_AND_HIGHLIGHT') {
        highlightAndExpand();
        sendResponse({ ok: true });
        return false;
      }
      return false;
    });
  }

  shadow.getElementById('panelLangBtn')?.addEventListener('click', () => {
    const next = state.uiLocale === 'zh' ? 'en' : 'zh';
    state.uiLocale = next;
    try {
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        chrome.storage.local.set({ uiLocale: next });
      }
    } catch {}
    render();
  });

  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    chrome.storage.local.get(['uiLocale'], (res) => {
      if (res?.uiLocale === 'zh' || res?.uiLocale === 'en') {
        state.uiLocale = res.uiLocale;
        render();
      }
    });
  }

  if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes) => {
      if (changes?.uiLocale?.newValue) {
        state.uiLocale = changes.uiLocale.newValue === 'zh' ? 'zh' : 'en';
        render();
      }
      evaluateNow(true);
    });
  }

  let debounceTimer = null;
  let sandboxTimer = null;
  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => evaluateNow(false), 450);
  });

  observer.observe(document.body || document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  const themeObserver = new MutationObserver(() => render());
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-mode', 'class'],
  });

  window.addEventListener('thinkmirror:sandbox-reset', () => {
    clearTimeout(debounceTimer);
    clearTimeout(sandboxTimer);
    state.capturedPrompts = [];
    state.lastCapturedAt = 0;
    state.resetOffset = 0;
    state.lastTurnHash = '';
    state.lastNudgeTurn = -999;
    state.activeNudgeTurn = -999;
    state.nudgeDismissedAtTurn = -999;
    evaluateNow(true);
  });

  window.addEventListener('thinkmirror:sandbox-updated', () => {
    clearTimeout(debounceTimer);
    clearTimeout(sandboxTimer);
    sandboxTimer = setTimeout(() => evaluateNow(true), 25);
  });

  render();
  setTimeout(() => evaluateNow(true), 250);
})();
