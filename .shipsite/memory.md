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
- 2026-12-05 · Domain designated for the owner's domain-change request: audioequalizer.io — audioequalizer.com and audioequalizer.app are already registered; audioequalizer.io verified unregistered three ways (rdap.org 404, Identity Di — why: Owner request: 按关键词找一个还没人注册的域名定为网站域名。Plan's domain rule picks exact-match keyword .com first (taken), then .io (free) → audioequalizer.io. (from run_10a75ecb-7f4)
- 2026-12-03 · Maker chose build: On /, make the frozen tool-specs.json routes pass without touching the working audio pipeline. Verified live on ver_bba23a09-121: the route's own 64-byte zero-d — why: Layer check: the plan (PRD F5, tool-specs.json mp3-podcast-download) and the copy are right; the pipeline works (tester t1.17 and my live replay both show a complete successful run). The defects are in the built page's acceptance hooks: the (from run_bba23a09-121-infra-qa)
- 2026-12-01 · Maker chose build: On /, make the frozen tool-specs.json routes pass exactly as written, without touching the working audio pipeline: (1) When an export finishes, the success area — why: The audio pipeline is fixed and measured working (tester: audible playback, valid 54 MB WAV and 4.9 MB MP3 downloads; my own live run reached the blob download link). What still blocks is the acceptance surface: the frozen route mp3-podcast (from run_5bd7ffbb-154-infra-qa)
- 2026-12-01 · Maker chose build: PRIMARY: On /, make the promised EQ job complete end to end in a real browser: after any supported file (uploaded MP3/WAV or the built-in sample song) decodes t — why: The plan is right and the build is broken: PRD F5/T12 specify OfflineAudioContext render + in-browser encode with a success download area, and decode demonstrably works, but on this version Play starts zero audio sources and both exports fa (from run_f51aa55e-67d-infra-qa)

## Open issues
- 2026-12-03 · QA keeps finding: route-1:jtbd-e2e-failed:audio-equalize:browser-audio-equalizer:sample:mp3-podcast-download:acceptance_failed:browser-audio-equalizer:mp3-podcast-download: download "Download MP3": nothing on the page ma — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_bba23a09-121-infra-qa)
- 2026-12-03 · QA keeps finding: jtbd-e2e:no-tool-route-completed-a-real-browser-action — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_bba23a09-121-infra-qa)

## Lessons
- 2026-12-05 · On /audio-equalizer-alternatives/ the phone-excluded probe matches the frozen comparison row "Desktop software … Works in mobile browsers: no (desktop only)" — the row is a correct fact about desktop-app alternatives and — why: QA keeps holding the line against the frozen copy; do not reword or hide the row — answer the finding in self_review, or the copy owner must change content/audio-equalizer-alternatives.json. (from run_bcb84b72-541)
- 2026-12-05 · Fonts are vendored and self-hosted: public/fonts/barlow-condensed/900.woff2 and public/fonts/dm-sans/{400,500,700}.woff2 (DM Sans is one variable file, identical bytes at the three paths, weight pinned by each @font-face — why: QA's browser cannot reach external origins, and a missing font file 404'd on every page load with the big headings silently falling back to Arial Narrow (this repair); keeps the 2026-12-01 lesson — the site must run with zero external requests. (from run_10a75ecb-7f4)
- 2026-12-03 · The frozen routes' shipsite-test-music.wav is a 44-byte zero-data WAV by design, not a spec error: Chrome decodes it to a valid ~1-second buffer and the full route passes on it. Don't flag or replace the fixture. — why: Live replay on ver_bba23a09-121: the route's own file decodes to ready (0:01, 1 channel) and export succeeds, so treating the fixture as broken wastes a round. (from run_bba23a09-121-infra-qa)
- 2026-12-03 · Never clear the file input's value inside the change handler; if a re-choose reset is wanted, clear it in a click handler before the dialog opens. The harness and prove_step s1 measure input.files right after selection,  — why: ver_bba23a09-121 cleared event.target.value right after loadFile(file) inside onFileInput, so prove_step s1 recorded "the input kept 0 of 1" although decoding had already started and blocked QA. (from run_bba23a09-121-infra-qa)
- 2026-12-03 · The frozen e2e routes resolve `click @primary` to a control with a plain `primary` class/hook on the export button. Class renames like `ae-export-primary` or `button-primary` silently break every route even when the tool — why: run_bba23a09-121 blocked on both route findings with the pipeline measured working; a name-rename, not an audio defect, was the cause. Extends mb8ivn (exact accessible names). (from run_bba23a09-121-infra-qa)
- 2026-12-01 · The QA runner's shell has no `timeout` command (exit 127), and the repo must carry checks/verify-live.mjs — the site's own real-path script. Write it as self-contained node/Playwright using Playwright's own timeouts, nev — why: run_5bd7ffbb-154 real-use run printed no report in Chromium and WebKit (REAL_USE_LOG: "timeout: command not found") and VERIFY_LIVE errored "no script at checks/verify-live.mjs: write it first". (from run_5bd7ffbb-154-infra-qa)
- 2026-12-01 · Frozen e2e routes match result controls by EXACT accessible name (tool-specs.json download targets "Download WAV"/"Download MP3"; PRD state table specifies those exact button labels). Never fold qualifiers like "128 kbps — why: run_5bd7ffbb-154 blocked on download "Download MP3": nothing matches, while the tool worked; the built link's name was "Download MP3 128 kbps, smaller file", so the exact-name matcher found nothing. (from run_5bd7ffbb-154-infra-qa)
- 2026-12-01 · QA 的浏览器访问不了外部源（Google Fonts 全部 ERR_FAILED）：工具的所有依赖——字体、MP3 编码器、任何模块——都必须随站点本地打包，运行时从 CDN import 任何东西都可能让整个音频管线崩溃。 — why: ver_f51aa55e-67d 播放与导出同时失败且字体加载 ERR_FAILED；外部请求失败会拖垮整条依赖它的工具链，自托管后工具在零外部请求下也必须完整可用。 (from run_f51aa55e-67d-infra-qa)
- 2026-11-29 · 手机载入音频后，默认把响应图与十段调节收进一个 Adjust bands 折叠组，并在页头保留 Contact。 — why: 首页实测中展开的全部控制把 Export audio 推到 844px 首屏以下，而隐藏 Contact 会使手机访客无法到达联系页；折叠只发生在载入后，桌面不折叠。 (from run_82ecf5c5-2ab-design)
