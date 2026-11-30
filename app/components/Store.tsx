'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor, PointerLockControls } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Movie, MovieCatalog } from '../lib/movies'
import { placeholderCatalog } from '../lib/placeholders'
import Aimer from './Aimer'
import { buildAtlas, type Atlas } from './atlas'
import Features from './Features'
import InspectView from './InspectView'
import { EYE_HEIGHT, FOG, getStoreLayout, isWalkable, type StoreLayout } from './dimensions'
import Lights from './Lights'
import MovieCases from './MovieCases'
import Room from './Room'
import WinnerRoom from './WinnerRoom'

// the longest stretch of time one frame may move the visitor by
const MAX_FRAME_SECONDS = 0.1

function Player({ paused, layout }: { paused: boolean; layout: StoreLayout }) {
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
    camera.position.set(0, EYE_HEIGHT, layout.startZ)
  }, [camera, layout])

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
    // after a pause or a hidden tab the first frame reports all that time, which would be one huge step
    move.normalize().multiplyScalar(speed * Math.min(dt, MAX_FRAME_SECONDS))

    // each direction is tried on its own, so the visitor slides along shelves instead of sticking
    const { x, z } = camera.position
    if (isWalkable(layout, x + move.x, z)) camera.position.x += move.x
    if (isWalkable(layout, camera.position.x, z + move.z)) camera.position.z += move.z
    camera.position.y = EYE_HEIGHT
  })
  return null
}

// canvas pixels per screen pixel
const MAX_RESOLUTION = 1.1
const MIN_RESOLUTION = 0.85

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

// The first frames upload every picture to the graphics card and can stall for a moment,
// so the loading screen stays up until a few of them are done.
function WarmUp({ onDone }: { onDone: () => void }) {
  const frames = useRef(0)
  useFrame(() => {
    if (++frames.current === 4) onDone()
  })
  return null
}

// downloads every poster before the doors open
function usePosterAtlas(movies: Movie[] | undefined, layout: StoreLayout | null) {
  const [loaded, setLoaded] = useState<{ movies: Movie[]; atlas: Atlas } | null>(null)
  const [done, setDone] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!movies || !layout) return
    // the posters nearest the entrance are wanted first
    const order = [...layout.placements]
      .sort((a, b) => Math.hypot(a.x, a.z - layout.startZ) - Math.hypot(b.x, b.z - layout.startZ))
      .map((placement) => placement.movieIndex)
    const controller = new AbortController()
    let built: Atlas | null = null
    buildAtlas(movies, order, setDone, controller.signal)
      .then((atlas) => {
        if (controller.signal.aborted) return atlas.dispose()
        built = atlas
        setLoaded({ movies, atlas })
      })
      .catch((error) => {
        console.error(error)
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => {
      controller.abort()
      built?.dispose()
    }
  }, [movies, layout])

  const atlas = loaded && loaded.movies === movies ? loaded.atlas : null
  return { atlas, failed, progress: done }
}

export default function Store() {
  const catalog = useMovieCatalog()
  const [warm, setWarm] = useState(false)
  // indexes into catalog.movies
  const [aimed, setAimed] = useState<number | null>(null)
  const [inspected, setInspected] = useState<number | null>(null)
  const inspecting = inspected !== null
  const aimedMovie = aimed === null ? undefined : catalog?.movies[aimed]
  // the aisles are as long as the movies need, so the room waits for the list
  const layout = useMemo(() => (catalog ? getStoreLayout(catalog.movies) : null), [catalog])
  const { atlas, failed, progress } = usePosterAtlas(catalog?.movies, layout)

  const open = atlas !== null && warm

  // drawing fewer pixels is the quickest way to stay smooth on a weaker graphics card
  const [resolution, setResolution] = useState(MAX_RESOLUTION)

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
      <Canvas
        camera={{ fov: 68, near: 0.08, far: 18 }}
        dpr={resolution}
        gl={{ powerPreference: 'high-performance' }}
        // the blurred store behind the inspect view is a still picture, so it needn't be redrawn
        frameloop={inspecting ? 'never' : 'always'}
      >
        <PerformanceMonitor
          bounds={() => [42, 56]}
          flipflops={4}
          onDecline={() => setResolution((r) => Math.max(MIN_RESOLUTION, r - 0.15))}
          onIncline={() => setResolution((r) => Math.min(MAX_RESOLUTION, r + 0.15))}
        />
        <color attach="background" args={['#000000']} />
        {/* the far end of each aisle fades into darkness */}
        <fog attach="fog" args={['#000000', FOG.near, FOG.far]} />

        {catalog && layout && atlas && (
          <>
            <Lights layout={layout} />
            <Room layout={layout} />
            <MovieCases movies={catalog.movies} placements={layout.placements} atlas={atlas} />
            <Features movies={catalog.movies} layout={layout} />
            <WinnerRoom layout={layout} />
            <Player paused={inspecting} layout={layout} />
            {!warm && <WarmUp onDone={() => setWarm(true)} />}
          </>
        )}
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
          {aimedMovie.title}
          {aimedMovie.awards && ` · ★ ${aimedMovie.awards.length} Academy Award${aimedMovie.awards.length > 1 ? 's' : ''}`}
          {' · click to inspect'}
        </div>
      )}

      {!open && (
        // covers the store until it is ready, and keeps clicks from capturing the mouse early
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute', inset: 0, zIndex: 1, display: 'flex', flexDirection: 'column', gap: 14,
            alignItems: 'center', justifyContent: 'center',
            background: '#07080a', color: '#eef0f5', fontFamily: 'sans-serif',
          }}
        >
          <div style={{ fontSize: 20 }}>
            {failed
              ? 'The shelves could not be stocked. Refresh the page to try again.'
              : atlas ? 'Opening the doors…' : `Stocking the shelves… ${Math.round(progress * 100)}%`}
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            style={{ width: 'min(320px, 70vw)', height: 8, background: '#22252d', borderRadius: 4, overflow: 'hidden' }}
          >
            <div style={{ width: `${progress * 100}%`, height: '100%', background: '#ffcf3d' }} />
          </div>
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