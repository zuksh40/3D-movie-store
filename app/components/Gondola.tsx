import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import {
  CABINET_TOP, CASE, CEILING_HEIGHT, COLUMN_SPACING, SHELF_BACK, SHELF_FRONT,
  columnCenter, shelvesOf, type ShelfRun, type Wing,
} from './dimensions'
import { DecorMeshes } from './Decor'
import { DECOR_COLUMNS, hasDecor, runDecor } from './decorShapes'
import { LIGHT_DETAIL, StoreSurface, lightSegments } from './lighting'
import { createHeaderTexture, createRandom, createStackSpineTexture } from './textures'
import { THEMES, woodGrain } from './themes'
import { useSharedTexture } from './useTexture'

const DEPTH = SHELF_FRONT + SHELF_BACK
const MIDDLE = (SHELF_FRONT - SHELF_BACK) / 2
const BOARD = 0.032
const COLUMNS_PER_BAY = 6

// the heights of the boards: those that hold movies, and the low ones that hold only stacks
function boardsOf(wing: Wing) {
  const { rows, low } = shelvesOf(wing)
  const movie = rows.map((y) => y - CASE.height / 2)
  return { movie, low, all: [...low, ...movie] }
}

type Box = { position: [number, number, number]; scale: [number, number, number]; color?: string }

// many boxes drawn in one go
function Boxes({ boxes, geometry, children }: {
  boxes: Box[]
  geometry?: THREE.BufferGeometry
  children: React.ReactNode
}) {
  const ref = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    // nothing is drawn for an empty list, as with price tags outside the rental shop
    if (!mesh) return
    const matrix = new THREE.Matrix4()
    const rotation = new THREE.Quaternion()
    const color = new THREE.Color()
    boxes.forEach((box, i) => {
      matrix.compose(new THREE.Vector3(...box.position), rotation, new THREE.Vector3(...box.scale))
      mesh.setMatrixAt(i, matrix)
      if (box.color) mesh.setColorAt(i, color.set(box.color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [boxes])

  if (!boxes.length) return null
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, boxes.length]}>
      {geometry ? null : <boxGeometry />}
      {children}
    </instancedMesh>
  )
}

const SPINE_COLORS = [
  '#1b1b1f', '#1b1b1f', '#26262b', '#a3161c', '#e9e6dc', '#1d4f91',
  '#d9a514', '#126b57', '#6d2077', '#c8551a', '#7f8b95',
]

// a box without its back and underside, which are never seen on a shelf
function createSpineGeometry() {
  const geometry = new THREE.BoxGeometry()
  const index = [...geometry.index!.array]
  geometry.setIndex([...index.slice(0, 18), ...index.slice(24, 30)])
  geometry.clearGroups()
  return geometry
}
let spineGeometry: THREE.BufferGeometry | null = null

// cuts a long or tall box into short pieces, so the light can vary along it
function inPieces({ position: [x, y, z], scale: [w, h, d], color }: Box): Box[] {
  const columns = Math.ceil(w / (LIGHT_DETAIL * 1.4))
  const rows = Math.ceil(h / (LIGHT_DETAIL * 1.8))
  return Array.from({ length: columns * rows }, (_, i) => ({
    position: [
      x - w / 2 + ((i % columns) + 0.5) * (w / columns),
      y - h / 2 + (Math.floor(i / columns) + 0.5) * (h / rows),
      z,
    ],
    scale: [w / columns, h / rows, d],
    color,
  }))
}

// The stacks of cases seen from their spines. They are plain decoration, not movies.
function makeSpines(run: ShelfRun, movieSlots: Set<string>, seed: number) {
  const random = createRandom(seed)
  const spines: Box[] = []
  // box sets in the winners' gallery are all black and gold
  const colors = run.edge.wing === 'winners' ? ['#14100c', '#14100c', '#7a5c1e', '#c9a54a', '#3d0c10'] : SPINE_COLORS
  const pick = () => colors[Math.floor(random() * colors.length)]

  // a few cases of the same colour family standing side by side, starting at u
  const cluster = (u: number, count: number, boardTop: number, limit: number) => {
    const color = pick()
    const height = 0.27 + random() * 0.045
    for (let i = 0; i < count; i++) {
      const width = 0.026 + random() * 0.01
      if (u + width > limit) break
      spines.push({
        position: [u + width / 2, boardTop + height / 2, -0.035 + (random() - 0.5) * 0.012],
        scale: [width * 0.9, height, 0.17],
        color: random() > 0.8 ? pick() : color,
      })
      u += width
    }
    return u
  }

  const boards = boardsOf(run.edge.wing)
  // low shelves: packed with stacks, with a little air between them
  for (const top of boards.low) {
    let u = 0.05
    while (u < run.length - 0.08) u = cluster(u, 2 + Math.floor(random() * 8), top, run.length - 0.05) + 0.035 + random() * 0.1
  }

  boards.movie.forEach((top, row) => {
    // in some of the gaps between two movies stands a short stack
    for (let column = 1; column < run.columns; column++) {
      if (random() > 0.3) continue
      const count = 1 + Math.floor(random() * 3)
      const center = column * COLUMN_SPACING
      const u = run.reverse ? run.length - center : center
      // the lamps and props need their places by the uprights
      if (hasDecor(run.category) && DECOR_COLUMNS.some((c) => Math.abs(u - c * COLUMN_SPACING) < 0.01)) continue
      cluster(u - count * 0.016, count, top, u + 0.07)
    }
    // places without a movie get stacks, so no shelf looks empty
    for (let column = 0; column < run.columns; column++) {
      if (!movieSlots.has(`${column}:${row}`)) {
        cluster(columnCenter(run, column) - 0.15, 5 + Math.floor(random() * 4), top, columnCenter(run, column) + 0.16)
      }
    }
  })
  return spines
}

