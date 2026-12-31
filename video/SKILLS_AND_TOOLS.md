# Skills and tools

Everything is free. No account, key, subscription or credit was used.

## Skill
| Name | Source | Used for | Licence |
|---|---|---|---|
| remotion-dev/skills | https://github.com/remotion-dev/skills | Reference for Remotion 4: 3D, transitions, rendering, media | Remotion Licence (`LICENSE.md` in that repository). Read only, nothing copied |

Its files were read as text. No script from it was run.

## Tools
| Tool | Version | Used for | Licence | Source |
|---|---|---|---|---|
| Remotion | 4.0.553 | Composition and rendering | **Remotion Licence**, see below | https://remotion.dev |
| React | 19.3.1 | Components | MIT | https://react.dev |
| three.js | 0.188.0 | The boardroom | MIT | https://threejs.org |
| TypeScript | 5.9.3 | Types | Apache 2.0 | https://typescriptlang.org |
| Playwright + Chromium | 1.63 | Filming the app | Apache 2.0, BSD | https://playwright.dev |
| Kokoro-82M (kokoro-onnx) | 1.0 | Narration, on this computer | Apache 2.0 (code MIT) | https://huggingface.co/hexgrad/Kokoro-82M |
| Gemma 4 12B (llama-cpp-python) | Q4_0 | Stands in for Gemini while the session is recorded | Apache 2.0 (code MIT) | https://huggingface.co/google |
| FluidSynth + FluidR3 GM | 2.x | Strings, piano, drums | LGPL 2.1, soundfont MIT | https://fluidsynth.org |
| numpy, scipy, soundfile, mido, pyloudnorm, pillow | | Sound design, mix, relief of the faces | BSD / MIT / HPND | https://pypi.org |
| Whisper base.en (sherpa-onnx) | | Listens to the narration to catch wrong words | MIT, Apache 2.0 | https://github.com/k2-fsa/sherpa-onnx |
| FFmpeg | 6.1 | Encoding and measuring | LGPL / GPL | https://ffmpeg.org |

## Remotion's licence
Free for individuals, non-profits, evaluation and companies of up to three people. A larger for-profit company needs a paid company licence before it uses Remotion: https://remotion.dev/license. Check this if such a company will keep rendering this project.

## Considered, not used
- **Paid voice services** (ElevenLabs and others): the brief asks for free and local tools.
- **HyperFrames, AI video or image generators:** the app's own drawings carry the film.
- **React Three Fiber:** plain three.js draws one exact picture per frame with one package less.
