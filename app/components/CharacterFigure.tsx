import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  PORTRAITS, createBeardGeometry, createClothTexture, createHairGeometry, createHeadGeometry,
  createPlaidTexture, createSweaterTexture, createWalnutTexture, headPoint, paintHead, sweep, type Point,
} from './characterShapes'
import { loadImage } from './posters'
import { canvasTexture, useDisposableSet } from './roomMaterials'

// A wax figure of the winning film's lead as the film's artwork shows him: Bob of One Battle After
// Another, in his long red and green check robe, ribbed sweater and dark jeans, striding with a
// hunting rifle in his right hand. The body and hair are modelled in code; the face is the actor's
// TMDB portrait laid over the sculpted head.
//
// To use a sculpted or scanned model instead, put the file at public/models/lead-character.glb
// and set CUSTOM_MODEL to '/models/lead-character.glb'. Make sure you have the right to use it.
const CUSTOM_MODEL: string | null = null

const HEIGHT = 1.8

// the body is turned a little aside, and the head back the other way, looking out and up
const BODY_TURN = -0.2
const HEAD_TURN: [number, number, number] = [-0.07, 0.34, 0.025]
const HEAD_AT: Point = [0, 1.664, 0.004]

// where the right hand holds the rifle, and the way the barrel points: down and across
const GRIP = new THREE.Vector3(-0.222, 0.915, 0.205)
const BARREL = new THREE.Vector3(0.72, -0.66, 0.15).normalize()

// the left leg steps forward and the right trails behind
const stride = (side: number) => (side === 1 ? { ankle: 0.105, knee: 0.062 } : { ankle: -0.07, knee: -0.022 })

function useCustomModel() {
  const [model, setModel] = useState<THREE.Group | null>(null)
  useEffect(() => {
    if (!CUSTOM_MODEL) return
    let cancelled = false
    new GLTFLoader().load(CUSTOM_MODEL, ({ scene }) => {
      if (cancelled) return
      // stood on the floor at a person's height, whatever size the file uses
      const box = new THREE.Box3().setFromObject(scene)
      const scale = HEIGHT / (box.max.y - box.min.y)
      const center = box.getCenter(new THREE.Vector3())
      scene.scale.multiplyScalar(scale)
      scene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale)
      setModel(scene)
    }, undefined, (error) => console.error(error))
    return () => {
      cancelled = true
    }
  }, [])
  return model
}

// the gap down the front of the open robe, in radians either side, from hem (0) to collar (1)
const robeOpening = (t: number) => (t < 0.5 ? 0.56 - t * 0.5 : 0.31 + (t - 0.5) * 1.02)

const ROBE_PATH: Point[] = [
  [0, 0.47, -0.02], [0, 0.66, -0.014], [0, 0.86, -0.004], [0, 1.04, 0], [0, 1.2, 0], [0, 1.34, 0], [0, 1.44, -0.006], [0, 1.51, -0.01], [0, 1.556, -0.01],
]
const ROBE_SIZE: [number, number][] = [
  [0.25, 0.165], [0.222, 0.148], [0.188, 0.13], [0.17, 0.119], [0.182, 0.131], [0.212, 0.142], [0.216, 0.127], [0.158, 0.1], [0.076, 0.074],
]

type Material = 'robe' | 'trim' | 'sweater' | 'denim' | 'leather' | 'sole' | 'skin' | 'wood' | 'steel' | 'brass'
type Parts = Partial<Record<Material, THREE.BufferGeometry[]>>

