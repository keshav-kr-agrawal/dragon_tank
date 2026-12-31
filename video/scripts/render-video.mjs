// Renders the film scene by scene, then joins the scenes. A scene that already exists is kept, so after a change only
// that scene is rendered again.
//
//   node scripts/render-video.mjs                    4K film, 1080p film, teaser and thumbnail
//   node scripts/render-video.mjs --draft            960 x 540, to check timing and sound
//   node scripts/render-video.mjs --again=demo,hook  render these scenes again
//   node scripts/render-video.mjs --join             only join what is there
import { bundle } from '@remotion/bundler'
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { browserExecutable, webpackOverride } from './studio.mjs'

const flags = process.argv.slice(2)
const flag = (name) => flags.find((f) => f === `--${name}` || f.startsWith(`--${name}=`))
const draft = Boolean(flag('draft'))
const again = flag('again')?.split('=')[1]?.split(',') ?? []
const scale = draft ? 0.5 : 2
const out = path.resolve('output')
const parts = path.join(out, draft ? 'draft-parts' : 'parts')
mkdirSync(parts, { recursive: true })
const timeline = JSON.parse(readFileSync('src/data/timeline.json'))
const BAR = (240 / timeline.bpm) * timeline.fps
let at = 0
const scenes = timeline.scenes.map(({ id, bars }) => { const s = { id, from: at, to: at + Math.round(bars * BAR) }; at = s.to; return s })
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args], { stdio: 'inherit' })
const H264 = ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
const AAC = ['-c:a', 'aac', '-b:a', '320k', '-ar', '48000']

if (!flag('join')) {
  const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), webpackOverride, symlinkPublicDir: true })
  const options = { chromiumOptions: { gl: 'swangle' }, browserExecutable, logLevel: 'error', timeoutInMilliseconds: 240000 }
  const inputProps = { subtitles: !flag('clean'), sound: false }
  const composition = await selectComposition({ serveUrl, id: 'DragonTank', inputProps, ...options })
  for (const { id, from, to } of scenes) {
    const file = path.join(parts, `${id}.mp4`)
    if (existsSync(file) && !again.includes(id)) continue
    const started = Date.now()
    let shown = 0
    await renderMedia({
      composition, serveUrl, inputProps, codec: 'h264', outputLocation: `${file}.part.mp4`, frameRange: [from, to - 1], scale, muted: true, crf: draft ? 24 : 18, x264Preset: draft ? 'veryfast' : 'medium',
      imageFormat: 'jpeg', jpegQuality: draft ? 85 : 96, pixelFormat: 'yuv420p', colorSpace: 'bt709', concurrency: Number(process.env.TABS ?? Math.max(1, Math.floor(os.cpus().length / 2))), overwrite: true,
      onProgress: ({ renderedFrames }) => { if (renderedFrames - shown >= 60) { shown = renderedFrames; console.log(`${id} ${renderedFrames}/${to - from}  ${((Date.now() - started) / renderedFrames / 1000).toFixed(2)} s a frame`) } }, ...options
    })
    renameSync(`${file}.part.mp4`, file)
    console.log(`${id} done in ${Math.round((Date.now() - started) / 1000)} s`)
  }
  if (!draft) {
    const still = await selectComposition({ serveUrl, id: 'Thumbnail', ...options })
    await renderStill({ composition: still, serveUrl, output: path.join(out, 'DragonTank-Thumbnail.png'), imageFormat: 'png', scale: 2, overwrite: true, ...options })
  }
}

// ---------------------------------------------------------------- one film
const list = path.join(parts, 'list.txt')
writeFileSync(list, scenes.map((s) => `file '${s.id}.mp4'`).join('\n'))
const film = path.join(out, draft ? 'draft.mp4' : 'DragonTank-4K.mp4')
ffmpeg('-f', 'concat', '-safe', '0', '-i', list, '-i', 'public/audio/film.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...AAC, '-shortest', '-movflags', '+faststart', '-metadata', 'title=Dragon Tank', film)
rmSync(list)
if (!draft) {
  ffmpeg('-i', film, '-vf', 'scale=1920:1080:flags=lanczos', ...H264, '-crf', '17', '-preset', 'medium', '-c:a', 'copy', '-movflags', '+faststart', path.join(out, 'DragonTank-1080p.mp4'))
}

// ---------------------------------------------------------------- the teaser, cut from the film on the beats of the score
const { cuts } = JSON.parse(readFileSync('src/data/teaser.json'))
const start = Object.fromEntries(scenes.map((s) => [s.id, s.from]))
const pieces = cuts.map(([id, a, b]) => [start[id] + a, start[id] + b])
const video = pieces.map(([a, b], i) => `[0:v]trim=start_frame=${a}:end_frame=${b},setpts=PTS-STARTPTS[v${i}]`).join(';')
ffmpeg('-i', film, '-i', 'public/audio/teaser.wav', '-filter_complex', `${video};${pieces.map((_, i) => `[v${i}]`).join('')}concat=n=${pieces.length}:v=1:a=0${draft ? '' : ',scale=1920:1080:flags=lanczos'}[v]`, '-map', '[v]', '-map', '1:a', ...H264, '-crf', '17', '-preset', draft ? 'veryfast' : 'medium', ...AAC, '-movflags', '+faststart', path.join(out, draft ? 'draft-teaser.mp4' : 'DragonTank-Teaser.mp4'))
console.log('joined')
