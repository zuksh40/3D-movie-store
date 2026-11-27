'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls } from '@react-three/drei'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { placeholderCatalog, type MovieCatalog } from '../lib/movies'
import Aimer from './Aimer'
import InspectView from './InspectView'
import MovieCases, { SHELF_LEVELS } from './MovieCases'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

function Player({ paused }: { paused: boolean }) {
  const { camera } = useThree()
  const keys = useRef<Record<string, boolean>>({})

  useEffect(() => {
    const down = (e: KeyboardEvent) => (keys.current[e.code] = true)
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    camera.position.set(0, 1.7, 8)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [camera])

  // forget held keys, since their release may happen while paused
  useEffect(() => {
    if (paused) keys.current = {}
  }, [paused])

  useFrame(({ camera }, dt) => {
    if (paused) return
    const speed = keys.current.ShiftLeft ? 6 : 3.5
    const forward = new THREE.Vector3()
    camera.getWorldDirection(forward)
    forward.y = 0
    forward.normalize()
    const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize()

    const move = new THREE.Vector3()
    if (keys.current.KeyW) move.add(forward)
    if (keys.current.KeyS) move.sub(forward)
    if (keys.current.KeyD) move.add(right)
    if (keys.current.KeyA) move.sub(right)
    move.normalize().multiplyScalar(speed * dt)

    camera.position.add(move)
    // simple collision: x keeps to the aisle between the shelves, z stops short of the end walls (z=±10)
    camera.position.x = clamp(camera.position.x, -2.2, 2.2)
    camera.position.z = clamp(camera.position.z, -9.3, 9.3)
    camera.position.y = 1.7
  })
  return null
}

function Shelf({ side }: { side: 1 | -1 }) {
  return (
    <group position={[side * 3.2, 0, 0]}>
      {/* back panel */}
      <mesh position={[side * 0.4, 1, 0]}>
        <boxGeometry args={[0.1, 2.2, 19]} />
        <meshStandardMaterial color="#2a2d34" />
      </mesh>
      {SHELF_LEVELS.map((y) => (
        <mesh key={y} position={[0, y - 0.12, 0]}>
          <boxGeometry args={[0.7, 0.04, 19]} />
          <meshStandardMaterial color="#3a3f4a" />
        </mesh>
      ))}
    </group>
  )
}

function useMovieCatalog() {
  const [catalog, setCatalog] = useState<MovieCatalog | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/movies', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Movie request failed with status ${res.status}`)
        return res.json() as Promise<MovieCatalog>
      })
      .then(setCatalog)
      .catch(() => {
        if (!controller.signal.aborted) setCatalog(placeholderCatalog)
      })
    return () => controller.abort()
  }, [])

  return catalog
}

export default function Store() {
  const catalog = useMovieCatalog()
  // indexes into catalog.movies
  const [aimed, setAimed] = useState<number | null>(null)
  const [inspected, setInspected] = useState<number | null>(null)
  const inspecting = inspected !== null
  const aimedMovie = aimed === null ? undefined : catalog?.movies[aimed]

  // a click while the mouse is captured picks the case under the crosshair
  useEffect(() => {
    if (inspecting || aimed === null) return
    const pick = () => {
      // the click that first captures the mouse arrives before the lock does, so it is ignored
      if (!document.pointerLockElement) return
      document.exitPointerLock()
      setInspected(aimed)
    }
    document.addEventListener('click', pick)
    return () => document.removeEventListener('click', pick)
  }, [aimed, inspecting])

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
    <div id="store-root" style={{ width: '100%', height: '100%', position: 'relative' }}>
      <Canvas camera={{ fov: 70, near: 0.1, far: 60 }}>
        <color attach="background" args={['#0b0c10']} />
        <fog attach="fog" args={['#0b0c10', 8, 26]} />
        <ambientLight intensity={0.5} />
        {[-6, -2, 2, 6].map((z) => (
          <pointLight key={z} position={[0, 2.8, z]} intensity={8} distance={9} color="#fff1d6" />
        ))}

        {/* floor, ceiling, end walls */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10, 20]} />
          <meshStandardMaterial color="#1b1d22" />
        </mesh>
        <mesh position={[0, 3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10, 20]} />
          <meshStandardMaterial color="#14151a" />
        </mesh>
        <mesh position={[0, 1.5, -10]}>
          <planeGeometry args={[10, 3]} />
          <meshStandardMaterial color="#20232b" />
        </mesh>
        <mesh position={[0, 1.5, 10]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[10, 3]} />
          <meshStandardMaterial color="#20232b" />
        </mesh>

        <Shelf side={1} />
        <Shelf side={-1} />
        {catalog && <MovieCases movies={catalog.movies} />}
        <Player paused={inspecting} />
        <Aimer onAim={setAimed} />
        {!inspecting && <PointerLockControls selector="#store-root" />}
      </Canvas>

      {/* crosshair, with the name of whatever it points at */}
      <div
        style={{
          position: 'absolute', top: '50%', left: '50%', width: aimedMovie ? 10 : 6, height: aimedMovie ? 10 : 6,
          transform: 'translate(-50%, -50%)', borderRadius: '50%', pointerEvents: 'none',
          background: aimedMovie ? '#ffd45e' : 'rgba(255, 255, 255, 0.6)',
        }}
      />
      {aimedMovie && (
        <div
          style={{
            position: 'absolute', top: 'calc(50% + 18px)', left: 0, right: 0, textAlign: 'center',
            color: '#fff', fontFamily: 'sans-serif', textShadow: '0 1px 4px #000', pointerEvents: 'none',
          }}
        >
          {aimedMovie.title} · click to inspect
        </div>
      )}

      <div
        style={{
          position: 'absolute', bottom: 24, left: 0, right: 0, textAlign: 'center',
          color: '#cfd3dc', fontFamily: 'sans-serif', pointerEvents: 'none',
        }}
      >
        Click to enter · WASD to walk · Shift to run · Click a case to inspect it · Esc to release the mouse
        {catalog?.source === 'tmdb' && (
          <div style={{ fontSize: 11, opacity: 0.6, marginTop: 6 }}>
            This product uses the TMDB API but is not endorsed or certified by TMDB.
          </div>
        )}
      </div>
    </div>

      {/* kept outside #store-root so clicks here don't capture the mouse */}
      {inspected !== null && catalog && (
        <InspectView movie={catalog.movies[inspected]} index={inspected} onClose={() => setInspected(null)} />
      )}
    </div>
  )
}