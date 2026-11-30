import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Winner } from '../lib/movies'
import Culled from './Culled'
import { CEILING_HEIGHT, ROOM, type StoreLayout } from './dimensions'
import { createRedCarpetTexture, createWinnersCeilingTexture } from './textures'
import {
  createAwardsPlaque, createDoorSign, createFeatureWall, createLightPool, createPlinthPlate,
  createPosterWall, createSceneWall,
} from './winnerTextures'

// The room at the end of the winners' aisle. It lights itself: its pictures glow like projections,
// and two spotlights pick out the figure in the middle.

const DOOR_HEIGHT = 2.35
const DOOR_OPENS_WITHIN = 3.4

function useWinner() {
  const [winner, setWinner] = useState<Winner | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/winner', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Winner request failed with status ${res.status}`)
        return res.json() as Promise<Winner>
      })
      .then(setWinner)
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error)
      })
    return () => controller.abort()
  }, [])
  return winner
}

// a picture drawn once its inputs are known, and freed afterwards
function useCanvas(create: () => THREE.Texture, key: unknown) {
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const texture = useMemo(create, [key])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

// a flat picture on a wall
function Picture({ map, width, height, position, rotation = 0, shade = '#ffffff' }: {
  map: THREE.Texture
  width: number
  height: number
  position: [number, number, number]
  rotation?: number
  shade?: string
}) {
  return (
    <mesh position={position} rotation={[0, rotation, 0]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={map} color={shade} toneMapped={false} fog={false} />
    </mesh>
  )
}

// A simple standing figure made of smooth shapes. It is not a likeness of the actor; the portrait
// and the plate say who it stands for.
function Figure() {
  const bronze = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8a6a3c', metalness: 0.65, roughness: 0.34 }), [])
  const coat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4d3a22', metalness: 0.55, roughness: 0.45 }), [])
  useEffect(() => () => {
    bronze.dispose()
    coat.dispose()
  }, [bronze, coat])

  // the outline of the body from hips to neck, spun around the upright axis
  const torso = useMemo(() => [
    [0, 0], [0.17, 0.01], [0.155, 0.12], [0.145, 0.22], [0.175, 0.38], [0.2, 0.5], [0.17, 0.57], [0.07, 0.61], [0, 0.61],
  ].map(([x, y]) => new THREE.Vector2(x, y)), [])

  const limb = (key: string, position: [number, number, number], radius: number, length: number, tilt: number, material: THREE.Material) => (
    <mesh key={key} position={position} rotation={[0, 0, tilt]} material={material}>
      <capsuleGeometry args={[radius, length, 8, 20]} />
    </mesh>
  )

  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* shoe, shin and thigh */}
          <mesh position={[side * 0.13, 0.035, 0.05]} scale={[1, 0.6, 1.8]} material={coat}>
            <sphereGeometry args={[0.065, 20, 14]} />
          </mesh>
          {limb('shin', [side * 0.125, 0.28, 0], 0.058, 0.38, side * 0.03, coat)}
          {limb('thigh', [side * 0.095, 0.69, 0], 0.074, 0.36, side * 0.06, coat)}
          {/* upper arm, forearm and hand */}
          {limb('arm', [side * 0.235, 1.27, 0], 0.052, 0.25, side * 0.17, coat)}
          {limb('forearm', [side * 0.278, 0.99, 0.015], 0.042, 0.25, side * 0.07, coat)}
          <mesh position={[side * 0.29, 0.8, 0.025]} scale={[0.8, 1.25, 0.65]} material={bronze}>
            <sphereGeometry args={[0.045, 18, 14]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.87, 0]} scale={[1.12, 1, 0.68]} material={coat}>
        <latheGeometry args={[torso, 36]} />
      </mesh>
      <mesh position={[0, 1.52, 0]} material={bronze}>
        <cylinderGeometry args={[0.052, 0.062, 0.1, 20]} />
      </mesh>
      <mesh position={[0, 1.65, 0.005]} scale={[0.88, 1.12, 0.95]} material={bronze}>
        <sphereGeometry args={[0.11, 32, 24]} />
      </mesh>
    </group>
  )
}