function createParts(): Parts {
  const parts: Parts = {}
  const add = (material: Material, ...shapes: THREE.BufferGeometry[]) => {
    (parts[material] ??= []).push(...shapes)
  }

  add('robe', sweep(ROBE_PATH, ROBE_SIZE, {
    opening: robeOpening,
    folds: (angle, t) => 0.045 * Math.sin(angle * 9 + t * 7) * (1 - t) ** 2 + 0.015 * Math.sin(angle * 4 + t * 33),
    around: 110, along: 110,
  }))
  add('sweater', sweep(
    [[0, 0.98, 0], [0, 1.16, 0.004], [0, 1.32, 0.006], [0, 1.43, 0], [0, 1.5, -0.004], [0, 1.545, -0.006]],
    [[0.148, 0.099], [0.153, 0.108], [0.178, 0.121], [0.178, 0.104], [0.12, 0.08], [0.062, 0.062]],
    { folds: (angle, t) => 0.016 * Math.sin(t * 24 + angle * 3) * (1 - t) }))
  // the ribbed crew neck
  add('sweater', new THREE.TorusGeometry(0.058, 0.009, 14, 48).rotateX(Math.PI / 2 + 0.12).translate(0, 1.546, -0.004))
  add('denim', sweep([[0, 0.86, 0], [0, 0.96, 0], [0, 1.03, 0]], [[0.15, 0.095], [0.155, 0.102], [0.146, 0.097]]))
  add('leather', sweep([[0, 0.988, 0], [0, 1.026, 0]], [[0.157, 0.106], [0.155, 0.105]]))
  add('skin', sweep([[0, 1.485, -0.014], [0, 1.548, -0.01], [0, 1.612, -0.008]], [[0.073, 0.068], [0.062, 0.061], [0.06, 0.062]]))

  // the turned edges of the robe front, following the opening
  const curve = new THREE.CatmullRomCurve3(ROBE_PATH.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.4)
  for (const side of [-1, 1]) {
    const edge = Array.from({ length: 13 }, (_, i): Point => {
      const t = i / 12
      const center = curve.getPoint(t)
      const scaled = t * (ROBE_SIZE.length - 1)
      const j = Math.min(Math.floor(scaled), ROBE_SIZE.length - 2)
      const mix = (k: 0 | 1) => ROBE_SIZE[j][k] + (ROBE_SIZE[j + 1][k] - ROBE_SIZE[j][k]) * (scaled - j)
      const angle = robeOpening(t) * side
      return [center.x + Math.sin(angle) * mix(0) * 1.02, center.y, center.z + Math.cos(angle) * mix(1) * 1.025]
    })
    // a shawl collar, broad at the chest and narrow at the hem
    add('trim', sweep(edge, edge.map((_, i) => [i === 12 ? 0.016 : i > 8 ? 0.028 : 0.019, 0.0075]), { around: 22, along: 80 }))

    // the belt, untied, hanging from its loop at each hip
    const hip = side * 0.168
    add('trim', sweep(
      [[hip, 1.02, 0.07], [hip * 1.04, 0.9, 0.095], [hip * (side === 1 ? 1.1 : 0.96), 0.77, 0.108], [hip * 1.08, 0.66, 0.115]],
      [[0.017, 0.006], [0.015, 0.006], [0.018, 0.006], [0.02, 0.005]], { around: 18, along: 40 }))
    // pocket
    add('trim', sweep(
      [[side * 0.1, 0.94, 0.106], [side * 0.165, 0.935, 0.082]], [[0.007, 0.007], [0.007, 0.007]], { around: 12, along: 16 }))

    const { ankle, knee } = stride(side)
    add('denim', sweep(
      [[side * 0.128, 0.16, ankle - 0.004], [side * 0.121, 0.3, (ankle + knee) / 2], [side * 0.106, 0.52, knee + 0.012], [side * 0.095, 0.72, knee * 0.4], [side * 0.078, 0.93, 0]],
      [[0.063, 0.066], [0.056, 0.059], [0.062, 0.064], [0.076, 0.081], [0.085, 0.093]],
      { folds: (angle, t) => 0.065 * Math.sin(t * 74 + angle) * Math.exp(-(t * t) / 0.015) + 0.05 * Math.sin(t * 60 + angle * 2) * Math.exp(-((t - 0.46) ** 2) / 0.004), along: 90 }))
    add('leather', sweep(
      [[side * 0.128, 0.055, ankle - 0.012], [side * 0.128, 0.13, ankle - 0.014], [side * 0.127, 0.205, ankle - 0.008]],
      [[0.063, 0.069], [0.059, 0.065], [0.066, 0.069]]))
    add('leather', sweep(
      [[side * 0.128, 0.058, ankle - 0.082], [side * 0.133, 0.066, ankle - 0.01], [side * 0.143, 0.052, ankle + 0.072], [side * 0.153, 0.046, ankle + 0.142]],
      [[0.049, 0.043], [0.063, 0.051], [0.065, 0.037], [0.036, 0.025]]))
    add('sole', sweep(
      [[side * 0.128, 0.015, ankle - 0.09], [side * 0.133, 0.015, ankle - 0.01], [side * 0.143, 0.015, ankle + 0.077], [side * 0.154, 0.016, ankle + 0.152]],
      [[0.051, 0.016], [0.068, 0.016], [0.07, 0.016], [0.036, 0.012]]))
  }

  // sleeves: the right bends forward to the rifle, the left swings back
  const sleeves: Record<number, Point[]> = {
    [-1]: [[-0.11, 1.468, -0.008], [-0.212, 1.428, -0.006], [-0.272, 1.3, -0.032], [-0.322, 1.158, -0.048], [-0.302, 1.05, 0.048], [-0.258, 0.962, 0.142]],
    1: [[0.11, 1.468, -0.008], [0.212, 1.428, -0.01], [0.262, 1.3, -0.045], [0.288, 1.15, -0.082], [0.298, 1.025, -0.052], [0.3, 0.915, -0.012]],
  }
  for (const side of [-1, 1]) {
    add('robe', sweep(sleeves[side],
      [[0.06, 0.064], [0.073, 0.076], [0.063, 0.065], [0.058, 0.06], [0.05, 0.052], [0.044, 0.044]],
      { folds: (angle, t) => 0.085 * Math.sin(t * 52 + angle * 2) * Math.exp(-((t - 0.62) ** 2) / 0.012) + 0.025 * Math.sin(angle * 3 + t * 19), along: 90 }))
    const [from, to] = sleeves[side].slice(-2)
    const toward = (amount: number): Point => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * amount) as Point
    add('trim', sweep([toward(0.82), toward(1.04)], [[0.049, 0.049], [0.047, 0.047]], { around: 32, along: 8 }))
  }

  // the relaxed left hand: a palm, four fingers curling in slightly, and a thumb
  add('skin', sweep([[0.301, 0.925, -0.012], [0.303, 0.88, -0.004], [0.302, 0.842, 0.003]], [[0.023, 0.027], [0.019, 0.04], [0.015, 0.037]]))
  ;[-0.027, -0.009, 0.009, 0.027].forEach((spread, finger) => {
    const reach = [0.056, 0.07, 0.075, 0.064][finger]
    add('skin', sweep(
      [[0.302, 0.848, 0.003 + spread], [0.298, 0.848 - reach * 0.6, 0.006 + spread * 1.08], [0.284, 0.848 - reach, 0.006 + spread * 1.08]],
      [[0.0099, 0.0099], [0.0089, 0.0089], [0.0067, 0.0067]], { around: 14, along: 20 }))
  })
  add('skin', sweep([[0.292, 0.905, 0.017], [0.278, 0.87, 0.045], [0.274, 0.836, 0.054]], [[0.016, 0.014], [0.012, 0.012], [0.008, 0.008]], { around: 14, along: 20 }))

  // the right hand, closed round the grip: each finger circles the stock
  const upAxis = new THREE.Vector3(0, 1, 0)
  const sideAxis = new THREE.Vector3().crossVectors(BARREL, upAxis).normalize()
  const topAxis = new THREE.Vector3().crossVectors(sideAxis, BARREL)
  const round = (along: number, angle: number, radius: number): Point => GRIP.clone()
    .addScaledVector(BARREL, along)
    .addScaledVector(topAxis, Math.cos(angle) * radius - 0.012)
    .addScaledVector(sideAxis, Math.sin(angle) * radius)
    .toArray()
  ;[-0.022, -0.002, 0.018, 0.037].forEach((along, finger) => {
    const radius = finger === 3 ? 0.033 : 0.037
    add('skin', sweep(
      [0.45, 1.35, 2.35, 3.3, 4.1].map((angle) => round(along, angle, radius)),
      [[0.0115, 0.0115], [0.0108, 0.0108], [0.0098, 0.0098], [0.0088, 0.0088], [0.007, 0.007]], { around: 14, along: 30 }))
  })
  add('skin', sweep([round(-0.045, 0.2, 0.04), round(-0.015, -0.7, 0.036), round(0.02, -1.25, 0.032)], [[0.017, 0.015], [0.013, 0.012], [0.009, 0.009]], { around: 14, along: 20 }))
  add('skin', sweep(
    [[-0.254, 0.968, 0.138], round(-0.03, 0.9, 0.043), round(0.004, 0.75, 0.044)],
    [[0.028, 0.026], [0.031, 0.02], [0.022, 0.017]], { around: 24, along: 24 }))

  addRifle(add)
  return parts
}

