import * as THREE from 'three'
import { canvasTexture } from './roomMaterials'
import { createRandom } from './textures'

// Shapes, cloth, skin and hair for the wax figure, all made in code

export type Point = [number, number, number]

// Sweeps an oval along a path, changing size as it goes: [half width, half depth] at each point.
// `opening` leaves the front open by that angle either side, as on an unbuttoned robe, and
// `folds` ripples the surface. Texture coordinates are in metres, so cloth patterns keep their size.
export function sweep(points: Point[], radii: [number, number][], options: {
  opening?: (t: number) => number
  folds?: (angle: number, t: number) => number
  caps?: boolean
  around?: number
  along?: number
} = {}) {
  const { opening, folds, caps = !opening, around = 48, along = 64 } = options
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.4)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const length = path.getLength()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  const front = new THREE.Vector3()
  const forward = new THREE.Vector3(0, 0, 1)
  const upward = new THREE.Vector3(0, 1, 0)

  // the size at `t`, following the points' own spacing along the path
  const sizeAt = (t: number) => {
    const scaled = t * (radii.length - 1)
    const i = Math.min(Math.floor(scaled), radii.length - 2)
    const f = scaled - i
    return [
      radii[i][0] + (radii[i + 1][0] - radii[i][0]) * f,
      radii[i][1] + (radii[i + 1][1] - radii[i][1]) * f,
    ]
  }

  for (let j = 0; j <= along; j++) {
    const t = j / along
    const center = path.getPoint(t)
    path.getTangent(t, tangent)
    // a path heading forwards, like a boot, takes its "front" from above instead
    const reference = Math.abs(tangent.z) > 0.85 ? upward : forward
    side.crossVectors(tangent, reference).normalize()
    front.crossVectors(side, tangent).normalize()
    const [a, b] = sizeAt(t)
    const gap = opening ? opening(t) : 0
    for (let i = 0; i <= around; i++) {
      const angle = gap + (i / around) * (Math.PI * 2 - gap * 2)
      const ripple = 1 + (folds ? folds(angle, t) : 0)
      positions.push(
        center.x + side.x * Math.sin(angle) * a * ripple + front.x * Math.cos(angle) * b * ripple,
        center.y + side.y * Math.sin(angle) * a * ripple + front.y * Math.cos(angle) * b * ripple,
        center.z + side.z * Math.sin(angle) * a * ripple + front.z * Math.cos(angle) * b * ripple,
      )
      uvs.push(angle * ((a + b) / 2), t * length)
    }
  }
  const row = around + 1
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * row + i
      indices.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    }
  }
  if (caps) {
    for (const [ring, flip] of [[0, true], [along, false]] as const) {
      const center = path.getPoint(ring / along)
      const middle = positions.length / 3
      positions.push(center.x, center.y, center.z)
      uvs.push(0, 0)
      for (let i = 0; i < around; i++) {
        const a = ring * row + i
        if (flip) indices.push(middle, a + 1, a)
        else indices.push(middle, a, a + 1)
      }
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// half the head's width, height and depth
const HEAD = { x: 0.079, y: 0.116, z: 0.099 }

const bump = (value: number, spread: number) => Math.exp(-(value * value) / spread)
const smooth = THREE.MathUtils.smoothstep

// Moves a point on a plain ball to where it lies on a head: jaw and chin, brow, eye sockets,
// nose, lips and cheekbones. `swell` lifts it off the skin, for hair.
export function headPoint(direction: THREE.Vector3, swell = 1, target = new THREE.Vector3()) {
  let { x, z } = direction
  const { y } = direction
  const low = smooth(-y, 0, 1)
  x *= 1 - 0.25 * low
  if (z < 0) z *= 1 - 0.34 * low
  // a broad, square jaw
  x *= 1 + 0.13 * bump(y + 0.6, 0.045)
  x *= 1 + 0.04 * bump(y + 0.1, 0.03)
  if (direction.z > 0) {
    const forward = direction.z
    z += 0.13 * bump(x, 0.07) * bump(y + 0.83, 0.022) * forward
    z += 0.06 * bump(y - 0.19, 0.007) * bump(x, 0.42)
    z -= 0.075 * bump(Math.abs(x) - 0.36, 0.022) * bump(y - 0.05, 0.01)
    z += 0.045 * bump(Math.abs(x) - 0.55, 0.035) * bump(y + 0.13, 0.025)
    // the nose: a ridge that grows from the brow down to the tip, wider at the nostrils
    const ridge = smooth(-y, -0.12, 0.23) * (1 - smooth(-y, 0.25, 0.35))
    z += 0.23 * ridge * bump(x, 0.0065 + 0.009 * smooth(-y, 0.1, 0.24))
    z += 0.07 * bump(Math.abs(x) - 0.12, 0.003) * bump(y + 0.24, 0.0025)
    // lips, with the line between them
    z += 0.05 * bump(x, 0.035) * bump(y + 0.465, 0.0014)
    z += 0.06 * bump(x, 0.03) * bump(y + 0.56, 0.0018)
    z -= 0.035 * bump(x, 0.05) * bump(y + 0.51, 0.0006)
  }
  return target.set(x * HEAD.x * swell, y * HEAD.y * swell, z * HEAD.z * swell)
}

export function createHeadGeometry() {
  const geometry = new THREE.SphereGeometry(1, 160, 128)
  const positions = geometry.attributes.position
  const point = new THREE.Vector3()
  for (let i = 0; i < positions.count; i++) {
    headPoint(point.fromBufferAttribute(positions, i).normalize().clone(), 1, point)
    positions.setXYZ(i, point.x, point.y, point.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

// the lowest height (from -1 to 1) at which hair grows, for a direction from the head's middle
function hairline(x: number, z: number) {
  const side = Math.abs(x)
  // high over the forehead, a little higher at the temples where it recedes
  const front = 0.7 + 0.04 * bump(side - 0.45, 0.02) - 0.42 * smooth(side, 0.62, 0.92)
  const behind = THREE.MathUtils.lerp(0.0, -0.52, smooth(-z, 0.12, 0.55))
  const line = THREE.MathUtils.lerp(behind, front, smooth(z, 0.3, 0.62))
  // sideburns reaching down in front of the ear
  return line - 0.26 * bump(z - 0.3, 0.006) * smooth(side, 0.8, 0.92)
}

// Where the features of the actor's portrait lie, as fractions of the picture: the face's middle,
// the height of the eyes, and how many picture-widths and heights make one metre of head.
export type FaceMap = { middle: number; eyes: number; acrossPerMetre: number; downPerMetre: number }

export const PORTRAITS: Record<string, FaceMap> = {
  // TMDB's portrait of Leonardo DiCaprio, measured from the picture
  'wo2hJpn04vbtmh0B9utCFdsQhxM.jpg': { middle: 0.502, eyes: 0.412, acrossPerMetre: 4.42, downPerMetre: 2.74 },
}

const SKIN = [178, 128, 106]
const SCALP = [62, 42, 28]

// Paints the head: the portrait laid over the front of the face, blending into plain skin at the
// sides and into the colour of the hair on the scalp.
export function paintHead(ctx: CanvasRenderingContext2D, portrait: HTMLImageElement | null, map: FaceMap | undefined) {
  const size = ctx.canvas.width
  const out = ctx.createImageData(size, size)
  let source: ImageData | null = null
  let skin = SKIN
  if (portrait && map) {
    const canvas = document.createElement('canvas')
    canvas.width = portrait.naturalWidth
    canvas.height = portrait.naturalHeight
    const reader = canvas.getContext('2d', { willReadFrequently: true })!
    reader.drawImage(portrait, 0, 0)
    source = reader.getImageData(0, 0, canvas.width, canvas.height)
    // the plain skin takes its colour from the forehead and cheek of the portrait
    skin = [0, 1, 2].map((channel) => {
      let total = 0
      let count = 0
      for (const [u, v] of [[0.5, 0.28], [0.34, 0.49], [0.66, 0.49], [0.42, 0.26], [0.58, 0.26]]) {
        const x = Math.floor(u * source!.width)
        const y = Math.floor(v * source!.height)
        for (let dx = -6; dx <= 6; dx += 3) {
          for (let dy = -6; dy <= 6; dy += 3) {
            total += source!.data[((y + dy) * source!.width + x + dx) * 4 + channel]
            count++
          }
        }
      }
      return total / count
    })
  }

  const random = createRandom(83)
  const direction = new THREE.Vector3()
  const point = new THREE.Vector3()
  for (let py = 0; py < size; py++) {
    // the same layout of the picture as three.js's sphere uses
    const theta = ((py + 0.5) / size) * Math.PI
    for (let px = 0; px < size; px++) {
      const phi = ((px + 0.5) / size) * Math.PI * 2
      direction.set(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta))
      const grain = (random() - 0.5) * 9
      let r = skin[0] + grain
      let g = skin[1] + grain
      let b = skin[2] + grain

      if (source && map && direction.z > 0.05) {
        headPoint(direction, 1, point)
        const u = map.middle + point.x * map.acrossPerMetre
        const v = map.eyes - (point.y - 0.0058) * map.downPerMetre
        const across = Math.abs(u - map.middle)
        const weight = smooth(direction.z, 0.22, 0.6) * (1 - smooth(across, 0.215, 0.27))
          * (1 - smooth(-direction.y, 0.8, 0.94))
        if (weight > 0 && u > 0 && u < 1 && v > 0 && v < 1) {
          const at = (Math.floor(v * source.height) * source.width + Math.floor(u * source.width)) * 4
          r += (source.data[at] - r) * weight
          g += (source.data[at + 1] - g) * weight
          b += (source.data[at + 2] - b) * weight
        }
      }

      // a shadow of beard along the jaw, where the portrait doesn't reach
      const jaw = smooth(-direction.y, 0.45, 0.65) * smooth(direction.z, -0.1, 0.2) * (1 - smooth(direction.z, 0.65, 0.9))
      r -= 34 * jaw
      g -= 30 * jaw
      b -= 26 * jaw

      const scalp = smooth(direction.y, hairline(direction.x, direction.z) - 0.03, hairline(direction.x, direction.z) + 0.07)
      r += (SCALP[0] + grain - r) * scalp
      g += (SCALP[1] + grain - g) * scalp
      b += (SCALP[2] + grain - b) * scalp

      const i = (py * size + px) * 4
      out.data[i] = r
      out.data[i + 1] = g
      out.data[i + 2] = b
      out.data[i + 3] = 255
    }
  }
  ctx.putImageData(out, 0, 0)
  return `rgb(${skin.map(Math.round).join(', ')})`
}

// many thin ribbons collected into one shape, each vertex carrying its hair's colour
function createRibbons() {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const across = new THREE.Vector3()
  const along = new THREE.Vector3()
  return {
    add(path: THREE.Vector3[], normal: THREE.Vector3[], width: number, color: THREE.Color) {
      const first = positions.length / 3
      path.forEach((point, i) => {
        along.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)])
        across.crossVectors(along, normal[i]).normalize()
        // thinning towards the tip
        const half = (width / 2) * (1 - (i / (path.length - 1)) * 0.82)
        for (const side of [-1, 1]) {
          positions.push(point.x + across.x * half * side, point.y + across.y * half * side, point.z + across.z * half * side)
          normals.push(normal[i].x, normal[i].y, normal[i].z)
          colors.push(color.r, color.g, color.b)
        }
        if (i > 0) {
          const a = first + (i - 1) * 2
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        }
      })
    },
    geometry() {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      geometry.setIndex(indices)
      return geometry
    },
  }
}

const surfaceNormal = (direction: THREE.Vector3) =>
  headPoint(direction, 1.25).sub(headPoint(direction, 1)).normalize()

// Locks combed back from the forehead and over the sides, with volume at the front
export function createHairGeometry() {
  const random = createRandom(41)
  const ribbons = createRibbons()
  const colors = ['#24160b', '#33200f', '#442c17', '#563a20', '#6a4a2a', '#7e5c36'].map((c) => new THREE.Color(c))
  const direction = new THREE.Vector3()
  const flow = new THREE.Vector3()
  const STEPS = 10

  let made = 0
  for (let tries = 0; made < 8000 && tries < 140000; tries++) {
    direction.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1)
    if (direction.lengthSq() > 1 || direction.lengthSq() < 0.05) continue
    direction.normalize()
    if (direction.y < hairline(direction.x, direction.z)) continue
    made++

    const top = smooth(direction.y, 0.45, 0.85)
    const frontLock = top * smooth(direction.z, 0.2, 0.65)
    const volume = 0.03 + 0.035 * top + 0.04 * frontLock + random() * 0.022
    const step = (0.075 + random() * 0.05) * (0.7 + 0.5 * top)
    const wave = random() * Math.PI * 2
    // neighbouring locks share a shade, which reads as strands of light and dark
    const shade = Math.max(0, Math.min(5, Math.floor(2.6 + 2.2 * Math.sin(direction.x * 23 + direction.z * 9) + (random() - 0.5) * 2)))
    const path: THREE.Vector3[] = []
    const normals: THREE.Vector3[] = []
    const walk = direction.clone()
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS
      const lift = 1.012 + volume * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.8)
      path.push(headPoint(walk, lift))
      normals.push(surfaceNormal(walk))
      // back over the top; down and back at the sides and nape
      flow.set(
        Math.sign(walk.x) * 0.12 * top + Math.sin(t * 7 + wave) * 0.13,
        walk.y > 0.55 ? -0.12 : -0.72,
        walk.z > -0.55 ? -1 : -0.1,
      )
      flow.addScaledVector(walk, -flow.dot(walk)).normalize()
      walk.addScaledVector(flow, step).normalize()
      // hair does not fall over the face
      if (walk.z > 0.25 && walk.y < hairline(walk.x, walk.z) - 0.02) walk.y = hairline(walk.x, walk.z)
    }
    ribbons.add(path, normals, 0.0022 + random() * 0.0016, colors[shade])
  }
  return ribbons.geometry()
}