function Doors({ near }: { near: number }) {
  const left = useRef<THREE.Group>(null)
  const right = useRef<THREE.Group>(null)

  useFrame(({ camera }, dt) => {
    const open = Math.hypot(camera.position.x, camera.position.z - near) < DOOR_OPENS_WITHIN
    const target = open ? 1.75 : 0
    const ease = 1 - Math.exp(-Math.min(dt, 0.1) * 4)
    left.current!.rotation.y += (target - left.current!.rotation.y) * ease
    right.current!.rotation.y += (-target - right.current!.rotation.y) * ease
  })

  const width = ROOM.doorHalfWidth
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side === -1 ? left : right} position={[side * width, 0, near]}>
          <group position={[(-side * width) / 2, DOOR_HEIGHT / 2, 0]}>
            <mesh>
              <boxGeometry args={[width - 0.008, DOOR_HEIGHT, 0.06]} />
              <meshBasicMaterial color="#2c140c" />
            </mesh>
            {/* raised panels and a brass handle on both faces */}
            {[-1, 1].map((face) => (
              <group key={face} position={[0, 0, face * 0.034]}>
                {[0.52, -0.52].map((y) => (
                  <mesh key={y} position={[0, y, 0]}>
                    <boxGeometry args={[width - 0.2, 0.86, 0.006]} />
                    <meshBasicMaterial color="#3d1d11" />
                  </mesh>
                ))}
                <mesh position={[(-side * (width - 0.16)) / 2, 0, face * 0.025]}>
                  <boxGeometry args={[0.03, 0.34, 0.04]} />
                  <meshBasicMaterial color="#d8b14e" />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      ))}
    </>
  )
}

// the wall between the aisle and the room, with the doorway in it
function DoorWall({ near }: { near: number }) {
  const side = ROOM.halfWidth - ROOM.doorHalfWidth
  return (
    <>
      {[-1, 1].map((x) => (
        <mesh key={x} position={[x * (ROOM.doorHalfWidth + side / 2), CEILING_HEIGHT / 2, near]}>
          <boxGeometry args={[side, CEILING_HEIGHT, 0.04]} />
          <meshBasicMaterial color="#1d0a0c" />
        </mesh>
      ))}
      <mesh position={[0, (DOOR_HEIGHT + CEILING_HEIGHT) / 2, near]}>
        <boxGeometry args={[ROOM.doorHalfWidth * 2, CEILING_HEIGHT - DOOR_HEIGHT, 0.04]} />
        <meshBasicMaterial color="#1d0a0c" />
      </mesh>
      {/* gold surround */}
      {[-1, 1].map((x) => (
        <mesh key={x} position={[x * (ROOM.doorHalfWidth + 0.04), DOOR_HEIGHT / 2, near]}>
          <boxGeometry args={[0.07, DOOR_HEIGHT, 0.12]} />
          <meshBasicMaterial color="#a8842f" />
        </mesh>
      ))}
      <mesh position={[0, DOOR_HEIGHT + 0.03, near]}>
        <boxGeometry args={[ROOM.doorHalfWidth * 2 + 0.15, 0.07, 0.12]} />
        <meshBasicMaterial color="#a8842f" />
      </mesh>
    </>
  )
}

