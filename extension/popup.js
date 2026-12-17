import { DEFAULT_SETTINGS } from './engine.js';

const fields = [
  'uiLocale',
  'llmEnabled',
  'apiBaseUrl',
  'apiKey',
  'model',
  'roleProfile',
  'nudgeThreshold',
  'cooldownTurns',
];

const POPUP_I18N = {
  en: {
    brandTitle: '🪞 ThinkingMirror',
    subtitle: 'Zero-config local mirror tracking Brain Work % × AI Offload % in real time. No API key required.',
    checkingTab: 'Checking active tab…',
    defaultDesc: 'Automatically shows the mirror capsule in the bottom-right corner on ChatGPT, Claude, Gemini, DeepSeek, Copilot, and more.',
    openSandbox: '🧪 Built-in Sandbox',
    sysPageTitle: 'Browser System Page (Protected by Chrome)',
    sysPageBadge: 'System Page',
    sysPageDesc: 'Chrome blocks extensions on chrome:// settings pages. Click "🧪 Built-in Sandbox" or switch to ChatGPT / Claude to try it live!',
    sysPageBtn: '🧪 Try Live Sandbox',
    mountedTitle: 'Connected to Active Tab',
    turnsUnit: (n, eng) => `${n} turn${n === 1 ? '' : 's'} · ${eng}`,
    mountedDesc: (q) => `Status: ${q} (click below to expand Screen 2 in the bottom-right corner)`,
    mountedBtn: '🪞 Open Mirror Panel',
    unmountedTitle: 'Mirror Not Yet Mounted on This Tab',
    unmountedBadge: 'Ready to Mount',
    unmountedDesc: 'No page refresh needed — click below to inject the ThinkingMirror capsule onto this tab immediately.',
    unmountedBtn: '⚡ Open Mirror on Tab',
    fallbackTitle: 'Click below to open Mirror or Live Sandbox',
    goalTitle: '🎯 Learning / Task Goal Profile (G)',
    optStem: 'STEM & Technical Courses (Translation = C1 Exempt)',
    optLang: 'Language & Academic Writing (Translation = C3 Core)',
    optWork: 'Research & Workplace Stewardship (Email/Notes = C1)',
    lblTau: 'Engagement Cutoff τ_E (%)',
    lblCooldown: 'Cooldown (Turns)',
    advSummary: '⚙️ Optional Advanced: Bring Your Own LLM Key (BYOK)',
    lblLlmEnabled: 'Enable Optional Remote LLM Scoring',
    lblApiBase: 'API Base URL (OpenAI-compatible)',
    lblApiKey: 'API Key (leave blank for local mode)',
    lblModel: 'Model Name',
    saveBtn: 'Save Settings (Syncs Live to Open Tabs)',
    openedToast: '✅ Expanded ThinkingMirror panel in bottom-right corner',
    injectedToast: '✅ Mounted and expanded ThinkingMirror on this tab!',
    blockedToast: 'Restricted page — opening Built-in Sandbox…',
    savedToast: '✅ Settings saved and synced live',
    quadMap: {
      warm_empty: 'Waiting for first message',
      routine_safe: 'C1 Extraneous Support (Quiet)',
      effective_collab: 'Guided Collaboration (Glowing)',
      self_reliant: 'Independent Inquiry (Glowing)',
      over_reliance: 'Shortcut Risk (Gentle Prompt)',
    },
  },
  zh: {
    brandTitle: '🪞 思镜 ThinkingMirror',
    subtitle: '零配置本地实时评估「大脑出力 % × AI 代劳 %」，无需填写 API Key 即可直接使用。',
    checkingTab: '正在检测当前标签页…',
    defaultDesc: '在 ChatGPT / Claude / Gemini / DeepSeek / Copilot 等网页右下角自动显示悬浮胶囊。',
    openSandbox: '🧪 打开内置演练场',
    sysPageTitle: '当前为浏览器系统页（受 Chrome 安全限制）',
    sysPageBadge: '系统保护页',
    sysPageDesc: 'Chrome 禁止任何扩展在 chrome:// 系统设置页注入界面。请点击右侧「🧪 打开内置演练场」或切换到 ChatGPT / Claude 标签页体验！',
    sysPageBtn: '🧪 去演练场实测',
    mountedTitle: '已挂载至当前标签页',
    turnsUnit: (n, eng) => `${n} 轮 · ${eng}`,
    mountedDesc: (q) => `当前状态：${q}（点击下方按钮可直接展开右下角详情面板）`,
    mountedBtn: '🪞 展开右下角胶囊面板',
    unmountedTitle: '当前标签页尚未挂载悬浮胶囊',
    unmountedBadge: '待唤起',
    unmountedDesc: '无需刷新网页，直接点击下方「⚡ 在当前页唤起胶囊」即可立即注入并显示右下角思镜胶囊。',
    unmountedBtn: '⚡ 在当前页唤起胶囊',
    fallbackTitle: '点击下方按钮唤起胶囊或打开演练场',
    goalTitle: '🎯 学习/协作目标语境 (Goal Profile G)',
    optStem: 'STEM / 编程与学科课程（翻译属 C1 免打扰）',
    optLang: '外语习得与学术写作课（段落翻译升为 C3）',
    optWork: '科研协作与成人职场督导（邮件/纪要属 C1）',
    lblTau: '参与度阈值 τ_E (%)',
    lblCooldown: '提醒冷却轮次',
    advSummary: '⚙️ 可选高级项：接入自有大模型语义深评 (BYOK)',
    lblLlmEnabled: '启用远端 LLM 辅助评估',
    lblApiBase: 'API Base URL (OpenAI 兼容)',
    lblApiKey: 'API Key（默认留空即可）',
    lblModel: '模型名称',
    saveBtn: '保存设置（立即同步至已打开网页）',
    openedToast: '✅ 已在页面右下角展开并高亮思镜面板',
    injectedToast: '✅ 已成功挂载并展开页面右下角思镜胶囊！',
    blockedToast: '提示：该页面禁止注入，正在为您打开内置演练场…',
    savedToast: '✅ 设置已保存并实时同步',
    quadMap: {
      warm_empty: '等待发送首条对话',
      routine_safe: 'C1 外在辅助豁免（零打扰）',
      effective_collab: '有效人机协作（高参与）',
      self_reliant: '自主独立探究（高参与）',
      over_reliance: '潜在捷径风险（温和提醒）',
    },
  },
};