// the hunting rifle, modelled lying along x with the grip at the origin, then raised into the hand
function addRifle(add: (material: Material, ...shapes: THREE.BufferGeometry[]) => void) {
  const place = new THREE.Matrix4().makeBasis(
    BARREL,
    new THREE.Vector3().crossVectors(new THREE.Vector3().crossVectors(BARREL, new THREE.Vector3(0, 1, 0)).normalize(), BARREL),
    new THREE.Vector3().crossVectors(BARREL, new THREE.Vector3(0, 1, 0)).normalize(),
  ).setPosition(GRIP)
  const piece = (material: Material, shape: THREE.BufferGeometry) => add(material, shape.applyMatrix4(place))
  const rod = (from: number, to: number, y: number, radius: number, endRadius = radius) =>
    new THREE.CylinderGeometry(endRadius, radius, to - from, 24).rotateZ(-Math.PI / 2).translate((from + to) / 2, y, 0)

  const stock = new THREE.Shape()
  stock.moveTo(-0.36, -0.082)
  stock.lineTo(-0.366, 0.03)
  stock.quadraticCurveTo(-0.27, 0.04, -0.17, 0.022)
  stock.quadraticCurveTo(-0.1, 0.006, -0.05, 0.016)
  stock.lineTo(0.27, 0.014)
  stock.quadraticCurveTo(0.29, -0.006, 0.26, -0.018)
  stock.lineTo(0.05, -0.028)
  stock.quadraticCurveTo(0.012, -0.036, -0.012, -0.062)
  stock.quadraticCurveTo(-0.044, -0.07, -0.056, -0.034)
  stock.quadraticCurveTo(-0.17, -0.03, -0.36, -0.082)
  piece('wood', new THREE.ExtrudeGeometry(stock, { depth: 0.026, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.008, bevelSegments: 4, curveSegments: 20 }).translate(0, 0, -0.013))
  piece('sole', new THREE.BoxGeometry(0.014, 0.118, 0.042).rotateZ(0.05).translate(-0.368, -0.027, 0))
  // action, barrel and the scope above them on two rings
  piece('steel', rod(-0.04, 0.17, 0.028, 0.017))
  piece('steel', rod(0.17, 0.64, 0.028, 0.0115, 0.009))
  piece('steel', rod(0.64, 0.665, 0.028, 0.0125))
  piece('steel', rod(-0.075, 0.2, 0.08, 0.0155))
  piece('steel', rod(-0.14, -0.075, 0.08, 0.0245, 0.0165))
  piece('steel', rod(0.2, 0.265, 0.08, 0.0165, 0.027))
  piece('steel', rod(0.04, 0.075, 0.08, 0.021))
  for (const x of [-0.01, 0.13]) piece('steel', new THREE.BoxGeometry(0.018, 0.05, 0.02).translate(x, 0.052, 0))
  piece('steel', new THREE.TorusGeometry(0.027, 0.0038, 10, 32, Math.PI).rotateZ(Math.PI).translate(0.045, -0.03, 0))
  piece('steel', new THREE.CylinderGeometry(0.0045, 0.0045, 0.05, 10).rotateX(Math.PI / 2 - 0.5).translate(0.035, 0.02, -0.03))
  piece('brass', new THREE.SphereGeometry(0.009, 14, 10).translate(0.035, 0.008, -0.052))
}