// short hairs that give the moustache, the goatee and the stubble some depth over the painted face
export function createBeardGeometry() {
  const random = createRandom(57)
  const ribbons = createRibbons()
  const colors = ['#3a2414', '#55361e', '#70492a', '#8c6540', '#a9885f'].map((c) => new THREE.Color(c))
  const direction = new THREE.Vector3()

  const patch = (
    count: number, where: (x: number, y: number, z: number) => boolean, length: number,
    grow: (x: number) => THREE.Vector3, lift: number,
  ) => {
    let made = 0
    for (let tries = 0; made < count && tries < count * 100; tries++) {
      direction.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1)
      if (direction.lengthSq() > 1 || direction.lengthSq() < 0.05) continue
      direction.normalize()
      if (!where(direction.x, direction.y, direction.z)) continue
      made++
      const root = headPoint(direction, 1.004)
      const normal = surfaceNormal(direction)
      const toward = grow(direction.x)
        .add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.7))
        .normalize()
        .addScaledVector(normal, lift)
        .normalize()
      const size = length * (0.6 + random() * 0.8)
      const middle = root.clone().addScaledVector(toward, size * 0.55).addScaledVector(normal, size * 0.12)
      const tip = root.clone().addScaledVector(toward, size)
      ribbons.add([root, middle, tip], [normal, normal, normal], 0.0007, colors[Math.floor(random() * colors.length)])
    }
  }

  // moustache, sweeping out and down from under the nose
  patch(700, (x, y, z) => z > 0.5 && Math.abs(x) < 0.34 && y < -0.35 - x * x * 0.5 && y > -0.45 - x * x * 0.6,
    0.0085, (x) => new THREE.Vector3(Math.sign(x) * 0.9, -0.6, 0.1), 0.22)
  // down past the corners of the mouth to meet the chin
  patch(160, (x, y, z) => z > 0.45 && Math.abs(x) > 0.27 && Math.abs(x) < 0.36 && y < -0.46 && y > -0.7,
    0.0065, () => new THREE.Vector3(0, -1, 0.1), 0.3)
  // goatee
  patch(750, (x, y, z) => z > 0.25 && Math.abs(x) < 0.34 && y < -0.66 && y > -0.94,
    0.0085, () => new THREE.Vector3(0, -1, 0.15), 0.45)
  // stubble along the jaw
  patch(1300, (x, y, z) => z > -0.05 && y < -0.42 && y > -0.88 && Math.abs(x) > 0.36 && Math.abs(x) < 0.9,
    0.0026, () => new THREE.Vector3(0, -1, 0), 0.8)
  return ribbons.geometry()
}