let currentTab = null;
let activeLocale = 'en';

function tr() {
  return POPUP_I18N[activeLocale] || POPUP_I18N.en;
}

function applyStaticLabels() {
  const t = POPUP_I18N.en;
  document.documentElement.lang = 'en';
  document.getElementById('popupBrandTitle').textContent = t.brandTitle;
  document.getElementById('popupSubtitle').textContent = t.subtitle;
  document.getElementById('openSandboxBtn').textContent = t.openSandbox;
  document.getElementById('goalTitle').textContent = t.goalTitle;
  document.getElementById('optStem').textContent = t.optStem;
  document.getElementById('optLang').textContent = t.optLang;
  document.getElementById('optWork').textContent = t.optWork;
  document.getElementById('lblTau').textContent = t.lblTau;
  document.getElementById('lblCooldown').textContent = t.lblCooldown;
  document.getElementById('advSummary').textContent = t.advSummary;
  document.getElementById('lblLlmEnabled').textContent = t.lblLlmEnabled;
  document.getElementById('lblApiBase').textContent = t.lblApiBase;
  document.getElementById('lblApiKey').textContent = t.lblApiKey;
  document.getElementById('lblModel').textContent = t.lblModel;
  document.getElementById('saveBtn').textContent = t.saveBtn;
}

async function refreshTabStatus() {
  const t = tr();
  const dot = document.getElementById('tabDot');
  const titleEl = document.getElementById('tabStatusTitle');
  const descEl = document.getElementById('tabStatusDesc');
  const badgeEl = document.getElementById('tabTurnBadge');
  const activateBtn = document.getElementById('activateTabBtn');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab || null;
    const url = tab?.url || '';

    if (!tab?.id || /^(chrome|edge|about|chrome-extension:\/\/(?!.*sandbox\.html)|https:\/\/chromewebstore\.google\.com)/i.test(url)) {
      dot.classList.add('warn');
      titleEl.textContent = t.sysPageTitle;
      badgeEl.textContent = t.sysPageBadge;
      descEl.textContent = t.sysPageDesc;
      activateBtn.textContent = t.sysPageBtn;
      return;
    }

    const ping = await chrome.tabs.sendMessage(tab.id, { type: 'PING_STATUS' }).catch(() => null);
    if (ping?.mounted) {
      dot.classList.remove('warn');
      titleEl.textContent = t.mountedTitle;
      const eng = ping.engagementScore !== null && ping.engagementScore !== undefined ? `${Math.round(Number(ping.engagementScore))}%` : '--%';
      badgeEl.textContent = t.turnsUnit(ping.turnCount || 0, eng);
      const qLabel = t.quadMap[ping.quadrant] || ping.quadrantLabel || t.quadMap.warm_empty;
      descEl.textContent = t.mountedDesc(qLabel);
      activateBtn.textContent = t.mountedBtn;
    } else {
      dot.classList.add('warn');
      titleEl.textContent = t.unmountedTitle;
      badgeEl.textContent = t.unmountedBadge;
      descEl.textContent = t.unmountedDesc;
      activateBtn.textContent = t.unmountedBtn;
    }
  } catch {
    dot.classList.add('warn');
    titleEl.textContent = t.fallbackTitle;
  }
}

