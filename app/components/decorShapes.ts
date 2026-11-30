import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Category } from '../lib/movies'
import { CASE, COLUMN_SPACING, ROW_HEIGHTS, SHELF_BACK, SHELF_FRONT } from './dimensions'
import { createRandom } from './textures'

// Lamps and small props that give each section its own mood. Everything of one kind in a run of
// shelving is joined into one shape, so a whole aisle's decoration costs only a few draws.

// the uprights the decoration hangs from, counted in movie columns; no stacks of spines stand there
export const DECOR_COLUMNS = [6, 12, 18]

type Lamp = 'lantern' | 'cage' | 'tube'
type Prop = 'skull' | 'candles' | 'potions' | 'globe' | 'popcorn' | 'magnifier' | 'rocket'

type Mood = {
  lamp?: Lamp
  // the lamp's metal, and the colour of its light
  metal?: string
  light?: string
  // coloured bulbs strung along the top
  bulbs?: string[]
  prop?: Prop
  cobwebs?: boolean
  flicker?: boolean
}

const IRON = '#14120f'
const BRASS = '#8c6a2c'

// the series wing keeps only its neon, which is its own look
const MOODS: Partial<Record<Category, Mood>> = {
  drama: { lamp: 'lantern', metal: IRON, light: '#ffb45c' },
  horror: { lamp: 'lantern', metal: IRON, light: '#c9b64a', prop: 'skull', cobwebs: true, flicker: true },
  mystery: { lamp: 'lantern', metal: BRASS, light: '#ffc36b', prop: 'magnifier' },
  fantasy: { lamp: 'lantern', metal: IRON, light: '#ffa94d', prop: 'potions' },
  adventure: { lamp: 'lantern', metal: BRASS, light: '#ffb85e', prop: 'globe' },
  crime: { lamp: 'cage', metal: '#25282a', light: '#7fd89a' },
  thriller: { lamp: 'cage', metal: IRON, light: '#ff5a3d', flicker: true },
  action: { lamp: 'cage', metal: '#3a332a', light: '#ff9a2e' },
  scifi: { lamp: 'tube', metal: '#8d959c', light: '#58dfff', prop: 'rocket' },
  romance: { bulbs: ['#ffd9a0', '#ffb9c8', '#ffd9a0', '#ff8fae'], prop: 'candles' },
  comedy: { bulbs: ['#ffe08a', '#fff2c4'], prop: 'popcorn' },
  family: { bulbs: ['#ff7a6b', '#ffd45e', '#7fd8ff', '#9dff8a'] },
  animation: { bulbs: ['#7fd8ff', '#ff8ad1', '#fff07a', '#9dff8a'] },
  oscar: { lamp: 'lantern', metal: '#c9a54a', light: '#ffd590' },
}

export const hasDecor = (category: Category) => category in MOODS

export type Layers = {
  // solid pieces lit by the ceiling
  solid: THREE.BufferGeometry[]
  // pieces that shine by themselves: bulbs, flames and lamp glass
  glass: THREE.BufferGeometry[]
  // soft light spilling around the lamps
  glow: THREE.BufferGeometry[]
  web: THREE.BufferGeometry[]
}

// gives every corner of a shape the same colour, so differently coloured pieces can be joined
function paint(geometry: THREE.BufferGeometry, color: string, strength = 1) {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry
  if (loose !== geometry) geometry.dispose()
  const { r, g, b } = new THREE.Color(color).multiplyScalar(strength)
  const count = loose.attributes.position.count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3)
  loose.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return loose
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const rod = (radius: number, length: number, x: number, y: number, z: number, sides = 10) =>
  new THREE.CylinderGeometry(radius, radius, length, sides).translate(x, y, z)
const ball = (radius: number, x: number, y: number, z: number, detail = 12) =>
  new THREE.SphereGeometry(radius, detail, Math.ceil(detail * 0.7)).translate(x, y, z)

