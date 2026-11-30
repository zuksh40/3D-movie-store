import { useMemo } from 'react'
import type { Category } from '../lib/movies'
import {
  CASE_X, CEILING_HEIGHT, COLUMN_SPACING, OUTER_X, SHELF_FRONT, type StoreLayout,
} from './dimensions'
import Culled from './Culled'
import Gondola from './Gondola'
import { StoreSurface } from './lighting'
import { createCeilingTexture, createExitTexture, createFloorTexture, createSignTexture } from './textures'
import { useDrawnTexture, useSharedTexture } from './useTexture'

type Rect = { x: number; z: number; width: number; depth: number }

function FloorAndCeiling({ x, z, width, depth }: Rect) {
  const floor = useDrawnTexture(createFloorTexture, width / 1.2, depth / 1.2)
  const ceiling = useDrawnTexture(createCeilingTexture, width / 0.6, depth / 0.6)
  return (
    <>
      <mesh position={[x, 0, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <StoreSurface map={floor} />
      </mesh>
      <mesh position={[x, CEILING_HEIGHT, z]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        {/* a faint glow keeps the tiles visible between the lights */}
        <StoreSurface map={ceiling} glow={0.035} />
      </mesh>
    </>
  )
}

function Wall({ position, rotation, width }: { position: [number, number]; rotation: number; width: number }) {
  return (
    <mesh position={[position[0], CEILING_HEIGHT / 2, position[1]]} rotation={[0, rotation, 0]}>
      <planeGeometry args={[width, CEILING_HEIGHT]} />
      <StoreSurface color="#3a362e" />
    </mesh>
  )
}

type Arrow = 'left' | 'right' | null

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
      <mesh>
        <boxGeometry args={[width + 0.015, height + 0.015, 0.016]} />
        <StoreSurface color="#0c0c0e" />
      </mesh>
      {[front, back].map((map, i) => (
        <mesh key={i} position={[0, 0, i === 0 ? 0.01 : -0.01]} rotation={[0, i * Math.PI, 0]}>
          <planeGeometry args={[width, height]} />
          <StoreSurface map={map} glow={0.55} />
        </mesh>
      ))}
      {[-width * 0.4, width * 0.4].map((x) => (
        <mesh key={x} position={[x, (CEILING_HEIGHT - y + height / 2) / 2, 0]}>
          <cylinderGeometry args={[0.004, 0.004, CEILING_HEIGHT - y - height / 2]} />
          <StoreSurface color="#8d9196" shine={0.5} />
        </mesh>
      ))}
    </group>
  )
}

// glows through the dark at the far end of an aisle
function ExitSign({ position, rotation }: { position: [number, number]; rotation: number }) {
  const map = useSharedTexture('exit', createExitTexture)
  return (
    <mesh position={[position[0], 2.72, position[1]]} rotation={[0, rotation, 0]}>
      <planeGeometry args={[0.42, 0.16]} />
      <meshBasicMaterial map={map} fog={false} toneMapped={false} color="#9a9a9a" />
    </mesh>
  )
}

export default function Room({ layout }: { layout: StoreLayout }) {
  const { runs, placements, turns, junctions, stretches, mainEnd, half, length } = layout
  const turnLength = Math.abs(turns[0].endX) - OUTER_X
  // empty floor between the last shelf and the wall that closes an aisle
  const gap = mainEnd - half

  // which places on each run hold a movie
  const occupied = useMemo(() => runs.map((run) => new Set(
    placements.filter((p) => p.run === run).map((p) => {
      const along = run.reverse ? run.length - p.u : p.u
      return `${Math.round(along / COLUMN_SPACING - 0.5)}:${p.row}`
    }))), [runs, placements])

  const post = OUTER_X - CASE_X + SHELF_FRONT
  const postAt = (CASE_X - SHELF_FRONT + OUTER_X) / 2

  return (
    <group>
      <FloorAndCeiling x={0} z={0} width={OUTER_X * 2} depth={mainEnd * 2} />
      <Wall position={[0, mainEnd]} rotation={Math.PI} width={OUTER_X * 2} />
      <Wall position={[0, -mainEnd]} rotation={0} width={OUTER_X * 2} />
      <ExitSign position={[0, -mainEnd + 0.02]} rotation={0} />
      {/* short walls beside the main aisle's two ends */}
      {[-1, 1].map((side) => [-1, 1].map((end) => (
        <Wall
          key={`${side}:${end}`}
          position={[side * OUTER_X, end * (half + gap / 2)]}
          rotation={(-side * Math.PI) / 2}
          width={gap}
        />
      )))}

      {turns.map((turn) => (
        <group key={turn.category}>
          <FloorAndCeiling x={turn.side * (OUTER_X + turnLength / 2)} z={turn.z} width={turnLength} depth={OUTER_X * 2} />
          <Wall position={[turn.endX, turn.z]} rotation={(-turn.side * Math.PI) / 2} width={OUTER_X * 2} />
          {[-1, 1].map((across) => (
            <Wall
              key={across}
              position={[turn.endX - (turn.side * gap) / 2, turn.z + across * OUTER_X]}
              rotation={across === 1 ? Math.PI : 0}
              width={gap}
            />
          ))}
          <ExitSign position={[turn.endX - turn.side * 0.02, turn.z]} rotation={(-turn.side * Math.PI) / 2} />
          <HangingSign position={[turn.side * 3.6, turn.z]} rotation={(-turn.side * Math.PI) / 2} category={turn.category} />
          {/* at the junction, pointing the way from whichever side the visitor comes */}
          <HangingSign
            position={[turn.side * 0.5, turn.z + 0.5]}
            category={turn.category}
            frontArrow={turn.side === -1 ? 'left' : 'right'}
            backArrow={turn.side === -1 ? 'right' : 'left'}
          />
        </group>
      ))}

      {/* corner posts where the aisles meet */}
      {junctions.map((z) => [-1, 1].map((x) => [-1, 1].map((end) => (
        <mesh key={`${z}:${x}:${end}`} position={[x * postAt, CEILING_HEIGHT / 2, z + end * postAt]}>
          <boxGeometry args={[post, CEILING_HEIGHT, post]} />
          <StoreSurface color="#77746a" />
        </mesh>
      ))))}

      {runs.map((run, i) => (
        <Culled key={run.key} run={run}>
          <Gondola run={run} movieSlots={occupied[i]} seed={101 + i * 17} />
        </Culled>
      ))}

      {/* section names over the main aisle */}
      {[stretches[0][0] - 3.4, stretches[1][0] - length / 2].map((z) => (
        <group key={z}>
          <HangingSign position={[-0.5, z]} category="comedy" />
          <HangingSign position={[0.5, z]} category="action" />
        </group>
      ))}
      <HangingSign position={[0, stretches[2][0] - 2.4]} category="thriller" width={1.1} />
    </group>
  )
}
