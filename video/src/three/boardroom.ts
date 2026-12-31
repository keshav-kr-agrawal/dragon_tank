import * as THREE from 'three'

/**
 * The boardroom. Everything on screen follows from one `Shot`, so a frame always renders the same way.
 * The six Dragons are the app's own drawings, swollen into relief by scripts/sculpt-dragons.py.
 */
export const DRAGONS = ['roaster', 'marketing', 'tech', 'operator', 'strategist', 'd2c'] as const
export type DragonId = (typeof DRAGONS)[number]
type Six = [number, number, number, number, number, number]

export interface Shot {
  camera: [number, number, number]
  target: [number, number, number]
  fov: number
  /** The brass lamp on the table, 0 to 1 */
  lamp: number
  /** The painting on the wall behind them */
  painting: number
  /** Cold light on the edges */
  rim: number
  /** A soft light on each face */
  key: Six
  /** How far each pair of eyes is open */
  eyes: Six
  /** How strongly the eyes glow by themselves */
  glow: number
  /** Degrees each head turns, and leans toward us in metres */
  turn: Six
  lean: Six
  /** 0 = hard faces, 1 = pleased faces */
  pleased: Six
}

/** Where each Dragon sits, from left to right */
const SEATS: { id: DragonId; x: number; z: number; ry: number }[] = [
  { id: 'operator', x: -3.05, z: -1.15, ry: 24 },
  { id: 'tech', x: -1.9, z: -1.65, ry: 13 },
  { id: 'roaster', x: -0.68, z: -1.95, ry: 4 },
  { id: 'strategist', x: 0.68, z: -1.95, ry: -4 },
  { id: 'marketing', x: 1.9, z: -1.65, ry: -13 },
  { id: 'd2c', x: 3.05, z: -1.15, ry: -24 }
]
export const seatOf = (id: DragonId) => SEATS.find((s) => s.id === id)!
export const seatIndex = (id: DragonId) => SEATS.findIndex((s) => s.id === id)
export const SEAT_ORDER = SEATS.map((s) => s.id)
export const HEAD_Y = 1.02
const HEAD = 1.12 // metres across the 128 units of a drawing

const load = (loader: THREE.TextureLoader, url: string, colour = false) =>
  loader.loadAsync(url).then((t) => {
    t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.anisotropy = 4
    return t
  })

/** A plane pushed out by a height picture */
async function relief(url: string, size: number, depth: number, cells: number) {
  const image = await new THREE.ImageLoader().loadAsync(url)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, 0, 0, 512, 512)
  const pixels = context.getImageData(0, 0, 512, 512).data
  const geometry = new THREE.PlaneGeometry(size, size, cells, cells)
  const position = geometry.attributes.position as THREE.BufferAttribute
  const uv = geometry.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < position.count; i++) {
    const x = Math.min(511, Math.round(uv.getX(i) * 511))
    const y = Math.min(511, Math.round((1 - uv.getY(i)) * 511))
    position.setZ(i, (pixels[(y * 512 + x) * 4] / 255) * depth)
  }
  geometry.computeBoundingSphere()
  return geometry
}

const canvasTexture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, colour = true) => {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace
  texture.anisotropy = 4
  return texture
}

/** The same "random" numbers on every machine */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

const glowTexture = () =>
  canvasTexture(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    for (let i = 0; i <= 16; i++) g.addColorStop(i / 16, `rgba(255,255,255,${Math.pow(1 - i / 16, 2.6)})`)
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
  })

const woodTexture = () =>
  canvasTexture(2048, 1024, (c) => {
    const random = seeded(7)
    c.fillStyle = '#2b1409'
    c.fillRect(0, 0, 2048, 1024)
    for (let i = 0; i < 2600; i++) {
      const y = random() * 1024
      const x = random() * 2048
      const length = 200 + random() * 1100
      c.strokeStyle = random() > 0.5 ? `rgba(98,48,20,${0.05 + random() * 0.16})` : `rgba(8,3,1,${0.05 + random() * 0.2})`
      c.lineWidth = 0.6 + random() * 2.6
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(x + length * 0.3, y + random() * 9 - 4, x + length * 0.6, y + random() * 9 - 4, x + length, y + random() * 7 - 3)
      c.stroke()
    }
  })

