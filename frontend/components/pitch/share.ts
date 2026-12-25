import type { Message } from './types'
import { DECISION_LABEL } from './types'

const INK = '#17191E'
const MUTED = '#5C6370'
const CHIP = { in: ['#DDF3E4', '#0B5A2B'], in_if: ['#FDEFC8', '#6B4700'], out: ['#FBE0DE', '#8A1C14'] }
const FACE_ORDER_COLUMNS = 3

const line = (score: number) =>
  score < 30
    ? 'Survived the Dragons. Now going to find proof.'
    : score < 50
      ? 'The Dragons want proof. Fair enough.'
      : score < 70
        ? 'The Dragons are listening. Time to prove it.'
        : 'The Dragons said yes. Time to go sell.'

function toImage(svg: SVGElement, size: number): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGElement
  copy.setAttribute('width', String(size))
  copy.setAttribute('height', String(size))
  copy.removeAttribute('class')
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`
  })
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number) {
  const lines: string[] = []
  let current = ''
  for (const word of text.split(/\s+/)) {
    const next = current ? `${current} ${word}` : word
    if (current && ctx.measureText(next).width > width) {
      lines.push(current)
      current = word
    } else current = next
  }
  lines.push(current)
  if (lines.length > maxLines) {
    lines.length = maxLines
    lines[maxLines - 1] += '…'
  }
  return lines
}

/** Draws a 4:5 picture of the verdict. Shows the Dragons' faces and votes, never their names. */
async function drawCard(name: string, verdict: Message, faces: Record<string, SVGElement>): Promise<Blob> {
  const W = 1080, H = 1350, M = 80
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display') || 'sans-serif'
  const font = (weight: number, size: number) => (ctx.font = `${weight} ${size}px ${family}`)
  // Only the first family: loading the generated fallback fails on devices without Arial, such as most phones
  const first = family.split(',')[0]
  await Promise.all([document.fonts.load(`700 80px ${first}`), document.fonts.load(`500 40px ${first}`)])

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#F5B41C'
  ctx.fillRect(0, 0, W, 18)
  ctx.fillStyle = INK
  font(700, 46)
  ctx.fillText('Dragon Tank', M, 112)

  font(700, 76)
  const title = wrap(ctx, name, W - 2 * M, 2)
  title.forEach((t, i) => ctx.fillText(t, M, 232 + i * 80))
  const top = 232 + (title.length - 1) * 80

  font(700, 270)
  ctx.fillText(String(verdict.score), M - 8, top + 262)
  const scoreWidth = ctx.measureText(String(verdict.score)).width
  font(500, 48)
  ctx.fillText('out of 100', M + scoreWidth + 16, top + 262)
  font(700, 58)
  ctx.fillText(verdict.verdict ?? '', M, top + 350)

  const panelTop = H - 640
  ctx.fillStyle = '#F5F6F8'
  ctx.fillRect(0, panelTop, W, 640)
  const cell = (W - 2 * M) / FACE_ORDER_COLUMNS
  const votes = verdict.votes ?? []
  for (let i = 0; i < votes.length; i++) {
    const vote = votes[i]
    const x = M + (i % FACE_ORDER_COLUMNS) * cell + cell / 2
    const y = panelTop + 34 + Math.floor(i / FACE_ORDER_COLUMNS) * 250
    if (faces[vote.dragon_id]) ctx.drawImage(await toImage(faces[vote.dragon_id], 320), x - 82, y, 164, 164)
    const label = vote.decision === 'in_if' ? 'In, if…' : DECISION_LABEL[vote.decision]
    font(700, 34)
    const w = ctx.measureText(label).width + 44
    ctx.fillStyle = CHIP[vote.decision][0]
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y + 172, w, 52, 14)
    ctx.fill()
    ctx.fillStyle = CHIP[vote.decision][1]
    ctx.textAlign = 'center'
    ctx.fillText(label, x, y + 210)
    ctx.textAlign = 'left'
  }
  ctx.fillStyle = MUTED
  ctx.textAlign = 'center'
  font(500, 36)
  ctx.fillText(line(verdict.score ?? 0), W / 2, H - 58)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no image'))), 'image/png')
  )
}

/** Opens the phone's share sheet, or downloads the picture where sharing is not possible. */
export async function shareVerdict(name: string, verdict: Message, faces: Record<string, SVGElement>) {
  const file = new File([await drawCard(name, verdict, faces)], 'dragon-tank-verdict.png', { type: 'image/png' })
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return // the student closed the share sheet
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
