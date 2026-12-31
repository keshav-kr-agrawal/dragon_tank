// Renders the film in short pieces, then joins them. A piece that already exists is kept, so after a change only that
// scene is rendered again.
//
//   node scripts/render-video.mjs                    4K film, 1080p film, teaser and thumbnail
//   node scripts/render-video.mjs --hd               the 1080p film and the teaser, drawn at that size
//   node scripts/render-video.mjs --draft            960 x 540, to check timing and sound
//   node scripts/render-video.mjs --again=demo,hook  render these scenes again
//   node scripts/render-video.mjs --only=hook        render these scenes and stop
//   node scripts/render-video.mjs --join             only join what is there
import { bundle } from '@remotion/bundler'
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { browserExecutable, webpackOverride } from './studio.mjs'

const flags = process.argv.slice(2)
const flag = (name) => flags.find((f) => f === `--${name}` || f.startsWith(`--${name}=`))
const draft = Boolean(flag('draft'))
const hd = Boolean(flag('hd')) // straight to 1920 x 1080, about three times as quick
const quick = draft || hd
const again = flag('again')?.split('=')[1]?.split(',') ?? []
const only = flag('only')?.split('=')[1]?.split(',')
const scale = draft ? 0.5 : hd ? 1 : 2
const out = path.resolve('output')
const parts = path.join(out, draft ? 'draft-parts' : hd ? 'hd-parts' : 'parts')
mkdirSync(parts, { recursive: true })
const timeline = JSON.parse(readFileSync('src/data/timeline.json'))
const BAR = (240 / timeline.bpm) * timeline.fps
let at = 0
const scenes = timeline.scenes.map(({ id, bars }) => { const s = { id, from: at, to: at + Math.round(bars * BAR) }; at = s.to; return s })
const PIECE = 60 // frames
const pieces = scenes.flatMap(({ id, from, to }) => {
  const list = []
  for (let a = from; a < to; a += PIECE) list.push({ id, from: a, to: Math.min(to, a + PIECE), file: path.join(parts, `${id}-${String(a - from).padStart(4, '0')}.mp4`) })
  return list
})
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args], { stdio: 'inherit' })
const H264 = ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
const AAC = ['-c:a', 'aac', '-b:a', '320k', '-ar', '48000']

if (!flag('join')) {
  const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), webpackOverride, symlinkPublicDir: true })
  const options = { chromiumOptions: { gl: 'swangle' }, browserExecutable, logLevel: 'error', timeoutInMilliseconds: 240000 }
  const inputProps = { subtitles: !flag('clean'), sound: false }
  const composition = await selectComposition({ serveUrl, id: 'DragonTank', inputProps, ...options })
  // One browser draws all its 3D on a single processor core, however many tabs it has. So several browsers work side by
  // side, each on its own short piece of the film.
  const jobs = pieces.filter((p) => (!only || only.includes(p.id)) && (again.includes(p.id) || !existsSync(p.file)))
  const total = jobs.reduce((sum, p) => sum + p.to - p.from, 0)
  const started = Date.now()
  let done = 0
  const work = async () => {
    const browser = await openBrowser('chrome', options)
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const part = job.file.replace('.mp4', '.unfinished.mp4')
      await renderMedia({
        composition, serveUrl, inputProps, codec: 'h264', outputLocation: part, frameRange: [job.from, job.to - 1], scale, muted: true, crf: draft ? 24 : hd ? 16 : 18, x264Preset: draft ? 'veryfast' : 'medium',
        imageFormat: 'jpeg', jpegQuality: draft ? 85 : 96, pixelFormat: 'yuv420p', colorSpace: 'bt709', concurrency: 1, overwrite: true, puppeteerInstance: browser, ...options
      })
      renameSync(part, job.file)
      done += job.to - job.from
      console.log(`${job.id} ${job.from}-${job.to}  ${done}/${total} frames  ${((Date.now() - started) / done / 1000).toFixed(2)} s a frame`)
    }
    await browser.close({ silent: true })
  }
  await Promise.all(Array.from({ length: Number(process.env.BROWSERS ?? os.cpus().length) }, work))
  if (only) process.exit()
  if (!draft) {
    const still = await selectComposition({ serveUrl, id: 'Thumbnail', ...options })
    await renderStill({ composition: still, serveUrl, output: path.join(out, 'DragonTank-Thumbnail.png'), imageFormat: 'png', scale: 2, overwrite: true, ...options })
  }
}

// ---------------------------------------------------------------- one film
const list = path.join(parts, 'list.txt')
writeFileSync(list, pieces.map((p) => `file '${path.basename(p.file)}'`).join('\n'))
const film = path.join(out, draft ? 'draft.mp4' : hd ? 'DragonTank-1080p.mp4' : 'DragonTank-4K.mp4')
ffmpeg('-f', 'concat', '-safe', '0', '-i', list, '-i', 'public/audio/film.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...AAC, '-shortest', '-movflags', '+faststart', '-metadata', 'title=Dragon Tank', film)
rmSync(list)
if (!quick) {
  ffmpeg('-i', film, '-vf', 'scale=1920:1080:flags=lanczos', ...H264, '-crf', '17', '-preset', 'medium', '-c:a', 'copy', '-movflags', '+faststart', path.join(out, 'DragonTank-1080p.mp4'))
}

// ---------------------------------------------------------------- the teaser, cut from the film on the beats of the score
const { cuts } = JSON.parse(readFileSync('src/data/teaser.json'))
const start = Object.fromEntries(scenes.map((s) => [s.id, s.from]))
const cutsAt = cuts.map(([id, a, b]) => [start[id] + a, start[id] + b])
const video = cutsAt.map(([a, b], i) => `[0:v]trim=start_frame=${a}:end_frame=${b},setpts=PTS-STARTPTS[v${i}]`).join(';')
ffmpeg('-i', film, '-i', 'public/audio/teaser.wav', '-filter_complex', `${video};${cutsAt.map((_, i) => `[v${i}]`).join('')}concat=n=${cutsAt.length}:v=1:a=0${quick ? '' : ',scale=1920:1080:flags=lanczos'}[v]`, '-map', '[v]', '-map', '1:a', ...H264, '-crf', '17', '-preset', draft ? 'veryfast' : 'medium', ...AAC, '-movflags', '+faststart', path.join(out, draft ? 'draft-teaser.mp4' : 'DragonTank-Teaser.mp4'))
console.log('joined')
