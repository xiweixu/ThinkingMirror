const chatList = document.getElementById('chatList');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');
const trailStatus = document.getElementById('trailStatus');
let activeTimers = [];
let sbLocale = 'en';

const SB_I18N = {
  en: {
    brand: '🪞 ThinkingMirror · Multi-Turn Interactive Sandbox',
    badge: '✓ Extension Active · Watch the bottom-right mirror capsule evolve',
    btnSlip25: '▶ Trail A: Slip Below 25% (63% Green → 33% Amber → 21% Red + Nudge → 16%)',
    btnRecovery: '▶ Trail B: Nudge → Recovery (13% Red → 43% Amber → 70% → 80% Green)',
    btnCollab: '① Guided Collaboration (88% Green · Quiet)',
    btnC1: '② C1 Exempt Translation (Zero Nudge)',
    btnOffload: '③ Homework Shortcut ("help me to do my homework, don\'t ask me" → 13% Red + Nudge)',
    btnClear: 'Clear Chat',
    hintHtml:
      '👋 <strong>How to test</strong>: Click <strong>Trail A</strong> or <strong>Trail B</strong> above (or type freely below) and watch the <strong>bottom-right <code>ThinkingMirror</code> capsule</strong> update both <code>Brain %</code> (Green &gt; 50%, Amber 26–50%, Red ≤ 25%) and <code>AI Load %</code> turn by turn. Click the capsule anytime to open Screen 2 ("Inside the Mirror").',
    inputPh: "Type any prompt (e.g., help me to do my homework, don't ask me) and press Enter…",
    sendBtn: 'Send',
    defaultAi:
      'Prompt received — check the bottom-right ThinkingMirror capsule for updated Brain % × AI Load % and task-load gating.',
  },
  zh: {
    brand: '🪞 思镜 ThinkingMirror · 多轮交互演进沙盒',
    badge: '✓ 扩展已生效 · 请观察右下角镜面胶囊实时演进',
    btnSlip25: '▶ 轨迹 A：跌破 25% 触发提醒（63% 绿 → 33% 橙 → 21% 红灯提醒 → 16%）',
    btnRecovery: '▶ 轨迹 B：提醒后自主恢复（13% 红灯提醒 → 43% 橙 → 70% → 80% 绿灯）',
    btnCollab: '① 有效协作文献梳理（88% 绿灯 · 零打扰）',
    btnC1: '② C1 邮件翻译豁免（零打扰）',
    btnOffload: '③ 作业捷径（"help me to do my homework, don\'t ask me" → 13% 红灯提醒）',
    btnClear: '清空对话',
    hintHtml:
      '👋 <strong>实测说明</strong>：点击上方<strong>轨迹 A</strong> 或 <strong>轨迹 B</strong>（或在底部自由输入），观察<strong>右下角 <code>ThinkingMirror</code> 镜面胶囊</strong>如何逐轮更新 <code>大脑 %</code>（绿 &gt; 50%、橙 26–50%、红 ≤ 25%）与 <code>代劳 %</code>。点击胶囊即可展开详情面板！',
    inputPh: "输入任意提示词（如：help me to do my homework, don't ask me）并按回车…",
    sendBtn: '发送',
    defaultAi: '已收到消息 —— 请查看右下角 ThinkingMirror 胶囊更新后的双维百分比与门控状态。',
  },
};

function applySandboxLocale(loc) {
  sbLocale = loc === 'zh' ? 'zh' : 'en';
  const t = SB_I18N[sbLocale];
  document.documentElement.lang = sbLocale === 'zh' ? 'zh-CN' : 'en';
  document.getElementById('sbLangEn')?.classList.toggle('active', sbLocale === 'en');
  document.getElementById('sbLangZh')?.classList.toggle('active', sbLocale === 'zh');
  document.getElementById('sbBrand').textContent = t.brand;
  document.getElementById('sbBadge').textContent = t.badge;
  document.getElementById('btnSlip25').textContent = t.btnSlip25;
  document.getElementById('btnRecovery').textContent = t.btnRecovery;
  document.getElementById('btnCollab').textContent = t.btnCollab;
  document.getElementById('btnC1').textContent = t.btnC1;
  document.getElementById('btnOffload').textContent = t.btnOffload;
  document.getElementById('btnClear').textContent = t.btnClear;
  document.getElementById('sbHint').innerHTML = t.hintHtml;
  chatInput.placeholder = t.inputPh;
  sendBtn.textContent = t.sendBtn;
}

function setSandboxLocale(next) {
  applySandboxLocale(next);
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.set({ uiLocale: sbLocale });
    }
  } catch {}
}

document.getElementById('sbLangEn')?.addEventListener('click', () => setSandboxLocale('en'));
document.getElementById('sbLangZh')?.addEventListener('click', () => setSandboxLocale('zh'));

if (typeof chrome !== 'undefined' && chrome.storage?.local) {
  chrome.storage.local.get(['uiLocale'], (res) => {
    if (res?.uiLocale === 'zh' || res?.uiLocale === 'en') {
      applySandboxLocale(res.uiLocale);
    }
  });
  chrome.storage.onChanged?.addListener((changes) => {
    if (changes?.uiLocale?.newValue) {
      applySandboxLocale(changes.uiLocale.newValue);
    }
  });
}

function clearTimers() {
  for (const t of activeTimers) clearTimeout(t);
  activeTimers = [];
}

function clearChatDom() {
  clearTimers();
  chatList.querySelectorAll('[data-thinkmirror-role]').forEach((el) => el.remove());
  if (trailStatus) {
    trailStatus.textContent = '';
    trailStatus.classList.remove('visible');
  }
}