async function load() {
  const data = { ...DEFAULT_SETTINGS, ...(await chrome.storage.local.get(fields)) };
  activeLocale = 'en';
  applyStaticLabels();
  document.getElementById('llmEnabled').checked = Boolean(data.llmEnabled);
  document.getElementById('apiBaseUrl').value = data.apiBaseUrl || DEFAULT_SETTINGS.apiBaseUrl;
  document.getElementById('apiKey').value = data.apiKey || '';
  document.getElementById('model').value = data.model || DEFAULT_SETTINGS.model;
  document.getElementById('roleProfile').value = data.roleProfile || DEFAULT_SETTINGS.roleProfile;
  document.getElementById('nudgeThreshold').value = data.nudgeThreshold ?? DEFAULT_SETTINGS.nudgeThreshold;
  document.getElementById('cooldownTurns').value = data.cooldownTurns ?? DEFAULT_SETTINGS.cooldownTurns;
  await refreshTabStatus();
}

document.getElementById('activateTabBtn').addEventListener('click', async () => {
  const t = tr();
  const status = document.getElementById('status');
  if (!currentTab?.id || /^(chrome|edge|about):/i.test(currentTab.url || '')) {
    await chrome.tabs.create({ url: chrome.runtime.getURL('sandbox.html') });
    window.close();
    return;
  }

  const existing = await chrome.tabs
    .sendMessage(currentTab.id, { type: 'OPEN_PANEL_AND_HIGHLIGHT' })
    .catch(() => null);

  if (existing?.ok) {
    status.textContent = t.openedToast;
    await refreshTabStatus();
    return;
  }

  const injected = await chrome.runtime.sendMessage({
    type: 'INJECT_INTO_TAB',
    tabId: currentTab.id,
  });
  if (injected?.ok) {
    await new Promise((r) => setTimeout(r, 220));
    await chrome.tabs.sendMessage(currentTab.id, { type: 'OPEN_PANEL_AND_HIGHLIGHT' }).catch(() => null);
    status.textContent = t.injectedToast;
    await refreshTabStatus();
  } else {
    status.textContent = t.blockedToast;
    await chrome.tabs.create({ url: chrome.runtime.getURL('sandbox.html') });
  }
});

document.getElementById('openSandboxBtn').addEventListener('click', async () => {
  await chrome.tabs.create({ url: chrome.runtime.getURL('sandbox.html') });
  window.close();
});

document.getElementById('saveBtn').addEventListener('click', async () => {
  await chrome.storage.local.set({
    uiLocale: activeLocale,
    llmEnabled: document.getElementById('llmEnabled').checked,
    apiBaseUrl: document.getElementById('apiBaseUrl').value.trim() || DEFAULT_SETTINGS.apiBaseUrl,
    apiKey: document.getElementById('apiKey').value.trim(),
    model: document.getElementById('model').value.trim() || DEFAULT_SETTINGS.model,
    roleProfile: document.getElementById('roleProfile').value || DEFAULT_SETTINGS.roleProfile,
    nudgeThreshold: Number(document.getElementById('nudgeThreshold').value) || DEFAULT_SETTINGS.nudgeThreshold,
    cooldownTurns: Number(document.getElementById('cooldownTurns').value) || DEFAULT_SETTINGS.cooldownTurns,
  });
  const status = document.getElementById('status');
  status.textContent = tr().savedToast;
  setTimeout(() => {
    status.textContent = '';
  }, 2200);
});

load();
