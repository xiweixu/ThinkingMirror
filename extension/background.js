import {
  DEFAULT_SETTINGS,
  analyzeHeuristic,
  buildLlmMessages,
  parseLlmResponse,
} from './engine.js';

const AUTO_INJECT_URL_PATTERNS = [
  'https://chatgpt.com/*',
  'https://chat.openai.com/*',
  'https://claude.ai/*',
  'https://gemini.google.com/*',
  'https://copilot.microsoft.com/*',
  'https://m365.cloud.microsoft/*',
  'https://www.perplexity.ai/*',
  'https://perplexity.ai/*',
  'https://chat.deepseek.com/*',
  'https://kimi.moonshot.cn/*',
  'https://www.kimi.com/*',
  'https://www.doubao.com/*',
  'https://poe.com/*',
  'https://grok.com/*',
  'https://chat.qwen.ai/*',
  'https://tongyi.aliyun.com/*',
  'https://*.trycloudflare.com/*',
  'http://*.localhost/*',
  'http://localhost/*',
  'http://127.0.0.1/*',
];

async function getSettings() {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
  return { ...DEFAULT_SETTINGS, ...stored };
}

async function injectIntoAlreadyOpenTabs() {
  try {
    const tabs = await chrome.tabs.query({ url: AUTO_INJECT_URL_PATTERNS });
    for (const tab of tabs) {
      if (!tab?.id || !tab.url || /^(chrome|edge|about|chrome-extension):/i.test(tab.url)) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js'],
        });
      } catch {
        // Ignore restricted or unloaded tabs
      }
    }
  } catch {
    // Ignore query failures
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  try {
    await chrome.action.setBadgeBackgroundColor({ color: '#0d9488' });
    await chrome.action.setBadgeText({ text: 'ON' });
  } catch {}
  await injectIntoAlreadyOpenTabs();
});

chrome.runtime.onStartup?.addListener(async () => {
  try {
    await chrome.action.setBadgeBackgroundColor({ color: '#0d9488' });
    await chrome.action.setBadgeText({ text: 'ON' });
  } catch {}
});

async function runLlmAnalysis(turns, settings, heuristicResult) {
  const baseUrl = (settings.apiBaseUrl || DEFAULT_SETTINGS.apiBaseUrl).replace(/\/+$/, '');
  const endpoint = `${baseUrl}/chat/completions`;
  const messages = buildLlmMessages(turns);

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model || DEFAULT_SETTINGS.model,
      messages,
      temperature: 0.2,
      max_tokens: 260,
    }),
  });

  if (!response.ok) {
    throw new Error(`LLM HTTP ${response.status}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content || '';
  return parseLlmResponse(content, heuristicResult);
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'INJECT_INTO_TAB' && msg.tabId) {
    (async () => {
      try {
        await chrome.scripting.executeScript({
          target: { tabId: msg.tabId },
          files: ['content.js'],
        });
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    })();
    return true;
  }

  if (msg?.type === 'ANALYZE_SESSION') {
    (async () => {
      const settings = await getSettings();
      const heuristic = analyzeHeuristic(msg.turns || [], {
        ...settings,
        muted: msg.muted,
        lastNudgeTurn: msg.lastNudgeTurn,
      });

      if (
        settings.llmEnabled &&
        settings.apiKey &&
        (msg.turns || []).some((t) => t.role === 'user')
      ) {
        try {
          const llmResult = await runLlmAnalysis(msg.turns, settings, {
            ...heuristic,
            muted: msg.muted,
          });
          const turnsSinceNudge = heuristic.turnCount - (msg.lastNudgeTurn ?? -999);
          llmResult.shouldNudge =
            !msg.muted &&
            llmResult.taskTier !== 'C1' &&
            heuristic.turnCount >= settings.minTurnsBeforeNudge &&
            (llmResult.engagementScore ?? llmResult.score) <= settings.nudgeThreshold &&
            (llmResult.offloadingScore ?? 0) >= (settings.offloadingThreshold ?? 66.7) &&
            turnsSinceNudge >= settings.cooldownTurns;
          sendResponse({ ok: true, result: llmResult });
          return;
        } catch (err) {
          sendResponse({
            ok: true,
            result: {
              ...heuristic,
              llmFallbackReason: err instanceof Error ? err.message : String(err),
            },
          });
          return;
        }
      }

      sendResponse({ ok: true, result: heuristic });
    })();
    return true;
  }
  return false;
});
