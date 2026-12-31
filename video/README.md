# Dragon Tank launch film

A film of 1 minute 59 seconds, made entirely from code: the product's own Dragons in a 3D boardroom, the real app filmed while it works, a local voice and an original score. 3840 x 2160, 30 frames a second.

| File in `output/` | |
|---|---|
| `DragonTank-4K.mp4` | the film, native 4K, with subtitles in the picture |
| `DragonTank-4K-share.mp4` | a smaller 4K copy for sending, made by hand from the first one with FFmpeg |
| `DragonTank-1080p.mp4` | the same film in 1920 x 1080 |
| `DragonTank-Teaser.mp4` | 30 seconds, 1920 x 1080 |
| `DragonTank-Subtitles.srt` | subtitles as a file |
| `DragonTank-Thumbnail.png` | 3840 x 2160 |

The videos and the thumbnail (13 MB) are not in Git because of their size. The scripts below make them again.

## Look at it
```bash
npm ci
```
```bash
npm run studio
```
The Studio needs the generated sound and pictures first, see the next part.

## Make it again
Needs Node 22, Python 3.11 or newer, FFmpeg, FluidSynth and the FluidR3 GM soundfont (`apt-get install fluidsynth fluid-soundfont-gm`).

```bash
pip install -r scripts/requirements.txt
```
**1. Voice.** Put `kokoro.onnx` and a `voices` folder from https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX in one folder.
```bash
python scripts/generate-narration.py <that folder>
```
```bash
python scripts/build-manifest.py
```
**2. Score, effects, mix.**
```bash
python scripts/compose.py
```
```bash
python scripts/mix.py
```
**3. The app.** Start the backend with the recorded answers, start the built frontend, then film it.
```bash
python scripts/demo_backend.py replay
```
```bash
cd ../frontend && npm ci && npx next build && npx next start
```
```bash
node scripts/capture-demo.mjs
```
**4. The film.**
```bash
node scripts/render-video.mjs
```
```bash
python scripts/validate-video.py
```
`--hd` skips 4K and draws the 1080p film and the teaser directly, about three times as quick. `--draft` renders a small version. `--again=demo,numbers` renders only those scenes again.

## Where to change what
| To change | Edit |
|---|---|
| Words of the voice, and when they start | `src/data/narration.json` |
| Length of a scene (in bars of music) | `src/data/timeline.json` |
| Moments of the sound effects | `src/data/cues.json` |
| Volumes | `src/data/mix.json` |
| Colours, type, easing, safe areas | `src/theme/` |
| A scene | `src/scenes/` |
| The room and its light | `src/three/boardroom.ts` |
| What the founder types in the demo | `src/data/demo-pitch.json`, then record again |

## The demo is real
"Midnight Tiffin" is a made-up company. Everything the app answers is not made up: the unmodified backend ran its own prompts, limits and arithmetic, and `src/data/demo-answers.json` holds each answer as it came.

- **The model.** No Gemini key was available, so the backend's own OpenAI-compatible fallback was pointed at an open model on this computer (Gemma 4 12B). With Gemini the words will differ. Scores and arithmetic follow the same code.
- **Names.** In the app the Dragons carry the names of real investors. While filming, the page's text shows "Profit Dragon" and so on instead, so the film does not put words into the mouths of real people. `REAL_NAMES=1 node scripts/capture-demo.mjs` films the page as it is. Get those people's permission before publishing that version.
- **Waiting** is shortened and typing is quicker than a person's. Nothing else is changed.
- **Drawn for the film:** the boardroom, the chart beside the calculator and the big score. The chart and the score use only the app's numbers, and `scripts/check-numbers.py` asks the app's calculator again.
