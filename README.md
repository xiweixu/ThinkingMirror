# ThinkingMirror

**A non-intrusive browser extension for tracking Cognitive Engagement and goal-relative Cognitive Offloading in AI chatbots.**

ThinkingMirror runs locally inside web AI chatbots using an isolated Shadow DOM container, separating active inquiry and legitimate support (e.g., syntax lookups, formatting, EAL/D translation) from unproductive cognitive offloading—without ever blocking or delaying the **Send** button.

## Live Demo

![ThinkingMirror Live Interaction Demo](./assets/demo.gif)

*Multi-turn trajectory demo (~29s playback): active inquiry stays quiet (`63% | 17%`), repeated direct homework requests gently trigger an optional `"My first guess is..."` starter badge (`21% | 72%`), and independent discriminant reasoning restores `Active Thinking` (`61% | 39%`) alongside the expandable `Inside-the-Mirror` explanation panel and `Mute Nudges` toggle.* ([Download MP4](./assets/demo.mp4))

## How It Works
- **Cognitive Engagement ($E_t \in [0\%, 100\%]$)**: 18 local text-pattern rules score each prompt onto ICAP quartiles (`12.5%` Passive, `37.5%` Active, `62.5%` Constructive, `87.5%` Interactive; cutoff $\tau_E = 50.0\%$).
- **Goal-Relative Offloading ($O_t \in [0\%, 100\%]$)**: Maps delegated scope onto Cognitive Load Theory tertiles (`16.7%` Minimal, `50.0%` Extraneous, `83.3%` Intrinsic; cutoff $\tau_O = 66.7\%$) relative to your selected goal profile:
  - `G_STEM` (STEM & Technical Courses): code/proof solutions = intrinsic (`83.3%`); formatting & EAL/D translation = extraneous (`50.0%`).
  - `G_LANG` (Language & Academic Writing): target-language translation/rewriting switches to intrinsic (`83.3%`).
  - `G_WORK` (Workplace Stewardship): routine comms = extraneous (`50.0%`); core analytical synthesis = intrinsic (`83.3%`).
- **Multi-Turn Moving Average & Calm Gate**: Smooths $(e_t, o_t)$ across turns with recency weight $\alpha = 0.60$ ($E_t = 0.40 E_{t-1} + 0.60 e_t$; $O_t = 0.40 O_{t-1} + 0.60 o_t$). An optional reflective starter appears ($\Pi_t = 1$) only outside Turn-1 warm-up and 3-turn cooldown when $E_t \le 50.0\%$ and $O_t \ge 66.7\%$.
- **Full Learner Agency**: Never blocks or delays **Send**, runs 100% locally by default (`llmEnabled: false`, zero cloud upload), shows transparent percentages, and provides one-click **Mute Nudges**.
- **Supported Web Chatbots**: ChatGPT (`chatgpt.com`, `chat.openai.com`), Claude (`claude.ai`), Gemini (`gemini.google.com`), DeepSeek (`chat.deepseek.com`), Microsoft Copilot, Perplexity, Kimi, Qwen, Doubao, Poe, and Grok.

## Download & Install (`v0.4.0`)

No build step or external API key is required.

1. Download this repository ZIP (or `thinkmirror-chrome-extension-v0.4.0.zip` from **Releases** when viewing on GitHub) and unzip it.
2. Open `chrome://extensions` in Google Chrome and turn **Developer mode** (top-right toggle) **ON**.
3. Click **Load unpacked** and select the **`extension/`** directory (the folder containing `manifest.json`—do **not** select the parent repo folder).
4. Pin ThinkingMirror from the Chrome extensions puzzle menu for quick access.

## After Installing: 60-Second Offline Sandbox (No ChatGPT/Claude Login Needed)

1. After loading the extension in Chrome, click the **ThinkingMirror** toolbar icon in Chrome's top-right toolbar.
2. Click **`🧪 Built-in Sandbox`** to launch the interactive sandbox (`chrome-extension://.../sandbox.html`). *(Note: opening `extension/sandbox.html` inside GitHub's file viewer only shows HTML source code; if you prefer opening it without loading the extension, download the ZIP and open the unzipped `extension/sandbox.html` directly in Chrome.)*
3. Try **Trail A**, **Trail B** (`13% Red → 43% Amber → 70% → 80% Green`), or **③ Homework Shortcut**, or type your own prompts to inspect live capsule percentages, optional reflection starters, and `Mute Nudges` offline.
4. Or open ChatGPT, Claude, Gemini, or DeepSeek directly—ThinkingMirror attaches automatically in the bottom-right corner.

## Repository Structure
- [`extension/manifest.json`](./extension/manifest.json) — Chrome Manifest V3 configuration
- [`extension/engine.js`](./extension/engine.js) — Local rule-based ICAP × CLT scoring engine and goal-relative profiles
- [`extension/content.js`](./extension/content.js) — Isolated Shadow DOM corner capsule and detail card UI
- [`extension/background.js`](./extension/background.js) — Local storage coordination and optional user-configured endpoint handler
- [`extension/popup.html`](./extension/popup.html), [`extension/popup.js`](./extension/popup.js) — Extension toolbar settings & status popup
- `extension/sandbox.html`, `extension/sandbox.js` — Offline interactive sandbox launched from the extension popup
- [`extension/_locales/`](./extension/_locales/) — English (`en`) and Simplified Chinese (`zh_CN`) localization bundles
- [`assets/`](./assets/) — Slowed interactive trajectory demo (`demo.gif`, `demo.mp4`)
- [`PRIVACY.md`](./PRIVACY.md) — Local-first data handling and permission disclosures
- [`LICENSE`](./LICENSE) — MIT License