/** An abstract painting in the colours of the picture the repository already has */
const paintingTexture = () =>
  canvasTexture(1024, 1024, (c) => {
    const random = seeded(21)
    const base = c.createLinearGradient(0, 0, 1024, 700)
    base.addColorStop(0, '#2a1d14')
    base.addColorStop(0.45, '#6b3113')
    base.addColorStop(1, '#c65a1c')
    c.fillStyle = base
    c.fillRect(0, 0, 1024, 1024)
    // Dry strokes of a wide brush, mostly downward
    const inks = ['#d9661f', '#8c3a12', '#1b1410', '#f08a35', '#4a2a18', '#b3490f']
    c.lineCap = 'round'
    for (let i = 0; i < 1500; i++) {
      const x = random() * 1024
      const y = random() * 1024
      const length = 40 + random() * 240
      const lean = random() * 60 - 30
      c.strokeStyle = inks[Math.floor(random() * inks.length)]
      for (let hair = 0; hair < 7; hair++) {
        c.globalAlpha = 0.03 + random() * 0.13
        c.lineWidth = 1 + random() * 5
        const dx = x + hair * 5 + random() * 4
        c.beginPath()
        c.moveTo(dx, y)
        c.quadraticCurveTo(dx + lean * 0.3, y + length * 0.5, dx + lean, y + length * (0.8 + random() * 0.4))
        c.stroke()
      }
    }
    c.globalAlpha = 0.82
    c.fillStyle = '#14100d'
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(430, 0)
    for (let y = 0; y <= 1024; y += 7) c.lineTo(430 + Math.sin(y / 90) * 80 + Math.sin(y / 23) * 14 + random() * 26 - y * 0.24, y)
    c.lineTo(0, 1024)
    c.fill()
    // It hangs far behind the faces, so the lens never holds it sharp
    c.globalAlpha = 1
    c.filter = 'blur(13px)'
    c.drawImage(c.canvas, 0, 0)
  })

