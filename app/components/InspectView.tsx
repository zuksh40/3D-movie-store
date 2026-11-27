import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { Movie } from '../lib/movies'
import { createBackTexture, createPosterTexture, createSpineTexture } from './posters'

type Spin = { x: number; y: number; dragging: boolean; touched: boolean }

const MAX_TILT = 1.2

function FloatingCase({ movie, index, spin }: { movie: Movie; index: number; spin: RefObject<Spin> }) {
  const ref = useRef<THREE.Mesh>(null)

  // box face order: +x, -x, +y, -y, +z (front), -z (back)
  const materials = useMemo(() => {
    const printed = (map: THREE.Texture) =>
      new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25, roughness: 0.45 })
    const spine = printed(createSpineTexture(movie))
    const edge = new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.4 })
    return [edge, spine, edge, edge, printed(createPosterTexture(movie, index)), printed(createBackTexture(movie))]
  }, [movie, index])

  useEffect(() => () => {
    materials.forEach((material) => {
      material.map?.dispose()
      material.dispose()
    })
  }, [materials])

  const idleTurn = useRef(0)

  useFrame(({ clock }, dt) => {
    const { x, y, touched } = spin.current
    // turns slowly by itself until the visitor takes over
    if (!touched) idleTurn.current += dt * 0.6
    ref.current!.rotation.set(x, y + idleTurn.current, 0)
    ref.current!.position.y = Math.sin(clock.elapsedTime * 1.5) * 0.03
  })

  return (
    <mesh ref={ref} material={materials}>
      <boxGeometry args={[1.4, 2.07, 0.24]} />
    </mesh>
  )
}

export default function InspectView({ movie, index, onClose }: { movie: Movie; index: number; onClose: () => void }) {
  const spin = useRef<Spin>({ x: 0.05, y: -0.4, dragging: false, touched: false })
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeButton.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose()
      const turn = e.code === 'ArrowLeft' ? -0.3 : e.code === 'ArrowRight' ? 0.3 : 0
      if (turn) {
        spin.current.touched = true
        spin.current.y += turn
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const stopDrag = () => {
    spin.current.dragging = false
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={movie.title}
      style={{
        position: 'absolute', inset: 0, display: 'flex', flexWrap: 'wrap', overflow: 'auto',
        alignItems: 'center', justifyContent: 'center', gap: 24, padding: 24,
        background: 'rgba(5, 6, 9, 0.55)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
        color: '#eef0f5', fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{ flex: '1 1 320px', height: '70vh', cursor: 'grab', touchAction: 'none' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          spin.current.dragging = true
          spin.current.touched = true
        }}
        onPointerMove={(e) => {
          if (!spin.current.dragging) return
          spin.current.y += e.movementX * 0.01
          spin.current.x = THREE.MathUtils.clamp(spin.current.x + e.movementY * 0.01, -MAX_TILT, MAX_TILT)
        }}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
      >
        <Canvas camera={{ fov: 40, position: [0, 0, 4.2] }}>
          <ambientLight intensity={0.9} />
          <directionalLight position={[2, 3, 4]} intensity={1.6} />
          <FloatingCase movie={movie} index={index} spin={spin} />
        </Canvas>
      </div>

      <div style={{ flex: '0 1 360px' }}>
        <h2 style={{ fontSize: 28, lineHeight: 1.15 }}>{movie.title}</h2>
        <p style={{ marginTop: 8, color: '#aeb4c2' }}>
          {[movie.year, movie.rating === null ? '' : `★ ${movie.rating.toFixed(1)} / 10`].filter(Boolean).join(' · ')}
        </p>
        <p style={{ marginTop: 16, lineHeight: 1.6 }}>{movie.overview || 'No description available.'}</p>
        <button
          ref={closeButton}
          onClick={onClose}
          style={{
            marginTop: 24, padding: '10px 18px', borderRadius: 6, cursor: 'pointer',
            border: '1px solid #565d6e', background: '#1c1f27', color: 'inherit', font: 'inherit',
          }}
        >
          Put it back (Esc)
        </button>
        <p style={{ marginTop: 14, fontSize: 13, color: '#8c93a3' }}>
          Drag or use ← → to turn the case. After putting it back, click the store to keep walking.
        </p>
      </div>
    </div>
  )
}