function Interior({ winner, layout }: { winner: Winner; layout: StoreLayout }) {
  const { near, far, centerZ } = layout.room
  const leftWall = useCanvas(() => createSceneWall(winner.scenes.slice(0, 3)), winner)
  const rightWall = useCanvas(() => createSceneWall(winner.scenes.slice(4, 7)), winner)
  const featureWall = useCanvas(() => createFeatureWall(winner), winner)
  const plaque = useCanvas(() => createAwardsPlaque(winner), winner)
  const poster = useCanvas(() => createPosterWall(winner), winner)
  const plate = useCanvas(() => createPlinthPlate(winner), winner)
  const pool = useCanvas(() => createLightPool(), 'pool')
  const carpet = useCanvas(() => {
    const map = createRedCarpetTexture()
    map.repeat.set((ROOM.halfWidth * 2) / 1.2, ROOM.depth / 1.2)
    return map
  }, 'carpet')
  const ceiling = useCanvas(() => {
    const map = createWinnersCeilingTexture()
    map.repeat.set((ROOM.halfWidth * 2) / 1.2, ROOM.depth / 1.2)
    return map
  }, 'ceiling')

  const [spotTarget] = useState(() => new THREE.Object3D())
  const wallHeight = 2.85

  return (
    <group>
      <mesh position={[0, 0, centerZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[ROOM.halfWidth * 2, ROOM.depth]} />
        <meshBasicMaterial map={carpet} color="#8a8a8a" fog={false} />
      </mesh>
      <mesh position={[0, CEILING_HEIGHT, centerZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[ROOM.halfWidth * 2, ROOM.depth]} />
        <meshBasicMaterial map={ceiling} fog={false} />
      </mesh>
      {/* pools of light under the figure and along the walls */}
      {([[0, centerZ, 3.4], [-3.4, centerZ, 2.6], [3.4, centerZ, 2.6], [0, far + 1.3, 3]] as const).map(([x, z, size]) => (
        <mesh key={`${x}:${z}`} position={[x, 0.004, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[size, size]} />
          <meshBasicMaterial map={pool} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
      ))}

      {[-1, 1].map((x) => (
        <group key={x}>
          <mesh position={[x * (ROOM.halfWidth + 0.01), CEILING_HEIGHT / 2, centerZ]} rotation={[0, (-x * Math.PI) / 2, 0]}>
            <planeGeometry args={[ROOM.depth, CEILING_HEIGHT]} />
            <meshBasicMaterial color="#0b0807" fog={false} />
          </mesh>
          <Picture
            map={x === -1 ? leftWall : rightWall}
            width={ROOM.depth - 0.3} height={wallHeight} shade="#d4d4d4"
            position={[x * (ROOM.halfWidth - 0.01), wallHeight / 2 + 0.06, centerZ]}
            rotation={(-x * Math.PI) / 2}
          />
        </group>
      ))}
      <Picture map={featureWall} width={ROOM.halfWidth * 2} height={wallHeight + 0.15} position={[0, (wallHeight + 0.15) / 2, far]} />
      {/* beside the door, seen on the way out */}
      <Picture map={plaque} width={1.9} height={1.4} position={[-2.5, 1.6, near - 0.03]} rotation={Math.PI} />
      <Picture map={poster} width={1.15} height={1.72} position={[2.4, 1.55, near - 0.03]} rotation={Math.PI} />

      {/* the stand and the figure of the lead */}
      <group position={[0, 0, centerZ]}>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.55, 0.62, 0.28, 48]} />
          <meshBasicMaterial color="#150f09" fog={false} />
        </mesh>
        <mesh position={[0, 0.285, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.55, 0.014, 12, 64]} />
          <meshBasicMaterial color="#e0b850" fog={false} />
        </mesh>
        <Picture map={plate} width={0.64} height={0.16} position={[0, 0.14, 0.625]} />
        <group position={[0, 0.29, 0]}>
          <Figure />
        </group>
        <primitive object={spotTarget} position={[0, 1.2, 0]} />
        <hemisphereLight args={['#fff0d0', '#3a0c10', 0.55]} />
        <spotLight position={[1.3, 2.9, 1.6]} target={spotTarget} angle={0.6} penumbra={0.7} intensity={22} distance={7} color="#ffe2ae" />
        <spotLight position={[-1.5, 2.8, -0.6]} target={spotTarget} angle={0.65} penumbra={0.8} intensity={12} distance={7} color="#bcd0ff" />
      </group>
    </group>
  )
}

export default function WinnerRoom({ layout }: { layout: StoreLayout }) {
  const winner = useWinner()
  const inside = useRef<THREE.Group>(null)
  const { near } = layout.room
  const sign = useCanvas(() => (winner ? createDoorSign(winner) : new THREE.Texture()), winner)

  useFrame(({ camera }) => {
    // only drawn from close enough to look through the doorway
    inside.current!.visible = camera.position.z < near + 5 && Math.abs(camera.position.x) < ROOM.halfWidth + 1
  })

  return (
    <>
      <Culled from={[0, 4]}>
        <DoorWall near={near} />
        <Doors near={near} />
        {winner && (
          <mesh position={[0, 2.68, near + 0.075]}>
            <planeGeometry args={[1.5, 0.375]} />
            <meshBasicMaterial map={sign} toneMapped={false} />
          </mesh>
        )}
      </Culled>
      {/* hidden from the start, but always present, so the lights never come and go */}
      <group ref={inside}>
        {winner && <Interior winner={winner} layout={layout} />}
      </group>
    </>
  )
}
