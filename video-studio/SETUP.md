# Video studio setup

- FFmpeg/FFprobe 6.1.1 (system), Node 22
- HyperFrames 0.8.211 — `npx hyperframes init|preview|check|render`; Chrome headless shell cached in ~/.cache/hyperframes (`npx hyperframes browser ensure`)
- Remotion 4.0.x — `npx remotion render src/index.ts <Id> out.mp4 --browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`
- Sandbox blocks CDNs (jsdelivr etc.): vendor libs locally (e.g. `cp node_modules/gsap/dist/gsap.min.js .`) instead of `<script src="https://cdn...">`.
- Verified: hf-test/ (HyperFrames) and remotion-test/ (Remotion) each render 1080p H.264 MP4.
- Optional, not installed: whisper-cpp (transcription), Kokoro TTS, MusicGen. Docker present but not running (only needed for `--docker` renders).
