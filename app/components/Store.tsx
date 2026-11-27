'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls } from '@react-three/drei'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { placeholderCatalog, type MovieCatalog } from '../lib/movies'
import Aimer from './Aimer'
import InspectView from './InspectView'
import { EYE_HEIGHT, WALK_X, getStoreSize } from './dimensions'
import MovieCases from './MovieCases'
import Room from './Room'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

function Player({ paused, halfLength }: { paused: boolean; halfLength: number }) {
  const { camera } = useThree()
  const keys = useRef<Record<string, boolean>>({})

  useEffect(() => {
    const down = (e: KeyboardEvent) => (keys.current[e.code] = true)
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  // start at the entrance, looking down the aisle
  useEffect(() => {
    camera.position.set(0, EYE_HEIGHT, halfLength - 0.5)
  }, [camera, halfLength])

  // forget held keys, since their release may happen while paused
  useEffect(() => {
    if (paused) keys.current = {}
  }, [paused])

  useFrame(({ camera }, dt) => {
    if (paused) return
    const speed = keys.current.ShiftLeft ? 5 : 2.8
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
    // simple collision: x keeps to the aisle between the shelves, z stops short of the end walls
    camera.position.x = clamp(camera.position.x, -WALK_X, WALK_X)
    camera.position.z = clamp(camera.position.z, -(halfLength - 0.5), halfLength - 0.5)
    camera.position.y = EYE_HEIGHT
  })
  return null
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
  // the aisle is as long as the movies need, so the room waits for the list
  const size = catalog ? getStoreSize(catalog.movies.length) : null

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
      <Canvas camera={{ fov: 70, near: 0.1, far: 90 }}>
        <color attach="background" args={['#cfcabf']} />
        {/* a light haze gives the long aisle some depth */}
        <fog attach="fog" args={['#cfcabf', 14, 60]} />

        {catalog && size && (
          <>
            <Room shelfLength={size.shelfLength} halfLength={size.halfLength} />
            <Player paused={inspecting} halfLength={size.halfLength} />
          </>
        )}
        {/* kept as direct children of the scene, where Aimer looks for them */}
        {catalog && size && <MovieCases movies={catalog.movies} shelfLength={size.shelfLength} />}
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

      {!catalog && (
        <div
          style={{
            position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
            background: '#0b0c10', color: '#eef0f5', fontFamily: 'sans-serif',
          }}
        >
          Stocking the shelves…
        </div>
      )}

      <div
        style={{
          position: 'absolute', bottom: 24, left: 0, right: 0, textAlign: 'center',
          color: '#fff', fontFamily: 'sans-serif', textShadow: '0 1px 4px #000', pointerEvents: 'none',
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