export default function Gondola({ run, movieSlots, seed }: { run: ShelfRun; movieSlots: Set<string>; seed: number }) {
  const length = run.length
  const theme = THEMES[run.edge.wing]
  const backing = useSharedTexture(theme.backing.key, theme.backing.draw, length, 1)
  const wood = useSharedTexture(woodGrain.key, woodGrain.draw, length / 1.6, 1)
  const header = useSharedTexture(
    `header-${run.category}`, () => createHeaderTexture(run.category), Math.max(1, Math.round(length / 2.4)), 1)
  const spineMap = useSharedTexture('stack-spine', createStackSpineTexture)

  const parts = useMemo(() => {
    const along = (y: number, height: number, depth: number, z: number): Box =>
      ({ position: [length / 2, y, z], scale: [length, height, depth] })

    const frame: Box[] = [
      along(0.05, 0.1, DEPTH - 0.04, MIDDLE - 0.02), // kick plate
      along(CABINET_TOP, 0.05, DEPTH, MIDDLE),
    ]
    const lips: Box[] = []
    const tops: Box[] = []
    const boards = boardsOf(run.edge.wing)
    for (const top of boards.all) {
      frame.push(along(top - BOARD / 2, BOARD, DEPTH, MIDDLE))
      lips.push(along(top - BOARD / 2, 0.042, 0.012, SHELF_FRONT + 0.004))
      tops.push(along(top + 0.001, 0.002, DEPTH - 0.016, MIDDLE - 0.006))
    }

    // little price labels clipped to the shelf edges
    const random = createRandom(seed + 91)
    const tags: Box[] = []
    for (const top of theme.priceTags ? boards.movie : []) {
      for (let column = 0; column < run.columns; column++) {
        if (random() > 0.7) continue
        tags.push({
          position: [columnCenter(run, column), top - 0.016, SHELF_FRONT + 0.012],
          scale: [0.075, 0.028, 0.002],
          color: random() > 0.82 ? '#ffd21f' : random() > 0.35 ? '#d3131b' : '#f2f0e8',
        })
      }
    }

    // uprights between the bays, and a side panel at each end
    const bays = Math.ceil(run.columns / COLUMNS_PER_BAY)
    for (let i = 1; i < bays; i++) {
      frame.push({
        position: [i * COLUMNS_PER_BAY * COLUMN_SPACING, CABINET_TOP / 2, -SHELF_BACK + 0.025],
        scale: [0.045, CABINET_TOP, 0.03],
      })
    }
    for (const u of [0.015, length - 0.015]) {
      frame.push({ position: [u, CABINET_TOP / 2, MIDDLE - 0.01], scale: [0.03, CABINET_TOP, DEPTH - 0.02] })
    }

    // the wall above the cabinet, boards, shelf tops, edges and price tags share one material,
    // so they are drawn together
    const paint = (boxes: Box[], color: string) => boxes.map((box) => ({ color, ...box }))
    const wall: Box = {
      position: [length / 2, (CABINET_TOP + CEILING_HEIGHT) / 2, -SHELF_BACK - 0.008],
      scale: [length, CEILING_HEIGHT - CABINET_TOP, 0.006],
      color: '#141416',
    }
    const woodwork = [
      ...[wall, ...paint(frame, theme.frame.color), ...paint(lips, theme.lip), ...paint(tops, theme.shelfTop)]
        .flatMap(inPieces),
      ...tags,
    ]

    return { woodwork, spines: makeSpines(run, movieSlots, seed) }
  }, [run, movieSlots, seed, length, theme])

  const decor = runDecor(run.category, length)
  spineGeometry ??= createSpineGeometry()

  return (
    <group position={run.position} rotation={[0, run.rotation, 0]}>
      <mesh position={[length / 2, CABINET_TOP / 2, -SHELF_BACK + 0.006]}>
        <planeGeometry args={[length, CABINET_TOP, lightSegments(length), lightSegments(CABINET_TOP)]} />
        <StoreSurface map={backing} />
      </mesh>

      <Boxes boxes={parts.woodwork}>
        <StoreSurface
          copies="coloured"
          shine={theme.frame.shine}
          glow={run.edge.wing === 'winners' ? 0.04 : 0}
          map={theme.frame.wood ? wood : undefined}
        />
      </Boxes>
      <Boxes boxes={parts.spines} geometry={spineGeometry}>
        <StoreSurface copies="coloured" map={spineMap} shine={0.14} />
      </Boxes>

      {/* section header above the top shelf */}
      <mesh position={[length / 2, CABINET_TOP + 0.23, -0.07]}>
        <planeGeometry args={[length, 0.42, lightSegments(length), 2]} />
        <StoreSurface map={header} glow={theme.neon ? 0.45 : 0.2} shine={0.08} />
      </mesh>
      {decor && <DecorMeshes shapes={decor} />}
      {theme.neon && (
        <mesh position={[length / 2, CABINET_TOP + 0.015, -0.055]}>
          <boxGeometry args={[length, 0.014, 0.014]} />
          <meshBasicMaterial color={theme.neon} toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}
