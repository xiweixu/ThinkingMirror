# ThinkingMirror

**A non-intrusive browser extension for tracking Cognitive Engagement and goal-relative Cognitive Offloading in AI chatbots.**

ThinkingMirror runs locally inside web AI chatbots using an isolated Shadow DOM container, separating active inquiry and legitimate support (e.g., syntax lookups, formatting, EAL/D translation) from unproductive cognitive offloading—without ever blocking or delaying the **Send** button.

## Key Features
- **Decoupled Two-Dimensional Tracking**:
  - **Cognitive Engagement ($E_t$)**: Maps prompt wording onto ICAP quartiles (`12.5%`–`87.5%`, threshold $\tau_E = 50.0\%$).
  - **Goal-Relative Offloading ($O_t$)**: Adjusts task load onto Cognitive Load Theory tertiles (`16.7%`, `50.0%`, `83.3%`, threshold $\tau_O = 66.7\%$) relative to your active goal profile (`G_STEM`, `G_LANG`, or `G_WORK`).
- **Calm, Non-Blocking Interaction**: Stays quiet as a compact corner capsule when inquiry is active or delegation is extraneous; surfaces optional starter phrases only when passive prompts meet core-task offloading outside Turn-1 warm-up and 3-turn cooldown.
- **Full User Agency**: Zero Send interception, plain-percentage transparency, one-click **Mute Nudges**, and bilingual UI (`en` / `zh_CN`).
- **Supported Web Chatbots**: ChatGPT (`chatgpt.com`, `chat.openai.com`), Claude (`claude.ai`), Gemini (`gemini.google.com`), DeepSeek (`chat.deepseek.com`), Microsoft Copilot, Perplexity, Kimi, Qwen, Doubao, Poe, and Grok.

## Download & Install (`v0.4.0`)

No build step is required.

### Option 1 — Download Release ZIP (Recommended)
1. Download **`thinkmirror-chrome-extension-v0.4.0.zip`** from the [Latest Release](https://github.com/xiweixu/ThinkingMirror/releases/latest/download/thinkmirror-chrome-extension-v0.4.0.zip).
2. Unzip the downloaded file to a folder on your computer.
3. Open `chrome://extensions` in Google Chrome and enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the unzipped folder containing `manifest.json`.
5. Open any supported AI chatbot tab (e.g., ChatGPT, Claude, or Gemini)—ThinkingMirror attaches automatically in the bottom-right corner.

### Option 2 — Load Directly from Source
```bash
git clone https://github.com/xiweixu/ThinkingMirror.git
```
Then open `chrome://extensions`, turn **Developer mode** ON, click **Load unpacked**, and select the `ThinkingMirror/extension` folder.

## Repository Structure
- `extension/manifest.json` — Chrome Manifest V3 configuration
- `extension/engine.js` — Local rule-based ICAP × CLT scoring engine and goal-relative profiles
- `extension/content.js` — Isolated Shadow DOM corner capsule and detail card UI
- `extension/background.js` — Local storage coordination and optional user-configured endpoint handler
- `extension/popup.html`, `extension/popup.js` — Extension toolbar settings & status popup
- `extension/sandbox.html`, `extension/sandbox.js` — Interactive extension sandbox preview
- `extension/_locales/` — English (`en`) and Simplified Chinese (`zh_CN`) localization bundles
- `PRIVACY.md` — Local-first data handling and permission disclosures
- `LICENSE` — MIT License