export class Boardroom {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private eye = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 60)
  private mirrorEye = new THREE.PerspectiveCamera()
  private mirrorTarget: THREE.WebGLRenderTarget
  private mirrorMatrix = { value: new THREE.Matrix4() }
  private table!: THREE.Mesh
  private seats: {
    head: THREE.Group
    faces: THREE.Mesh[]
    eyes: THREE.Mesh[]
    halo: THREE.Sprite[]
    key: THREE.SpotLight
    base: { x: number; z: number; ry: number }
  }[] = []
  private lampLight = new THREE.PointLight('#ffb257', 0, 14, 1.7)
  private lampDown = new THREE.SpotLight('#ffbe6a', 0, 6, 1.05, 0.9, 1.4)
  private lampGlow: THREE.Sprite[] = []
  private bulb = new THREE.MeshBasicMaterial({ color: '#ffd9a0' })
  private shade!: THREE.MeshStandardMaterial
  private rims = [new THREE.DirectionalLight('#7f9cc4', 0), new THREE.DirectionalLight('#ff9a4d', 0)]
  private painting!: THREE.MeshBasicMaterial
  private wash!: THREE.MeshBasicMaterial

  constructor(canvas: HTMLCanvasElement, width: number, height: number) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(width, height, false)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.scene.background = new THREE.Color('#060506')
    this.eye.aspect = width / height
    // Half size is plenty: a polished table never gives a sharp mirror
    this.mirrorTarget = new THREE.WebGLRenderTarget(Math.round(width / 3), Math.round(height / 3), { type: THREE.HalfFloatType })
  }

  async load(url: (path: string) => string) {
    const loader = new THREE.TextureLoader()
    const spot = glowTexture()
    const [suitGeometry, suitColour, suitNormal] = await Promise.all([
      relief(url('dragons/suit-height.png'), HEAD * (240 / 128), 0.3, 90),
      load(loader, url('dragons/suit-colour.webp'), true),
      load(loader, url('dragons/suit-normal.webp'))
    ])
    const suit = new THREE.MeshStandardMaterial({ map: suitColour, normalMap: suitNormal, roughness: 0.78, transparent: true, alphaTest: 0.35 })
    const chairMaterial = new THREE.MeshStandardMaterial({ color: '#2a1410', roughness: 0.42, metalness: 0.05 })
    const chair = new THREE.ExtrudeGeometry(roundedShape(0.98, 1.5, 0.26), { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4 })

    const loaded = await Promise.all(SEATS.map(async ({ id }) => Promise.all((['hard', 'pleased'] as const).map(async (mood) => ({
      geometry: await relief(url(`dragons/${id}-${mood}-height.png`), HEAD, 0.31, 200),
      colour: await load(loader, url(`dragons/${id}-${mood}-colour.webp`), true),
      normal: await load(loader, url(`dragons/${id}-${mood}-normal.webp`)),
      eye: await load(loader, url(`dragons/${id}-${mood}-eye.webp`), true)
    })))))

    SEATS.forEach((seat, i) => {
      const group = new THREE.Group()
      group.position.set(seat.x, 0, seat.z)
      group.rotation.y = THREE.MathUtils.degToRad(seat.ry)
      this.scene.add(group)

      const back = new THREE.Mesh(chair, chairMaterial)
      back.position.set(0, 0.1, -0.46)
      group.add(back)

      const body = new THREE.Mesh(suitGeometry, suit)
      // Both drawings share one centre line and one scale
      body.position.set(0, HEAD_Y - (HEAD / 128) * 140 + 0.02, -0.26)
      body.castShadow = false
      group.add(body)

      const head = new THREE.Group()
      head.position.set(0, HEAD_Y, 0)
      group.add(head)
      const faces: THREE.Mesh[] = []
      const eyes: THREE.Mesh[] = []
      loaded[i].forEach((mood) => {
        const face = new THREE.Mesh(mood.geometry, new THREE.MeshStandardMaterial({
          map: mood.colour, normalMap: mood.normal, normalScale: new THREE.Vector2(1.15, 1.15), roughness: 0.4, metalness: 0.04, alphaTest: 0.4, transparent: true
        }))
        face.castShadow = true
        head.add(face)
        faces.push(face)
        // The drawing blinks around the middle of its eyes, 55 units down
        const plane = new THREE.PlaneGeometry(HEAD, HEAD)
        const centre = HEAD / 2 - ((55 + 4) / 128) * HEAD
        plane.translate(0, -centre, 0)
        const open = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: mood.eye, transparent: true, depthWrite: false }))
        open.position.set(0, centre, 0.24)
        open.renderOrder = 3
        head.add(open)
        eyes.push(open)
      })
      const halo = [-1, 1].map((side) => {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: spot, color: '#ffcf8a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }))
        sprite.position.set((side * 17 * HEAD) / 128, HEAD / 2 - (60 / 128) * HEAD, 0.3)
        sprite.scale.setScalar(0.62)
        sprite.renderOrder = 4
        head.add(sprite)
        return sprite
      })
      const key = new THREE.SpotLight('#ffe2bd', 0, 7, 0.3, 0.85, 1.2)
      key.position.set(seat.x * 0.7 - 1.5, 2.7, seat.z + 2.1)
      key.target.position.set(seat.x, 0.86, seat.z)
      this.scene.add(key, key.target)
      this.seats.push({ head, faces, eyes, halo, key, base: seat })
    })

    this.buildRoom(spot)
    await this.renderer.compileAsync(this.scene, this.eye)
  }

  private buildRoom(spot: THREE.Texture) {
    // Table: a wide board with a rounded far edge, so all six sit around it
    const outline = new THREE.Shape()
    outline.moveTo(-3.6, 3.4)
    outline.lineTo(-2.85, -0.35)
    outline.quadraticCurveTo(0, -1.65, 2.85, -0.35)
    outline.lineTo(3.6, 3.4)
    outline.lineTo(-3.6, 3.4)
    const top = new THREE.ShapeGeometry(outline, 40)
    top.rotateX(Math.PI / 2)
    // rotateX mirrors the winding, so turn the faces back up
    const index = top.index!
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i)
      index.setX(i, index.getX(i + 1))
      index.setX(i + 1, a)
    }
    const flat = top.attributes.position as THREE.BufferAttribute
    const uv = top.attributes.uv as THREE.BufferAttribute
    const normal = top.attributes.normal as THREE.BufferAttribute
    for (let i = 0; i < flat.count; i++) {
      uv.setXY(i, flat.getX(i) / 7.2 + 0.5, flat.getZ(i) / 5.2 + 0.4)
      normal.setXYZ(i, 0, 1, 0)
    }
    const polished = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.36, metalness: 0.0 })
    polished.onBeforeCompile = (shader) => {
      shader.uniforms.mirror = { value: this.mirrorTarget.texture }
      shader.uniforms.mirrorMatrix = this.mirrorMatrix
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 mirrorMatrix;\nvarying vec4 vMirror;\nvarying vec3 vSpot;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;\nvMirror = mirrorMatrix * vec4(position, 1.0);')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D mirror;\nvarying vec4 vMirror;\nvarying vec3 vSpot;')
        .replace('#include <opaque_fragment>', `
          vec2 at = vMirror.xy / vMirror.w;
          // Long, soft and mostly vertical, as on lacquer. The grain breaks it up a little.
          float grain = diffuseColor.r * 9.0;
          at.x += (grain - 0.6) * 0.0016;
          vec3 seen = vec3(0.0);
          float weight = 0.0;
          for (int i = -6; i <= 6; i++) {
            float f = float(i);
            float w = exp(-f * f / 15.0);
            seen += (texture2D(mirror, at + vec2(0.0016, f * 0.0052)).rgb + texture2D(mirror, at + vec2(-0.0016, f * 0.0052 + 0.0026)).rgb) * w;
            weight += 2.0 * w;
          }
          float grazing = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.4);
          outgoingLight += seen / weight * (0.10 + 0.62 * grazing) * (0.8 + 0.25 * grain);
          #include <opaque_fragment>`)
    }
    this.table = new THREE.Mesh(top, polished)
    this.table.receiveShadow = true
    this.scene.add(this.table)

    // Lamp. Stands to one side of the middle, so no face hides behind it.
    const brass = new THREE.MeshStandardMaterial({ color: '#b98a3e', roughness: 0.26, metalness: 0.92, emissive: '#3a2408', emissiveIntensity: 0.6 })
    this.shade = new THREE.MeshStandardMaterial({ color: '#c99a4a', roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide, emissive: '#5a3208', emissiveIntensity: 0 })
    const lamp = new THREE.Group()
    lamp.position.set(0, 0, -0.62)
    const turned = (points: [number, number][], material: THREE.Material, segments = 48) => {
      const mesh = new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments), material)
      lamp.add(mesh)
      return mesh
    }
    turned([[0, 0.0], [0.15, 0.0], [0.155, 0.014], [0.12, 0.03], [0.05, 0.045], [0.03, 0.07], [0.018, 0.1], [0.016, 0.18], [0.028, 0.2], [0.016, 0.22], [0.014, 0.4]], brass)
    turned([[0.232, 0.33], [0.222, 0.35], [0.19, 0.39], [0.13, 0.425], [0.06, 0.442], [0.012, 0.447], [0.012, 0.47], [0.0, 0.478]], this.shade)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 24, 16), this.bulb)
    bulb.position.y = 0.345
    bulb.scale.y = 0.75
    lamp.add(bulb)
    for (const [size, y] of [[0.75, 0.335], [2.6, 0.3]] as const) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: spot, color: size > 1 ? '#ff9a3c' : '#ffd49a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }))
      glow.scale.set(size * 1.25, size * 0.72, 1)
      glow.position.set(0, y, size > 1 ? -0.02 : 0.05)
      glow.renderOrder = 5
      lamp.add(glow)
      this.lampGlow.push(glow)
    }
    this.scene.add(lamp)
    this.lampLight.position.set(0, 0.32, -0.5)
    this.lampDown.position.set(0, 0.42, -0.62)
    this.lampDown.target.position.set(0, 0, -0.6)
    this.scene.add(this.lampLight, this.lampDown, this.lampDown.target)

    // The wall and the painting on it
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 9), new THREE.MeshStandardMaterial({ color: '#1a1614', roughness: 0.95 }))
    wall.position.set(0, 2.6, -4.6)
    this.scene.add(wall)
    this.painting = new THREE.MeshBasicMaterial({ map: paintingTexture() })
    const art = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.7), this.painting)
    art.position.set(0.3, 2.05, -4.5)
    this.scene.add(art)
    this.wash = new THREE.MeshBasicMaterial({ map: spot, color: '#8a4a1e', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
    const wash = new THREE.Mesh(new THREE.PlaneGeometry(13, 8), this.wash)
    wash.position.set(0.3, 2.0, -4.4)
    this.scene.add(wash)

    this.rims[0].position.set(-5, 4.5, -4.2)
    this.rims[1].position.set(5, 3.4, -4.4)
    this.scene.add(...this.rims)
  }

  render(shot: Shot) {
    this.eye.position.set(...shot.camera)
    this.eye.fov = shot.fov
    this.eye.lookAt(...shot.target)
    this.eye.updateProjectionMatrix()
    this.eye.updateMatrixWorld()

    this.lampLight.intensity = shot.lamp * 5.2
    this.lampDown.intensity = shot.lamp * 26
    this.bulb.color.set('#ffd9a0').multiplyScalar(0.02 + shot.lamp * 2.4)
    this.shade.emissiveIntensity = shot.lamp * 0.9
    ;(this.lampGlow[0].material as THREE.SpriteMaterial).opacity = shot.lamp * 0.75
    ;(this.lampGlow[1].material as THREE.SpriteMaterial).opacity = shot.lamp * 0.22
    this.painting.color.setScalar(shot.painting * 0.5)
    this.wash.opacity = shot.painting * 0.35
    this.rims[0].intensity = shot.rim * 2.4
    this.rims[1].intensity = shot.rim * 2.8

    this.seats.forEach((seat, i) => {
      seat.head.rotation.y = THREE.MathUtils.degToRad(shot.turn[i])
      seat.head.position.z = shot.lean[i]
      seat.head.rotation.x = shot.lean[i] * 0.22
      seat.key.intensity = shot.key[i] * 30
      const pleased = shot.pleased[i] > 0.5 ? 1 : 0
      seat.faces.forEach((f, m) => (f.visible = m === pleased))
      seat.eyes.forEach((e, m) => {
        e.visible = m === pleased && shot.eyes[i] > 0.02
        e.scale.y = Math.max(0.02, shot.eyes[i])
        // In the dark the eyes are the only thing that shines. In the light they are just eyes.
        ;(e.material as THREE.MeshBasicMaterial).color.set('#ffe9c4').multiplyScalar(0.12 + 0.95 * Math.min(1.5, shot.glow + shot.key[i] * 0.55 + shot.lamp * 0.28))
      })
      seat.halo.forEach((h) => ((h.material as THREE.SpriteMaterial).opacity = shot.glow * shot.eyes[i] * 0.3))
    })

    // What the table sees: the same room from below
    this.table.visible = false
    this.mirrorEye.projectionMatrix.copy(this.eye.projectionMatrix)
    const p = this.eye.position
    const [tx, ty, tz] = shot.target
    this.mirrorEye.position.set(p.x, -p.y, p.z)
    this.mirrorEye.up.set(0, 1, 0)
    this.mirrorEye.lookAt(tx, -ty, tz)
    this.mirrorEye.updateMatrixWorld()
    this.mirrorEye.projectionMatrixInverse.copy(this.mirrorEye.projectionMatrix).invert()
    // A point on the table lands on the same place in both pictures
    this.mirrorMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(this.mirrorEye.projectionMatrix)
      .multiply(this.mirrorEye.matrixWorldInverse)
    const { toneMapping } = this.renderer
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.setRenderTarget(this.mirrorTarget)
    this.renderer.clear()
    this.renderer.render(this.scene, this.mirrorEye)
    this.renderer.setRenderTarget(null)
    this.renderer.toneMapping = toneMapping
    this.table.visible = true
    this.renderer.render(this.scene, this.eye)
    // Wait until the picture is really there before the frame is taken
    this.renderer.getContext().finish()
  }

  dispose() {
    this.mirrorTarget.dispose()
    this.renderer.dispose()
  }
}

function roundedShape(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  const x = -w / 2
  s.moveTo(x, 0)
  s.lineTo(x, h - r)
  s.quadraticCurveTo(x, h, x + r, h)
  s.lineTo(-x - r, h)
  s.quadraticCurveTo(-x, h, -x, h - r)
  s.lineTo(-x, 0)
  s.closePath()
  return s
}

const all = (n: number): Six => [n, n, n, n, n, n]
export const BASE_SHOT: Shot = {
  camera: [0, 1.05, 4.4], target: [0, 0.72, -1.6], fov: 30, lamp: 1, painting: 1, rim: 1,
  key: all(0.5), eyes: all(1), glow: 0.2, turn: all(0), lean: all(0), pleased: all(0)
}
/** Six values, one for each seat from left to right */
export const six = (value: (i: number) => number) => [0, 1, 2, 3, 4, 5].map(value) as Six
