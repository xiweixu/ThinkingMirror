# Privacy Policy — ThinkingMirror

**Zero-upload, local-first by default.**

## 1. Data Collection & Storage
- **Default local mode (`llmEnabled: false`)**: ThinkingMirror runs deterministically inside your browser tab (`engine.js` and `content.js`). Chat prompts, interaction scores, and evidence indicators are processed strictly in local memory and never transmitted to developer servers, analytics services, or third parties.
- **Local browser storage**: User preferences (selected goal profile, UI language, prompt mute toggle, and local settings) are stored solely via Chrome's `chrome.storage.local` API on your own device.

## 2. Optional User-Configured LLM Endpoint
- ThinkingMirror does **not** include any remote backend or default API key.
- Only if you explicitly turn on optional LLM-assisted analysis and enter your own API endpoint and key in the extension popup (`background.js`), the extension sends the recent turns needed for scoring directly to the OpenAI-compatible endpoint you configured.

## 3. Permissions Used (`manifest.json`)
- `storage`: Saves preferences (`roleProfile`, `uiLocale`, mute controls) locally.
- `activeTab` / `scripting` / `tabs`: Renders the isolated Shadow DOM corner capsule and optional card on supported web AI chatbot tabs.
- Host permissions: Scoped strictly to supported web AI chatbot origins (ChatGPT, Claude, Gemini, DeepSeek, Copilot, Perplexity, Kimi, Qwen, Doubao, Poe, Grok, and local development tabs).

## 4. Not for Grading or Surveillance
ThinkingMirror is designed purely as a personal reflection companion for learners and practitioners—never for grading, monitoring, or institutional surveillance.