// the head's separate parts, sharing the colour of the painted face
function createEars() {
  return [-1, 1].map((side) => {
    const ear = headPoint(new THREE.Vector3(side * 0.99, -0.06, -0.12).normalize())
    return sweep(
      [[ear.x, ear.y + 0.012, ear.z + 0.012], [ear.x + side * 0.009, ear.y + 0.027, ear.z - 0.002], [ear.x + side * 0.011, ear.y + 0.006, ear.z - 0.017], [ear.x + side * 0.004, ear.y - 0.026, ear.z - 0.005], [ear.x, ear.y - 0.024, ear.z + 0.01]],
      [[0.004, 0.004], [0.0058, 0.0058], [0.0058, 0.0058], [0.007, 0.007], [0.003, 0.003]], { around: 12, along: 36 })
  })
}

// all the pieces made of one material become a single shape, so they are drawn in one go
function merge(parts: Parts) {
  const merged = {} as Record<Material, THREE.BufferGeometry>
  for (const [material, shapes] of Object.entries(parts) as [Material, THREE.BufferGeometry[]][]) {
    const loose = shapes.map((shape) => (shape.index ? shape.toNonIndexed() : shape))
    merged[material] = mergeGeometries(loose)
    new Set([...shapes, ...loose]).forEach((shape) => shape.dispose())
  }
  return merged
}