// a soft patch of light facing the aisle
const halo = (size: number, x: number, y: number, z: number, color: string, strength: number) =>
  paint(new THREE.PlaneGeometry(size, size).translate(x, y, z), color, strength)

function curl(points: [number, number, number][], radius: number) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return new THREE.TubeGeometry(curve, 40, radius, 7, false)
}

// A lamp clipped to a shelf edge at `u`, around the height of one row of movies. It reaches
// into the gap between two cases, so it hides neither.
function addLamp(layers: Layers, mood: Mood, u: number, rowHeight: number) {
  const { lamp, metal = IRON, light = '#ffb45c' } = mood
  const lip = SHELF_FRONT + 0.016
  const top = rowHeight + CASE.height / 2 + 0.03
  const out = lip + 0.075
  const iron = (...shapes: THREE.BufferGeometry[]) => layers.solid.push(...shapes.map((shape) => paint(shape, metal)))

  if (lamp === 'tube') {
    iron(box(0.026, 0.022, 0.034, u, rowHeight + 0.17, lip + 0.008), box(0.026, 0.022, 0.034, u, rowHeight - 0.15, lip + 0.008))
    layers.glass.push(paint(rod(0.0095, 0.3, u, rowHeight + 0.01, lip + 0.016, 14), light, 1.15))
    layers.glow.push(halo(0.46, u, rowHeight + 0.01, lip + 0.03, light, 0.28))
    return
  }

  // the upright and its arm, with a scroll beneath
  iron(
    box(0.014, 0.2, 0.01, u, top - 0.07, lip),
    box(0.01, 0.01, 0.095, u, top + 0.02, lip + 0.046),
    ball(0.009, u, top + 0.02, lip + 0.096, 10),
    ball(0.008, u, top + 0.044, lip, 10),
    curl([[u, top - 0.07, lip + 0.004], [u, top - 0.025, lip + 0.018], [u, top + 0.012, lip + 0.058]], 0.0035),
    new THREE.TorusGeometry(0.016, 0.003, 6, 20).rotateY(Math.PI / 2).translate(u, top - 0.012, lip + 0.026),
  )

  const hang = top - 0.012
  if (lamp === 'lantern') {
    // three links of chain
    for (let i = 0; i < 3; i++) {
      iron(new THREE.TorusGeometry(0.0085, 0.0022, 6, 14).rotateY((i % 2) * (Math.PI / 2)).translate(u, hang + 0.018 - i * 0.014, out))
    }
    const body = hang - 0.092
    iron(
      new THREE.CylinderGeometry(0.014, 0.03, 0.018, 4).rotateY(Math.PI / 4).translate(u, body + 0.068, out),
      new THREE.CylinderGeometry(0.03, 0.062, 0.022, 4).rotateY(Math.PI / 4).translate(u, body + 0.048, out),
      new THREE.CylinderGeometry(0.039, 0.039, 0.01, 4).rotateY(Math.PI / 4).translate(u, body - 0.046, out),
      ball(0.008, u, body - 0.058, out, 8),
    )
    // the posts at the four corners of the glass
    for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      iron(curl([[u + dx * 0.033, body + 0.038, out + dz * 0.033], [u + dx * 0.024, body - 0.043, out + dz * 0.024]], 0.0028))
    }
    layers.glass.push(
      paint(new THREE.CylinderGeometry(0.043, 0.031, 0.078, 4).rotateY(Math.PI / 4).translate(u, body - 0.002, out), light, 0.92),
      paint(ball(0.014, u, body, out + 0.022, 10), '#fff4d8', 1.1),
    )
    layers.glow.push(
      halo(0.2, u, body, out + 0.048, light, 0.5),
      halo(0.72, u, body - 0.03, -SHELF_BACK + 0.016, light, 0.34),
    )
    return
  }

  // a bulb in a wire cage
  const body = hang - 0.058
  iron(
    rod(0.0035, 0.032, u, hang, out),
    new THREE.CylinderGeometry(0.022, 0.034, 0.022, 20).translate(u, body + 0.052, out),
    rod(0.02, 0.008, u, body - 0.054, out, 20),
  )
  for (const y of [body + 0.018, body - 0.024]) {
    iron(new THREE.TorusGeometry(0.034, 0.0022, 6, 24).rotateX(Math.PI / 2).translate(u, y, out))
  }
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2
    const at = (r: number, y: number): [number, number, number] => [u + Math.sin(angle) * r, y, out + Math.cos(angle) * r]
    iron(curl([at(0.027, body + 0.043), at(0.036, body + 0.012), at(0.033, body - 0.03), at(0.012, body - 0.055)], 0.0022))
  }
  layers.glass.push(paint(ball(0.025, u, body - 0.004, out, 18).translate(-u, -(body - 0.004), -out).scale(1, 1.45, 1).translate(u, body - 0.004, out), light, 1))
  layers.glow.push(
    halo(0.2, u, body, out + 0.04, light, 0.42),
    halo(0.62, u, body - 0.03, -SHELF_BACK + 0.016, light, 0.28),
  )
}

