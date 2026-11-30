import { memo, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Category } from '../lib/movies'
import {
  CASE_X, CEILING_HEIGHT, COLUMN_SPACING, OUTER_X, PITCH, RUN_LENGTH, SHELF_FRONT,
  crossingPoint, type CrossingInfo, type Direction, type Edge, type StoreLayout, type Wing,
} from './dimensions'
import Culled from './Culled'
import { DecorMeshes } from './Decor'
import { postLanterns } from './decorShapes'
import Gondola from './Gondola'
import { StoreSurface, lightSegments } from './lighting'
import {
  SECTION_STYLE, createArchTexture, createExitTexture, createSignTexture,
} from './textures'
import { THEMES } from './themes'
import { useSharedTexture } from './useTexture'

const WIDTH = OUTER_X * 2

// floor and ceiling of one piece of the grid; `depth` runs from front to back before turning
function FloorAndCeiling({ x, z, depth, turned = false, wing }: {
  x: number
  z: number
  depth: number
  turned?: boolean
  wing: Wing
}) {
  const { floor, ceiling } = THEMES[wing]
  const size = `${depth.toFixed(2)}`
  const floorMap = useSharedTexture(`${floor.key}-${size}`, floor.draw, WIDTH / floor.tile, depth / floor.tile)
  const ceilingMap = useSharedTexture(
    `${ceiling.key}-${size}`, ceiling.draw, WIDTH / ceiling.tile, depth / ceiling.tile)

  return (
    <group position={[x, 0, z]} rotation={[0, turned ? Math.PI / 2 : 0, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[WIDTH, depth, lightSegments(WIDTH), lightSegments(depth)]} />
        <StoreSurface map={floorMap} />
      </mesh>
      <mesh position={[0, CEILING_HEIGHT, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[WIDTH, depth, lightSegments(WIDTH), lightSegments(depth)]} />
        {/* a faint glow keeps the tiles visible between the lights */}
        <StoreSurface map={ceilingMap} glow={ceiling.glow} />
      </mesh>
    </group>
  )
}

function Wall({ position, rotation, width, color }: {
  position: [number, number]
  rotation: number
  width: number
  color: string
}) {
  return (
    <mesh position={[position[0], CEILING_HEIGHT / 2, position[1]]} rotation={[0, rotation, 0]}>
      <planeGeometry args={[width, CEILING_HEIGHT, lightSegments(width), lightSegments(CEILING_HEIGHT)]} />
      <StoreSurface color={color} />
    </mesh>
  )
}

type Arrow = 'left' | 'right' | null

const hardware = new Map<string, THREE.BufferGeometry>()

// the edge of a hanging board and its two rods; `drop` is how far below the ceiling the board hangs
function signHardware(width: number, drop: number) {
  const key = `${width}:${drop}`
  let shape = hardware.get(key)
  if (!shape) {
    const height = width * 0.28
    const painted = (geometry: THREE.BufferGeometry, hex: string) => {
      const color = new THREE.Color(hex)
      const count = geometry.attributes.position.count
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(
        Array.from({ length: count }, () => [color.r, color.g, color.b]).flat(), 3))
      return geometry
    }
    const rod = drop - height / 2
    shape = mergeGeometries([
      painted(new THREE.BoxGeometry(width + 0.015, height + 0.015, 0.016), '#0c0c0e'),
      ...[-width * 0.4, width * 0.4].map((x) =>
        painted(new THREE.CylinderGeometry(0.004, 0.004, rod, 8).translate(x, height / 2 + rod / 2, 0), '#8d9196')),
    ])
    hardware.set(key, shape)
  }
  return shape
}

// a board hanging on two rods, readable from both sides
function HangingSign({ position, rotation = 0, category, width = 0.92, frontArrow = null, backArrow = null }: {
  position: [number, number]
  rotation?: number
  category: Category
  width?: number
  frontArrow?: Arrow
  backArrow?: Arrow
}) {
  const front = useSharedTexture(`sign-${category}-${frontArrow}`, () => createSignTexture(category, frontArrow))
  const back = useSharedTexture(`sign-${category}-${backArrow}`, () => createSignTexture(category, backArrow))
  const height = width * 0.28
  const y = 2.64

  return (
    <group position={[position[0], y, position[1]]} rotation={[0, rotation, 0]}>
      {/* the board's edge and both rods, in one shape */}
      <mesh geometry={signHardware(width, CEILING_HEIGHT - y)}>
        <StoreSurface vertexColors shine={0.3} />
      </mesh>
      {[front, back].map((map, i) => (
        <mesh key={i} position={[0, 0, i === 0 ? 0.01 : -0.01]} rotation={[0, i * Math.PI, 0]}>
          <planeGeometry args={[width, height]} />
          <StoreSurface map={map} glow={0.55} />
        </mesh>
      ))}
    </group>
  )
}

// a lit frame across the way into a wing
function Archway({ position, rotation, title, subtitle, color, frame }: {
  position: [number, number]
  rotation: number
  title: string
  subtitle: string
  color: string
  frame: string
}) {
  const map = useSharedTexture(`arch-${title}`, () => createArchTexture(title, subtitle, color))
  const inner = CASE_X - SHELF_FRONT

  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, rotation, 0]}>
      {[-inner - 0.05, inner + 0.05].map((x) => (
        <group key={x} position={[x, CEILING_HEIGHT / 2, 0]}>
          <mesh>
            <boxGeometry args={[0.12, CEILING_HEIGHT, 0.14, 1, lightSegments(CEILING_HEIGHT), 1]} />
            <StoreSurface color={frame} shine={0.4} />
          </mesh>
          <mesh position={[x > 0 ? -0.062 : 0.062, 0, 0]}>
            <boxGeometry args={[0.012, CEILING_HEIGHT - 0.1, 0.03]} />
            <meshBasicMaterial color={color} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.72, 0]}>
        <boxGeometry args={[inner * 2 + 0.22, 0.5, 0.1]} />
        <StoreSurface color={frame} />
      </mesh>
      {[1, -1].map((face) => (
        <mesh key={face} position={[0, 2.72, face * 0.056]} rotation={[0, face === 1 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[inner * 2, 0.46]} />
          <meshBasicMaterial map={map} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

// which wall of the crossing's square closes each direction
const WALLS: Record<Direction, { dx: number; dz: number; rotation: number }> = {
  north: { dx: 0, dz: -1, rotation: 0 },
  south: { dx: 0, dz: 1, rotation: Math.PI },
  west: { dx: -1, dz: 0, rotation: Math.PI / 2 },
  east: { dx: 1, dz: 0, rotation: -Math.PI / 2 },
}
const CORNERS: [number, number, Direction, Direction][] = [
  [-1, -1, 'west', 'north'], [1, -1, 'east', 'north'], [-1, 1, 'west', 'south'], [1, 1, 'east', 'south'],
]

// the way in at the first crossing opens onto the entrance hall, which has no shelving
const leadsToShelves = (crossing: CrossingInfo, direction: Direction) =>
  crossing.open[direction] && !(crossing.key === '0,0' && direction === 'south')

function CrossingPiece({ crossing }: { crossing: CrossingInfo }) {
  const theme = THEMES[crossing.wing]
  const post = OUTER_X - CASE_X + SHELF_FRONT
  const postAt = (CASE_X - SHELF_FRONT + OUTER_X) / 2
  const posts = useMemo(() => {
    const boxes = CORNERS
      .filter(([, , a, b]) => leadsToShelves(crossing, a) || leadsToShelves(crossing, b))
      .map(([x, z]) => new THREE.BoxGeometry(post, CEILING_HEIGHT, post, 1, lightSegments(CEILING_HEIGHT), 1)
        .translate(crossing.x + x * postAt, CEILING_HEIGHT / 2, crossing.z + z * postAt))
    if (!boxes.length) return null
    const joined = mergeGeometries(boxes)
    boxes.forEach((box) => box.dispose())
    return joined
  }, [crossing, post, postAt])
  useEffect(() => () => posts?.dispose(), [posts])
  // a lantern on each of the two far posts, which face whoever is coming up the aisle
  const spots = ([-1, 1] as const)
    .filter((x) => leadsToShelves(crossing, 'north') || leadsToShelves(crossing, x === -1 ? 'west' : 'east'))
    .map((x): [number, number] => [crossing.x + x * postAt, crossing.z - postAt + post / 2])
  const lanterns = crossing.wing === 'series' || !spots.length ? null
    : postLanterns(spots, crossing.wing === 'winners' ? '#c9a54a' : '#14120f', '#ffbd68')

  return (
    <Culled from={crossing.at}>
      <FloorAndCeiling x={crossing.x} z={crossing.z} depth={WIDTH} wing={crossing.wing} />
      {(Object.keys(WALLS) as Direction[]).filter((d) => !crossing.open[d]).map((direction) => {
        const wall = WALLS[direction]
        return (
          <Wall
            key={direction}
            position={[crossing.x + wall.dx * OUTER_X, crossing.z + wall.dz * OUTER_X]}
            rotation={wall.rotation}
            width={WIDTH}
            color={theme.wall}
          />
        )
      })}
      {/* corner posts finish off the shelving wherever an aisle leaves */}
      {posts && (
        <mesh geometry={posts}>
          <StoreSurface color={theme.post} />
        </mesh>
      )}
      {lanterns && <DecorMeshes shapes={lanterns} />}
    </Culled>
  )
}

// floor, shelving and signs of one aisle
function AislePiece({ edge, layout, occupied }: {
  edge: Edge
  layout: StoreLayout
  occupied: Map<string, Set<string>>
}) {
  const [x, z] = crossingPoint(edge.from)
  const middle: [number, number] = edge.vertical ? [x, z - PITCH / 2] : [x + PITCH / 2, z]
  const runs = layout.runs.filter((run) => run.edge === edge)
  const [first, second] = edge.sides
  // vertical aisles read left to right; horizontal ones show the far side's name first
  const rotation = edge.vertical ? 0 : Math.PI / 2
  const names = first === second
    ? [{ category: first, offset: 0 }]
    : edge.vertical
      ? [{ category: first, offset: -0.5 }, { category: second, offset: 0.5 }]
      : [{ category: first, offset: -0.5 }, { category: second, offset: 0.5 }]

  return (
    <Culled from={edge.from} to={edge.to}>
      <FloorAndCeiling x={middle[0]} z={middle[1]} depth={RUN_LENGTH} turned={!edge.vertical} wing={edge.wing} />
      {runs.map((run) => (
        <Gondola key={run.key} run={run} movieSlots={occupied.get(run.key)!} seed={101 + layout.runs.indexOf(run) * 17} />
      ))}
      {names.map(({ category, offset }) => (
        <HangingSign
          key={category}
          position={edge.vertical ? [middle[0] + offset, middle[1] + 1.4] : [middle[0] + 1.4, middle[1] + offset]}
          rotation={rotation}
          category={category}
          width={first === second ? 1.1 : 0.92}
        />
      ))}
    </Culled>
  )
}

// where an aisle leaves a crossing, signs point the way to it
function TurnSigns({ layout }: { layout: StoreLayout }) {
  // only crossings on the main aisle have turnings to both sides
  return layout.crossings.filter((c) => c.at[0] === 0 && (c.open.west || c.open.east) && c.at[1] > 0).map((crossing) => {
    const sideAisle = (side: -1 | 1) => layout.edges.find((e) => !e.vertical && e.wing === 'movies'
      && e[side === -1 ? 'to' : 'from'][0] === 0 && e.from[1] === crossing.at[1])
    return (
      <Culled key={crossing.key} from={crossing.at}>
        {([-1, 1] as const).map((side) => {
          const edge = sideAisle(side)
          return edge && (
            <HangingSign
              key={side}
              position={[crossing.x + side * 0.5, crossing.z + 0.55]}
              category={edge.sides[0]}
              frontArrow={side === -1 ? 'left' : 'right'}
              backArrow={side === -1 ? 'right' : 'left'}
            />
          )
        })}
      </Culled>
    )
  })
}

function Room({ layout }: { layout: StoreLayout }) {
  const { runs, placements, edges, crossings, entranceEnd } = layout
  const exit = useSharedTexture('exit', createExitTexture)

  // which places on each run hold a movie
  const occupied = useMemo(() => new Map(runs.map((run) => [run.key, new Set(
    placements.filter((p) => p.run === run).map((p) => {
      const along = run.reverse ? run.length - p.u : p.u
      return `${Math.round(along / COLUMN_SPACING - 0.5)}:${p.row}`
    }))])), [runs, placements])

  const hall = entranceEnd - OUTER_X
  const [, thirdZ] = crossingPoint([0, 3])

  return (
    <group>
      {crossings.map((crossing) => <CrossingPiece key={crossing.key} crossing={crossing} />)}
      {edges.map((edge) => <AislePiece key={edge.key} edge={edge} layout={layout} occupied={occupied} />)}
      <TurnSigns layout={layout} />

      {/* the entrance hall */}
      <Culled from={[0, 0]}>
        <FloorAndCeiling x={0} z={OUTER_X + hall / 2} depth={hall} wing="movies" />
        <Wall position={[0, entranceEnd]} rotation={Math.PI} width={WIDTH} color={THEMES.movies.wall} />
        {[-1, 1].map((side) => (
          <Wall
            key={side}
            position={[side * OUTER_X, OUTER_X + hall / 2]}
            rotation={(-side * Math.PI) / 2}
            width={hall}
            color={THEMES.movies.wall}
          />
        ))}
        <mesh position={[0, 2.72, entranceEnd - 0.02]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.42, 0.16]} />
          <meshBasicMaterial map={exit} toneMapped={false} color="#9a9a9a" />
        </mesh>
      </Culled>

      {/* into the series wing, from either end */}
      <Culled from={[0, 0]}>
        <Archway position={[OUTER_X + 0.1, 0]} rotation={-Math.PI / 2} title="TV SERIES" subtitle="LATE NIGHT LOUNGE" color="#c58bff" frame="#1d1636" />
      </Culled>
      <Culled from={[1, 1]}>
        <Archway position={[PITCH + OUTER_X + 0.1, -PITCH]} rotation={-Math.PI / 2} title="TV SERIES" subtitle="LATE NIGHT LOUNGE" color="#c58bff" frame="#1d1636" />
      </Culled>
      {/* into the winners' gallery */}
      <Culled from={[0, 3]}>
        <Archway position={[0, thirdZ - OUTER_X - 0.1]} rotation={0} title="ACADEMY AWARDS" subtitle={`${SECTION_STYLE.oscar.label} GALLERY`} color="#ffd36b" frame="#17110a" />
      </Culled>
    </group>
  )
}

// redrawn only if the floor plan changes, not each time the screen around the store does
export default memo(Room)