// the face, painted again once the portrait has downloaded
function useFace(portraitUrl: string | null) {
  const face = useMemo(() => {
    const painted: string[] = []
    const texture = canvasTexture(1024, 1024, (ctx) => painted.push(paintHead(ctx, null, undefined)))
    return { texture, skin: painted[0] }
  }, [])
  const [skin, setSkin] = useState(face.skin)

  useEffect(() => {
    if (!portraitUrl) return
    let cancelled = false
    const map = PORTRAITS[portraitUrl.split('/').pop()!]
    if (!map) return
    loadImage(portraitUrl.replace('/h632/', '/original/'), (portrait) => {
      if (cancelled) return
      const ctx = (face.texture.image as HTMLCanvasElement).getContext('2d')!
      setSkin(paintHead(ctx, portrait, map))
      face.texture.needsUpdate = true
    })
    return () => {
      cancelled = true
    }
  }, [portraitUrl, face])

  useEffect(() => () => face.texture.dispose(), [face])
  return { texture: face.texture, skin }
}

function ModelledCharacter({ reflections, portraitUrl }: { reflections: THREE.Texture; portraitUrl: string | null }) {
  const face = useFace(portraitUrl)
  const body = useDisposableSet(() => merge(createParts()), 'body')
  const head = useDisposableSet(() => ({
    skull: createHeadGeometry(),
    ears: mergeGeometries(createEars()),
    hair: createHairGeometry(),
    beard: createBeardGeometry(),
  }), 'head')
  const maps = useDisposableSet(() => ({
    plaid: createPlaidTexture(),
    sweater: createSweaterTexture(),
    denim: createClothTexture('#242a36', true),
    walnut: createWalnutTexture(),
  }), 'cloth')

  const materials = useDisposableSet(() => {
    const cloth = (map: THREE.Texture, color = '#ffffff') => new THREE.MeshStandardMaterial({
      map, color, roughness: 0.93, side: THREE.DoubleSide, bumpMap: map, bumpScale: 0.7, fog: false,
    })
    const metal = (color: string, roughness: number) => new THREE.MeshStandardMaterial({
      color, metalness: 0.9, roughness, envMap: reflections, envMapIntensity: 0.6, fog: false,
    })
    // waxen skin: soft, with a faint polish
    const wax = (parameters: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({
      roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.45, sheen: 0.25, sheenColor: new THREE.Color('#ff9a7c'),
      sheenRoughness: 0.6, envMap: reflections, envMapIntensity: 0.18, fog: false, ...parameters,
    })
    return {
      robe: cloth(maps.plaid),
      trim: cloth(maps.plaid, '#b7a39c'),
      sweater: cloth(maps.sweater),
      denim: cloth(maps.denim),
      leather: new THREE.MeshStandardMaterial({ color: '#2e1d10', roughness: 0.46, envMap: reflections, envMapIntensity: 0.25, fog: false }),
      sole: new THREE.MeshStandardMaterial({ color: '#0e0c0b', roughness: 0.85, fog: false }),
      skin: wax({}),
      face: wax({ map: face.texture }),
      wood: new THREE.MeshPhysicalMaterial({ map: maps.walnut, roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.2, envMap: reflections, envMapIntensity: 0.35, fog: false }),
      steel: metal('#2b2d31', 0.34),
      brass: metal('#a98c52', 0.3),
      // matte, so the spotlights don't bleach it
      hair: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide, fog: false }),
      ear: wax({}),
    }
  }, maps)

  useEffect(() => {
    // the neck, hands and ears match the face
    materials.skin.color.set(face.skin)
    // ears sit in their own shade
    materials.ear.color.set(face.skin).multiplyScalar(0.82)
  }, [materials, face.skin])

  const mesh = (name: Material) => body[name] && <mesh key={name} geometry={body[name]} material={materials[name]} />

  return (
    <group rotation={[0, BODY_TURN, 0]}>
      {(['robe', 'trim', 'sweater', 'denim', 'leather', 'sole', 'skin', 'wood', 'steel', 'brass'] as const).map(mesh)}
      <group position={HEAD_AT} rotation={HEAD_TURN}>
        <mesh geometry={head.skull} material={materials.face} />
        <mesh geometry={head.ears} material={materials.ear} />
        <mesh geometry={head.hair} material={materials.hair} />
        <mesh geometry={head.beard} material={materials.hair} />
      </group>
    </group>
  )
}

export default function CharacterFigure({ reflections, portraitUrl }: {
  reflections: THREE.Texture
  portraitUrl: string | null
}) {
  const custom = useCustomModel()
  if (CUSTOM_MODEL) return custom && <primitive object={custom} />
  return <ModelledCharacter reflections={reflections} portraitUrl={portraitUrl} />
}