// a wire of little coloured bulbs, sagging in loops along the top edge
function addBulbs(layers: Layers, colors: string[], length: number) {
  const y = ROW_HEIGHTS[ROW_HEIGHTS.length - 1] + CASE.height / 2 + 0.085
  const z = SHELF_FRONT + 0.014
  const LOOP = 0.72
  const sag = (u: number) => y - 0.05 * Math.sin(((u % LOOP) / LOOP) * Math.PI)
  const wire: [number, number, number][] = []
  for (let u = 0.05; u < length - 0.05; u += LOOP / 8) wire.push([u, sag(u), z])
  layers.solid.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire.map((p) => new THREE.Vector3(...p))), wire.length * 2, 0.0028, 5, false), '#1b1b18'))
  let i = 0
  for (let u = 0.14; u < length - 0.1; u += 0.18, i++) {
    const color = colors[i % colors.length]
    layers.glass.push(paint(ball(0.0115, u, sag(u) - 0.016, z, 8), color, 1.1))
    layers.glow.push(halo(0.085, u, sag(u) - 0.016, z + 0.016, color, 0.5))
  }
}

// one small object standing on the middle shelf, in the gap beside an upright
function addProp(layers: Layers, prop: Prop, u: number) {
  const base = ROW_HEIGHTS[1] - CASE.height / 2
  const z = 0.05
  const solid = (color: string, ...shapes: THREE.BufferGeometry[]) => layers.solid.push(...shapes.map((s) => paint(s, color)))
  const glass = (color: string, strength: number, ...shapes: THREE.BufferGeometry[]) =>
    layers.glass.push(...shapes.map((s) => paint(s, color, strength)))

  if (prop === 'skull') {
    solid('#cfc4a6',
      new THREE.SphereGeometry(0.052, 24, 18).scale(0.95, 0.95, 1.05).translate(u, base + 0.082, z),
      box(0.058, 0.03, 0.05, u, base + 0.03, z + 0.018),
      box(0.074, 0.022, 0.055, u, base + 0.058, z + 0.02))
    solid('#120d08', ball(0.0145, u - 0.021, base + 0.078, z + 0.048), ball(0.0145, u + 0.021, base + 0.078, z + 0.048),
      new THREE.ConeGeometry(0.009, 0.02, 3).translate(u, base + 0.056, z + 0.052),
      ...[-0.018, -0.006, 0.006, 0.018].map((dx) => box(0.0022, 0.016, 0.003, u + dx, base + 0.03, z + 0.044)))
  } else if (prop === 'candles') {
    solid(BRASS, rod(0.058, 0.01, u, base + 0.005, z, 24))
    for (const [dx, dz, height] of [[-0.028, 0.008, 0.075], [0.012, -0.02, 0.115], [0.028, 0.02, 0.052]]) {
      solid('#e9dcc0', rod(0.016, height, u + dx, base + 0.01 + height / 2, z + dz, 16))
      glass('#ffc866', 1.2, new THREE.ConeGeometry(0.0075, 0.028, 10).translate(u + dx, base + height + 0.027, z + dz))
      layers.glow.push(halo(0.1, u + dx, base + height + 0.03, z + dz + 0.024, '#ffac45', 0.7))
    }
    layers.glow.push(halo(0.46, u, base + 0.1, -SHELF_BACK + 0.016, '#ff9d4a', 0.24))
  } else if (prop === 'potions') {
    for (const [dx, size, color] of [[-0.044, 1, '#3fd08a'], [0.004, 1.35, '#9a5cf0'], [0.05, 0.85, '#f0a13c']] as const) {
      glass(color, 0.72, ball(0.026 * size, u + dx, base + 0.027 * size, z), rod(0.008 * size, 0.04 * size, u + dx, base + 0.066 * size, z))
      solid('#6a4626', rod(0.0095 * size, 0.016, u + dx, base + 0.093 * size, z))
      layers.glow.push(halo(0.11 * size, u + dx, base + 0.03 * size, z + 0.036, color, 0.34))
    }
  } else if (prop === 'globe') {
    solid(BRASS, rod(0.04, 0.012, u, base + 0.006, z, 24), rod(0.006, 0.035, u, base + 0.028, z),
      new THREE.TorusGeometry(0.063, 0.0035, 8, 40, Math.PI * 1.3).rotateZ(-Math.PI * 0.65 - 0.35).translate(u, base + 0.103, z))
    // land and sea, coloured corner by corner
    const globe = paint(new THREE.SphereGeometry(0.056, 40, 28), '#2c5a78')
    const at = globe.attributes.position
    const colors = globe.attributes.color
    const land = new THREE.Color('#b49a62')
    for (let i = 0; i < at.count; i += 3) {
      const [x, y, depth] = [at.getX(i) * 62, at.getY(i) * 70, at.getZ(i) * 58]
      if (Math.sin(x) + Math.sin(y * 1.3 + x * 0.6) + Math.sin(depth * 0.9 - y) > 0.75) {
        for (let k = i; k < i + 3; k++) colors.setXYZ(k, land.r, land.g, land.b)
      }
    }
    layers.solid.push(globe.translate(u, base + 0.103, z))
  } else if (prop === 'popcorn') {
    // a striped tub heaped with popcorn
    for (let i = 0; i < 10; i++) {
      solid(i % 2 ? '#f1e8d6' : '#b51d1d',
        new THREE.CylinderGeometry(0.056, 0.04, 0.11, 3, 1, true, (i / 10) * Math.PI * 2, Math.PI / 5).translate(u, base + 0.055, z))
    }
    const random = createRandom(113)
    for (let i = 0; i < 34; i++) {
      const angle = random() * Math.PI * 2
      const radius = Math.sqrt(random()) * 0.044
      solid(random() > 0.35 ? '#f3dc95' : '#fbf1cf',
        ball(0.0125, u + Math.cos(angle) * radius, base + 0.108 + random() * 0.025 * (1 - radius * 14), z + Math.sin(angle) * radius, 6))
    }
  } else if (prop === 'magnifier') {
    solid('#3b2413', box(0.1, 0.016, 0.06, u, base + 0.008, z))
    solid(BRASS, new THREE.TorusGeometry(0.044, 0.0065, 10, 40).translate(u - 0.012, base + 0.1, z), rod(0.006, 0.03, u - 0.012, base + 0.034, z))
    solid('#2a170b', rod(0.0095, 0.085, 0, 0, 0).rotateZ(-0.75).translate(u + 0.044, base + 0.042, z))
    layers.glow.push(halo(0.1, u - 0.012, base + 0.1, z + 0.006, '#bfe4ff', 0.22))
  } else {
    solid('#dfe3e6', rod(0.026, 0.1, u, base + 0.085, z, 20))
    solid('#c32f25', new THREE.ConeGeometry(0.026, 0.055, 20).translate(u, base + 0.162, z),
      ...[0, 1, 2].map((i) => box(0.005, 0.05, 0.038, 0, 0, 0.036).rotateY((i / 3) * Math.PI * 2).translate(u, base + 0.043, z)))
    glass('#7fe4ff', 1, ball(0.011, u, base + 0.1, z + 0.025))
    layers.glow.push(halo(0.14, u, base + 0.018, z + 0.04, '#58dfff', 0.45))
  }
}