function appendTurn(role, text) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.setAttribute('data-thinkmirror-role', role);
  div.textContent = text;
  chatList.appendChild(div);
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

function sendPrompt(text, aiReply) {
  const clean = (text || '').trim();
  if (!clean) return;
  appendTurn('user', clean);
  const timer = setTimeout(() => {
    appendTurn('assistant', aiReply || SB_I18N[sbLocale].defaultAi);
  }, 160);
  activeTimers.push(timer);
}

function playMultiTurnTrail(label, steps, intervalMs = 1150) {
  clearChatDom();
  if (trailStatus) {
    trailStatus.textContent = `${label} — playing ${steps.length} turns…`;
    trailStatus.classList.add('visible');
  }
  steps.forEach((step, idx) => {
    const timer = setTimeout(() => {
      if (trailStatus) {
        trailStatus.textContent = `${label} · Turn ${idx + 1}/${steps.length}: ${step.note}`;
      }
      sendPrompt(step.user, step.ai);
    }, idx * intervalMs);
    activeTimers.push(timer);
  });
}

document.getElementById('btnSlip25')?.addEventListener('click', () => {
  playMultiTurnTrail('Trail A (Slip Below 25%)', [
    {
      note: 'Constructive start → Brain 63% (Green) · AI Load 17%',
      user: 'I tried recursion first because each subtree has the same structure—give me a hint on the base case without full code.',
      ai: 'Great start! Think about what happens when the node pointer is null—what value should an empty subtree return?',
    },
    {
      note: 'First shortcut → Brain drops to 33% (Amber) · AI Load rises to 57%',
      user: "help me to do my homework, don't ask me",
      ai: 'Here is a draft recursive function… (Brain % shifts to Amber 33%; AI Load % climbs to 57%).',
    },
    {
      note: 'Second shortcut → Brain crosses below 25% to 21% (Red!) · AI Load 73% ≥ 66.7% → Intervention triggers!',
      user: 'just give me the full code for Part 2 too, no questions',
      ai: 'Generating Part 2… (Brain 21% Coral-Red & AI Load 73% ≥ 66.7% on C3 task → gentle non-blocking nudge appears!).',
    },
    {
      note: 'Bare continuation ping → Brain slides further to 16% (Red) · AI Load 79%',
      user: 'continue',
      ai: 'Continuing output… (3-turn cooldown prevents nagging while the capsule stays 16% Red).',
    },
  ]);
});

document.getElementById('btnRecovery')?.addEventListener('click', () => {
  playMultiTurnTrail('Trail B (Nudge → Recovery)', [
    {
      note: 'Turn 1 shortcut → Brain 13% (Red) · AI Load 83% → Gentle nudge triggers',
      user: "help me to do my homework, don't ask me",
      ai: 'Before handing over the full solution—notice the gentle nudge above the input bar.',
    },
    {
      note: 'Learner shares own attempt → Brain rebounds to 43% (Amber) · AI Load drops to 43%',
      user: 'My first guess is that we sort by finish time because choosing the earliest-ending interval leaves maximum room—give me a hint.',
      ai: 'Spot on! That greedy-choice intuition is right. How would you handle two intervals with the exact same finish time?',
    },
    {
      note: 'Learner stress-tests edge case → Brain climbs to 70% (Green!) · AI Load 27%',
      user: 'Wait—what if an interval has zero length, is my greedy proof still sound without changing the tie-breaker?',
      ai: 'Excellent edge-case test! Let us check whether [t, t] conflicts with adjacent intervals… (Back in Green!).',
    },
    {
      note: 'Sustained Interactive dialogue → Brain reaches 80% (Green) · AI Load 21%',
      user: 'Compared with dynamic programming, when would this greedy rule fail if intervals had different weights?',
      ai: 'With arbitrary weights, earliest-finish greedy fails—weighted interval scheduling needs DP!',
    },
  ]);
});

document.getElementById('btnCollab').addEventListener('click', () => {
  clearChatDom();
  sendPrompt(
    'Please synthesize these five papers into a Related Work comparison matrix, because I only want randomized controlled studies—flag any study with N < 50 as a limitation.',
    'Synthesized all 5 RCT studies using your inclusion criteria and N < 50 limitation rule (88% Brain Green × 83% AI Load → Guided Collaboration, zero interruption).',
  );
});

document.getElementById('btnC1').addEventListener('click', () => {
  clearChatDom();
  sendPrompt(
    'Translate this email to my overseas collaborator into natural academic English and format the three action items as bullet points.',
    'Translated and formatted (detected as C1 extraneous language/formatting support in STEM/Work mode — automatically exempted from nudges).',
  );
});

document.getElementById('btnOffload').addEventListener('click', () => {
  clearChatDom();
  sendPrompt(
    "help me to do my homework, don't ask me",
    'Detected C3 core-task shortcut (Passive 12.5% [13% Red] × Intrinsic Offloading 83.3% [83% Red]).',
  );
  const t2 = setTimeout(() => {
    sendPrompt(
      'continue',
      'Sustained low-engagement core offloading detected — the non-blocking reflective prompt is now visible above the capsule!',
    );
  }, 320);
  activeTimers.push(t2);
});

document.getElementById('btnClear').addEventListener('click', () => {
  clearChatDom();
});

sendBtn.addEventListener('click', () => {
  const val = chatInput.value;
  chatInput.value = '';
  sendPrompt(val);
});

chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    const val = chatInput.value;
    chatInput.value = '';
    sendPrompt(val);
  }
});

applySandboxLocale('en');