// the robe's check: deep red crossed with broad dark green bands
export function createPlaidTexture() {
  const texture = canvasTexture(256, 256, (ctx) => {
    const random = createRandom(61)
    ctx.fillStyle = '#7e2b22'
    ctx.fillRect(0, 0, 256, 256)
    // the same bands both ways, so they darken where they cross
    for (const [at, width, color] of [
      [0, 78, 'rgba(24, 52, 36, 0.7)'], [112, 16, 'rgba(24, 52, 36, 0.55)'], [150, 62, 'rgba(158, 52, 36, 0.42)'],
      [96, 5, 'rgba(20, 16, 14, 0.7)'], [226, 7, 'rgba(24, 52, 36, 0.6)'], [36, 4, 'rgba(196, 150, 105, 0.3)'],
    ] as const) {
      ctx.fillStyle = color
      ctx.fillRect(at, 0, width, 256)
      ctx.fillRect(0, at, 256, width)
    }
    // the brushed weave of flannel
    for (let i = 0; i < 11000; i++) {
      ctx.fillStyle = random() > 0.5 ? 'rgba(255, 225, 205, 0.08)' : 'rgba(0, 0, 0, 0.15)'
      ctx.fillRect(random() * 256, random() * 256, 1 + random() * 3, 1)
    }
  })
  // one repeat of the check covers 17 cm
  texture.repeat.set(1 / 0.17, 1 / 0.17)
  return texture
}

