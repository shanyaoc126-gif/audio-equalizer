# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-01 · Maker chose build: On /, make the frozen tool-specs.json routes pass exactly as written, without touching the working audio pipeline: (1) When an export finishes, the success area — why: The audio pipeline is fixed and measured working (tester: audible playback, valid 54 MB WAV and 4.9 MB MP3 downloads; my own live run reached the blob download link). What still blocks is the acceptance surface: the frozen route mp3-podcast (from run_5bd7ffbb-154-infra-qa)
- 2026-12-01 · Maker chose build: PRIMARY: On /, make the promised EQ job complete end to end in a real browser: after any supported file (uploaded MP3/WAV or the built-in sample song) decodes t — why: The plan is right and the build is broken: PRD F5/T12 specify OfflineAudioContext render + in-browser encode with a success download area, and decode demonstrably works, but on this version Play starts zero audio sources and both exports fa (from run_f51aa55e-67d-infra-qa)

## Open issues
- 2026-12-01 · QA keeps finding: jtbd-e2e:no-tool-route-completed-a-real-browser-action — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_5bd7ffbb-154-infra-qa)

## Lessons
- 2026-12-01 · The QA runner's shell has no `timeout` command (exit 127), and the repo must carry checks/verify-live.mjs — the site's own real-path script. Write it as self-contained node/Playwright using Playwright's own timeouts, nev — why: run_5bd7ffbb-154 real-use run printed no report in Chromium and WebKit (REAL_USE_LOG: "timeout: command not found") and VERIFY_LIVE errored "no script at checks/verify-live.mjs: write it first". (from run_5bd7ffbb-154-infra-qa)
- 2026-12-01 · Frozen e2e routes match result controls by EXACT accessible name (tool-specs.json download targets "Download WAV"/"Download MP3"; PRD state table specifies those exact button labels). Never fold qualifiers like "128 kbps — why: run_5bd7ffbb-154 blocked on download "Download MP3": nothing matches, while the tool worked; the built link's name was "Download MP3 128 kbps, smaller file", so the exact-name matcher found nothing. (from run_5bd7ffbb-154-infra-qa)
- 2026-12-01 · QA 的浏览器访问不了外部源（Google Fonts 全部 ERR_FAILED）：工具的所有依赖——字体、MP3 编码器、任何模块——都必须随站点本地打包，运行时从 CDN import 任何东西都可能让整个音频管线崩溃。 — why: ver_f51aa55e-67d 播放与导出同时失败且字体加载 ERR_FAILED；外部请求失败会拖垮整条依赖它的工具链，自托管后工具在零外部请求下也必须完整可用。 (from run_f51aa55e-67d-infra-qa)
- 2026-11-29 · 手机载入音频后，默认把响应图与十段调节收进一个 Adjust bands 折叠组，并在页头保留 Contact。 — why: 首页实测中展开的全部控制把 Export audio 推到 844px 首屏以下，而隐藏 Contact 会使手机访客无法到达联系页；折叠只发生在载入后，桌面不折叠。 (from run_82ecf5c5-2ab-design)
