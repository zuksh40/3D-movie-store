import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import {
  CABINET_BACK_X, CABINET_FRONT_X, CASE, CEILING_HEIGHT, COLUMN_SPACING, ROW_HEIGHTS,
} from './dimensions'
import { createCarpetTexture, createCeilingTexture, createWoodTexture } from './textures'

const ROOM_HALF_WIDTH = CABINET_BACK_X + 0.02
const BOARD = 0.04
// a shelf board's top surface is where the bottom of its row of cases rests
const boardTop = (rowHeight: number) => rowHeight - CASE.height / 2
const CUPBOARD_HEIGHT = boardTop(ROW_HEIGHTS[0])
const CABINET_TOP = ROW_HEIGHTS[ROW_HEIGHTS.length - 1] + CASE.height / 2 + 0.1
const COLUMNS_PER_BAY = 6
const LIGHT_SPACING = 2.4

function useRepeated(create: () => THREE.Texture, x: number, y: number) {
  const texture = useMemo(() => {
    const map = create()
    map.repeat.set(x, y)
    return map
  }, [create, x, y])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

function Cabinet({ side, shelfLength }: { side: 1 | -1; shelfLength: number }) {
  const length = shelfLength + 0.1
  const depth = CABINET_BACK_X - CABINET_FRONT_X
  const centerX = side * (CABINET_FRONT_X + depth / 2)
  const wood = useRepeated(createWoodTexture, length / 1.6, 1)
  const trim = useRepeated(createWoodTexture, 1, 1)

  const bays = Math.ceil(shelfLength / (COLUMNS_PER_BAY * COLUMN_SPACING))
  // upright posts sit in the gaps between cases, and at both ends
  const posts = Array.from({ length: bays + 1 }, (_, i) =>
    shelfLength / 2 - Math.min(i * COLUMNS_PER_BAY * COLUMN_SPACING, shelfLength))

  return (
    <group>
      {/* back panel */}
      <mesh position={[side * (CABINET_BACK_X - 0.02), CABINET_TOP / 2, 0]}>
        <boxGeometry args={[0.04, CABINET_TOP, length]} />
        <meshStandardMaterial map={wood} color="#a88b78" />
      </mesh>

      {/* closed cupboard under the lowest shelf */}
      <mesh position={[centerX, (CUPBOARD_HEIGHT - BOARD) / 2, 0]}>
        <boxGeometry args={[depth, CUPBOARD_HEIGHT - BOARD, length]} />
        <meshStandardMaterial map={wood} color="#c9b2a0" />
      </mesh>

      {/* shelf boards, and the cabinet's top */}
      {[...ROW_HEIGHTS.map(boardTop), CABINET_TOP].map((top) => (
        <mesh key={top} position={[centerX - side * 0.015, top - BOARD / 2, 0]}>
          <boxGeometry args={[depth + 0.03, BOARD, length]} />
          <meshStandardMaterial map={wood} />
        </mesh>
      ))}

      {posts.map((z) => (
        <mesh key={z} position={[centerX - side * 0.01, CABINET_TOP / 2, z]}>
          <boxGeometry args={[depth + 0.02, CABINET_TOP, 0.045]} />
          <meshStandardMaterial map={trim} color="#d8c4b4" />
        </mesh>
      ))}
    </group>
  )
}

function CeilingLights({ halfLength }: { halfLength: number }) {
  const count = Math.max(1, Math.floor((halfLength * 2) / LIGHT_SPACING))
  return Array.from({ length: count }, (_, i) => (
    <group key={i} position={[0, CEILING_HEIGHT - 0.01, (i - (count - 1) / 2) * LIGHT_SPACING]}>
      {/* metal frame */}
      <mesh>
        <boxGeometry args={[0.72, 0.015, 1.32]} />
        <meshStandardMaterial color="#9ca0a4" />
      </mesh>
      {/* glowing panel with two dividers, like a hospital light */}
      <mesh position={[0, -0.01, 0]}>
        <boxGeometry args={[0.64, 0.01, 1.24]} />
        <meshBasicMaterial color="#fbfdff" toneMapped={false} />
      </mesh>
      {[-0.107, 0.107].map((x) => (
        <mesh key={x} position={[x, -0.017, 0]}>
          <boxGeometry args={[0.012, 0.004, 1.24]} />
          <meshBasicMaterial color="#c3c9cf" />
        </mesh>
      ))}
    </group>
  ))
}

export default function Room({ shelfLength, halfLength }: { shelfLength: number; halfLength: number }) {
  const width = ROOM_HALF_WIDTH * 2
  const length = halfLength * 2
  const carpet = useRepeated(createCarpetTexture, width, length)
  const ceiling = useRepeated(createCeilingTexture, width / 0.6, length / 0.6)

  return (
    <group>
      {/* bright, even light, as from many ceiling panels */}
      <hemisphereLight args={['#ffffff', '#8d7468', 1.7]} />
      <directionalLight position={[0.4, 3, 1]} intensity={0.6} />

      {/* red carpet with a thin gold border along each side */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial map={carpet} roughness={1} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (CABINET_FRONT_X - 0.14), 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.035, length]} />
          <meshStandardMaterial color="#c9a24a" roughness={0.7} />
        </mesh>
      ))}

      <mesh position={[0, CEILING_HEIGHT, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial map={ceiling} emissive="#ffffff" emissiveMap={ceiling} emissiveIntensity={0.15} />
      </mesh>
      <CeilingLights halfLength={halfLength} />

      {/* side and end walls */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * ROOM_HALF_WIDTH, CEILING_HEIGHT / 2, 0]} rotation={[0, (-side * Math.PI) / 2, 0]}>
            <planeGeometry args={[length, CEILING_HEIGHT]} />
            <meshStandardMaterial color="#e4ded2" />
          </mesh>
          <mesh position={[0, CEILING_HEIGHT / 2, side * halfLength]} rotation={[0, side === 1 ? Math.PI : 0, 0]}>
            <planeGeometry args={[width, CEILING_HEIGHT]} />
            <meshStandardMaterial color="#e4ded2" />
          </mesh>
        </group>
      ))}

      <Cabinet side={-1} shelfLength={shelfLength} />
      <Cabinet side={1} shelfLength={shelfLength} />
    </group>
  )
}
