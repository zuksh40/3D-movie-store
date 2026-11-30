import { useFrame } from '@react-three/fiber'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Movie, Winner } from '../lib/movies'
import CharacterFigure from './CharacterFigure'
import Culled, { culling } from './Culled'
import { CEILING_HEIGHT, ROOM, type StoreLayout } from './dimensions'
import { useReflections } from './roomMaterials'
import Showpiece from './Showpiece'
import { createRedCarpetTexture, createWinnersCeilingTexture } from './textures'
import {
  createAwardsPlaque, createDoorSign, createFeatureWall, createLightPool, createPlinthPlate,
  createPosterWall, createSceneWall,
} from './winnerTextures'

// The room at the end of the winners' aisle. It lights itself: its pictures glow like projections,
// and spotlights pick out the winning film in the middle and its lead in the corner.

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
        <group key={side} ref={side === -1 ? left : right} position={[side * width, 0, near]} userData={{ moves: true }}>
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

// the winner's entry in the catalogue; a stand-in built from what the room knows, if it has none
function findShowpiece(winner: Winner, movies: Movie[]) {
  const index = movies.findIndex((m) => m.category === 'oscar' && m.title === winner.title)
  const movie: Movie = movies[index] ?? {
    id: 'winner', category: 'oscar', title: winner.title, year: winner.year, overview: winner.tagline,
    rating: null, posterUrl: winner.posterUrl, awards: winner.awards,
  }
  return { index, movie }
}

function Interior({ winner, layout, movies }: { winner: Winner; layout: StoreLayout; movies: Movie[] }) {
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

  const reflections = useReflections()
  const showpiece = useMemo(() => findShowpiece(winner, movies), [winner, movies])
  const [caseTarget] = useState(() => new THREE.Object3D())
  const [figureTarget] = useState(() => new THREE.Object3D())
  const wallHeight = 2.85
  const corner: [number, number] = [-(ROOM.halfWidth - ROOM.figureInset), far + ROOM.figureInset]
  // turned to look at whoever stands by the film in the middle
  const facing = Math.atan2(-corner[0], centerZ + 1 - corner[1])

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
      {/* pools of light under the stand, the character and along the walls */}
      {([[0, centerZ, 3.4], [corner[0], corner[1], 2.2], [-3.4, centerZ, 2.6], [3.4, centerZ, 2.6], [1.6, far + 1.3, 3]] as const).map(([x, z, size]) => (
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

      {/* the winning film, in the middle of the room */}
      <group position={[0, 0, centerZ]}>
        <Showpiece winner={winner} movie={showpiece.movie} movieIndex={showpiece.index} reflections={reflections} />
        <primitive object={caseTarget} position={[0, 1.2, 0]} />
        <spotLight position={[0.55, 2.95, 1.35]} target={caseTarget} angle={0.55} penumbra={0.75} intensity={13} distance={6} color="#ffe5b8" />
        <spotLight position={[-1.2, 2.7, -0.9]} target={caseTarget} angle={0.6} penumbra={0.9} intensity={7} distance={6} color="#ffd9c4" />
      </group>

      {/* its lead, on a low round stand in the corner */}
      <group position={[corner[0], 0, corner[1]]} rotation={[0, facing, 0]}>
        <mesh position={[0, 0.07, 0]}>
          <cylinderGeometry args={[0.48, 0.53, 0.14, 56]} />
          <meshBasicMaterial color="#150f09" fog={false} />
        </mesh>
        <mesh position={[0, 0.143, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.48, 0.012, 12, 72]} />
          <meshBasicMaterial color="#e0b850" fog={false} />
        </mesh>
        <Picture map={plate} width={0.52} height={0.13} position={[0, 0.07, 0.535]} />
        <group position={[0, 0.145, 0]}>
          <CharacterFigure reflections={reflections} portraitUrl={winner.lead?.photoUrl ?? null} />
        </group>
        <primitive object={figureTarget} position={[0, 1.3, 0]} />
        {/* a warm light from the front, and a cool one behind to edge the figure out of the dark */}
        <spotLight position={[0.9, 2.85, 1.5]} target={figureTarget} angle={0.55} penumbra={0.7} intensity={11.5} distance={6} color="#fff0dc" />
        <spotLight position={[-0.7, 2.8, -0.55]} target={figureTarget} angle={0.7} penumbra={0.8} intensity={9} distance={5} color="#b9ccff" />
      </group>
      <hemisphereLight args={['#fff0d8', '#3a0c14', 0.75]} />
    </group>
  )
}

function WinnerRoom({ layout, movies, onReady }: {
  layout: StoreLayout
  movies: Movie[]
  onReady: () => void
}) {
  const winner = useWinner()
  // reported once the room's contents have been put in place
  useEffect(() => {
    if (winner) onReady()
  }, [winner, onReady])
  const inside = useRef<THREE.Group>(null)
  const { near } = layout.room
  const sign = useCanvas(() => (winner ? createDoorSign(winner) : new THREE.Texture()), winner)

  useFrame(({ camera }) => {
    // only drawn from close enough to look through the doorway
    inside.current!.visible = culling.showAll
      || (camera.position.z < near + 3.6 && Math.abs(camera.position.x) < ROOM.halfWidth + 1)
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
        {winner && <Interior winner={winner} layout={layout} movies={movies} />}
      </group>
    </>
  )
}

export default memo(WinnerRoom)