// cobwebs spun across the top corners of the bays
function addCobwebs(layers: Layers, length: number) {
  const top = ROW_HEIGHTS[ROW_HEIGHTS.length - 1] + CASE.height / 2 + 0.07
  for (const [u, flip, size] of [[0.19, 1, 0.34], [DECOR_COLUMNS[1] * COLUMN_SPACING + 0.13, 1, 0.24], [length - 0.19, -1, 0.3]] as const) {
    const web = new THREE.PlaneGeometry(size, size)
    if (flip < 0) {
      const uv = web.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
    }
    layers.web.push(paint(web.translate(u, top - size / 2, SHELF_FRONT + 0.022), '#cfcdc4'))
  }
}

export type DecorShapes = {
  flicker: boolean
  solid?: THREE.BufferGeometry
  glass?: THREE.BufferGeometry
  glow?: THREE.BufferGeometry
  web?: THREE.BufferGeometry
}

export function joinLayers(layers: Layers, flicker = false): DecorShapes {
  const join = (shapes: THREE.BufferGeometry[]) => {
    if (!shapes.length) return undefined
    const joined = mergeGeometries(shapes)
    shapes.forEach((shape) => shape.dispose())
    return joined
  }
  return { flicker, solid: join(layers.solid), glass: join(layers.glass), glow: join(layers.glow), web: join(layers.web) }
}

