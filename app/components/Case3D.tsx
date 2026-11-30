import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { Movie, MovieDetails } from '../lib/movies'
import { createBackTexture, createDiscTexture, createFrontTexture, createSpineTexture } from './posters'
import { SECTION_STYLE } from './textures'

export type Spin = { x: number; y: number; dragging: boolean; touched: boolean }

const WIDTH = 1.45
const HEIGHT = 2.04
const DEPTH = 0.22
const SEAM = 0.012
const HALF = (DEPTH - SEAM) / 2
const OPEN_ANGLE = -2.75

// printed paper behind a clear glossy sleeve, which catches the ceiling lights
function Sleeve({ map, ...props }: { map: THREE.Texture } & React.ComponentProps<'mesh'>) {
  return (
    <mesh {...props}>
      <planeGeometry args={[WIDTH - 0.11, HEIGHT - 0.11]} />
      <meshPhysicalMaterial
        map={map} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.16}
        roughness={0.42} clearcoat={1} clearcoatRoughness={0.07} envMapIntensity={0.9}
      />
    </mesh>
  )
}

function useDisposable<T extends THREE.Texture>(create: () => T, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const value = useMemo(create, deps)
  useEffect(() => () => value.dispose(), [value])
  return value
}

export default function Case3D({ movie, details, index, spin, open }: {
  movie: Movie
  details: MovieDetails
  index: number
  spin: RefObject<Spin>
  open: boolean
}) {
  const whole = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const idleTurn = useRef(0)

  const front = useDisposable(() => createFrontTexture(movie, index), [movie, index])
  const back = useDisposable(() => createBackTexture(movie, details, index), [movie, details, index])
  const spine = useDisposable(() => createSpineTexture(movie), [movie])
  const disc = useDisposable(() => createDiscTexture(movie), [movie])

  const color = SECTION_STYLE[movie.category].plastic
  const plastic = useMemo(() => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12,
  }), [color])
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.55 }), [])
  useEffect(() => () => {
    plastic.dispose()
    dark.dispose()
  }, [plastic, dark])

  // opening turns the case to face the visitor; dragging still works from there
  useEffect(() => {
    if (!open) return
    const nearestFront = Math.round(whole.current!.rotation.y / (Math.PI * 2)) * Math.PI * 2
    idleTurn.current = nearestFront - spin.current.y
  }, [open, spin])

  useFrame(({ clock }, dt) => {
    const ease = 1 - Math.exp(-dt * 7)
    const { x, y, touched, dragging } = spin.current
    // turns slowly by itself until the visitor takes over
    if (!touched && !open) idleTurn.current += dt * 0.5

    const group = whole.current!
    const turn = y + idleTurn.current
    // an open case also moves over to make room for its lid
    group.rotation.x += (x - group.rotation.x) * ease
    group.rotation.y += (turn - group.rotation.y) * (dragging || !touched ? 1 : ease)
    group.position.x += ((open ? 0.58 : 0) - group.position.x) * ease
    group.position.y = Math.sin(clock.elapsedTime * 1.5) * 0.025
    const scale = group.scale.x + ((open ? 0.8 : 1) - group.scale.x) * ease
    group.scale.setScalar(scale)

    lid.current!.rotation.y += ((open ? OPEN_ANGLE : 0) - lid.current!.rotation.y) * ease
  })

  const lidZ = SEAM / 2 + HALF / 2

  return (
    <group ref={whole} rotation={[0.05, -0.45, 0]}>
      {/* back half: the tray that holds the disc */}
      <RoundedBox args={[WIDTH, HEIGHT, HALF]} radius={0.035} smoothness={4} position={[0, 0, -lidZ]} material={plastic} />
      <Sleeve map={back} position={[0, 0, -DEPTH / 2 - 0.002]} rotation={[0, Math.PI, 0]} />

      {/* spine label */}
      <mesh position={[-WIDTH / 2 - 0.002, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[DEPTH - 0.075, HEIGHT - 0.16]} />
        <meshPhysicalMaterial map={spine} emissive="#ffffff" emissiveMap={spine} emissiveIntensity={0.14} clearcoat={1} clearcoatRoughness={0.1} roughness={0.4} />
      </mesh>

      {/* inside the tray: a recess, the disc and the clip in its centre */}
      <mesh position={[0, 0, -SEAM / 2 + 0.001]} material={dark}>
        <planeGeometry args={[WIDTH - 0.1, HEIGHT - 0.1]} />
      </mesh>
      <mesh position={[0, -0.04, -SEAM / 2 + 0.003]}>
        <circleGeometry args={[0.6, 72]} />
        <meshPhysicalMaterial map={disc} metalness={0.75} roughness={0.22} clearcoat={1} iridescence={0.7} />
      </mesh>
      <mesh position={[0, -0.04, -SEAM / 2 + 0.005]}>
        <ringGeometry args={[0.055, 0.17, 48]} />
        <meshStandardMaterial color="#30323a" roughness={0.3} transparent opacity={0.75} />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => {
        const angle = (i / 8) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(angle) * 0.043, -0.04 + Math.sin(angle) * 0.043, -SEAM / 2 + 0.006]} rotation={[0, 0, angle]} material={dark}>
            <boxGeometry args={[0.036, 0.018, 0.006]} />
          </mesh>
        )
      })}

      {/* hinge knuckles along the spine side */}
      {[-0.72, 0, 0.72].map((y) => (
        <mesh key={y} position={[-WIDTH / 2 + 0.006, y, 0]} material={plastic}>
          <cylinderGeometry args={[0.014, 0.014, 0.3, 16]} />
        </mesh>
      ))}

      {/* thumb notch and snap tabs on the opening side, tray half */}
      <mesh position={[WIDTH / 2 - 0.002, 0, -0.03]} material={dark}>
        <boxGeometry args={[0.008, 0.34, 0.044]} />
      </mesh>
      {[-0.68, 0.68].map((y) => (
        <mesh key={y} position={[WIDTH / 2, y, -0.022]} material={plastic}>
          <boxGeometry args={[0.018, 0.13, 0.026]} />
        </mesh>
      ))}

      {/* front half: the lid, swinging on the hinge */}
      <group ref={lid} position={[-WIDTH / 2, 0, 0]}>
        <group position={[WIDTH / 2, 0, 0]}>
          <RoundedBox args={[WIDTH, HEIGHT, HALF]} radius={0.035} smoothness={4} position={[0, 0, lidZ]} material={plastic} />
          <Sleeve map={front} position={[0, 0, DEPTH / 2 + 0.002]} />

          <mesh position={[WIDTH / 2 - 0.002, 0, 0.03]} material={dark}>
            <boxGeometry args={[0.008, 0.34, 0.044]} />
          </mesh>
          {[-0.68, 0.68].map((y) => (
            <mesh key={y} position={[WIDTH / 2 + 0.004, y, 0.024]} material={dark}>
              <boxGeometry args={[0.012, 0.09, 0.016]} />
            </mesh>
          ))}

          {/* inner face of the lid: a booklet held by two clips */}
          <mesh position={[0, 0, SEAM / 2 - 0.001]} rotation={[0, Math.PI, 0]} material={dark}>
            <planeGeometry args={[WIDTH - 0.1, HEIGHT - 0.1]} />
          </mesh>
          <mesh position={[0, 0, SEAM / 2 - 0.003]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[WIDTH - 0.3, HEIGHT - 0.3]} />
            <meshStandardMaterial map={front} color="#8b8b8b" roughness={0.6} />
          </mesh>
          {[-0.5, 0.5].map((y) => (
            <mesh key={y} position={[-0.575, y, SEAM / 2 - 0.006]} material={plastic}>
              <boxGeometry args={[0.07, 0.17, 0.006]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  )
}