// plain cloth with a speckled weave; `diagonal` gives it the slant of denim
export function createClothTexture(base: string, diagonal = false) {
  const texture = canvasTexture(256, 256, (ctx) => {
    const random = createRandom(67)
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 256, 256)
    if (diagonal) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)'
      ctx.lineWidth = 1.5
      for (let x = -256; x < 256; x += 7) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x + 256, 256)
        ctx.stroke()
      }
    }
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = random() > 0.5 ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.16)'
      ctx.fillRect(random() * 256, random() * 256, 2, 2)
    }
  })
  texture.repeat.set(5, 5)
  return texture
}

// the ribbed wool of the sweater
export function createSweaterTexture() {
  const texture = canvasTexture(128, 128, (ctx) => {
    const random = createRandom(73)
    ctx.fillStyle = '#4a5a5e'
    ctx.fillRect(0, 0, 128, 128)
    for (let x = 0; x < 128; x += 8) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
      ctx.fillRect(x, 0, 3, 128)
      ctx.fillStyle = 'rgba(200, 220, 222, 0.1)'
      ctx.fillRect(x + 4, 0, 2, 128)
    }
    for (let i = 0; i < 3500; i++) {
      ctx.fillStyle = random() > 0.5 ? 'rgba(210, 225, 225, 0.12)' : 'rgba(0, 0, 0, 0.18)'
      ctx.fillRect(random() * 128, random() * 128, 2, 2)
    }
  })
  texture.repeat.set(9, 9)
  return texture
}

export function createWalnutTexture() {
  return canvasTexture(256, 64, (ctx) => {
    const random = createRandom(79)
    ctx.fillStyle = '#6b3b1d'
    ctx.fillRect(0, 0, 256, 64)
    for (let i = 0; i < 70; i++) {
      ctx.strokeStyle = random() > 0.4 ? 'rgba(35, 15, 5, 0.45)' : 'rgba(180, 110, 55, 0.35)'
      ctx.lineWidth = 0.5 + random() * 1.6
      const y = random() * 64
      ctx.beginPath()
      for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.04 + i) * 2.5)
      ctx.stroke()
    }
  })
}