// both runs of a section look the same, so each is built once and kept while the page is open
const built = new Map<string, DecorShapes>()

export function runDecor(category: Category, length: number) {
  const mood = MOODS[category]
  if (!mood) return null
  const key = `${category}:${length}`
  let shapes = built.get(key)
  if (!shapes) {
    const layers: Layers = { solid: [], glass: [], glow: [], web: [] }
    const [first, middle, last] = DECOR_COLUMNS.map((column) => column * COLUMN_SPACING)
    if (mood.lamp) {
      // one high and one at eye level, so they don't march in a line
      addLamp(layers, mood, first, ROW_HEIGHTS[2])
      addLamp(layers, mood, last, ROW_HEIGHTS[1])
    }
    if (mood.bulbs) addBulbs(layers, mood.bulbs, length)
    if (mood.prop) addProp(layers, mood.prop, middle)
    if (mood.cobwebs) addCobwebs(layers, length)
    shapes = joinLayers(layers, mood.flicker)
    built.set(key, shapes)
  }
  return shapes
}

// a pair of wall lanterns for the posts at a crossing, facing back towards the entrance
export function postLanterns(spots: [number, number][], metal: string, light: string) {
  const key = `posts:${metal}:${spots.join()}`
  let shapes = built.get(key)
  if (!shapes) {
    const layers: Layers = { solid: [], glass: [], glow: [], web: [] }
    for (const [x, z] of spots) {
      const one: Layers = { solid: [], glass: [], glow: [], web: [] }
      addLamp(one, { lamp: 'lantern', metal, light }, 0, ROW_HEIGHTS[2] - 0.12)
      // built to hang from a shelf edge, so moved from there onto the post's face; the
      // soft light that would fall on a shelf's backing is left out
      one.glow.pop()?.dispose()
      for (const layer of ['solid', 'glass', 'glow'] as const) {
        layers[layer].push(...one[layer].map((shape) => shape.translate(x, 0, z - SHELF_FRONT - 0.016)))
      }
      layers.glow.push(halo(0.62, x, ROW_HEIGHTS[2] - 0.06, z + 0.006, light, 0.3))
    }
    shapes = joinLayers(layers)
    built.set(key, shapes)
  }
  return shapes
}
