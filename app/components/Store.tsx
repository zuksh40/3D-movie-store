'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls } from '@react-three/drei'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

function Player() {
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

  useFrame(({ camera }, dt) => {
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

// Placeholder movie cases: colored boxes for now (posters come in step 2)
function Shelf({ side }: { side: 1 | -1 }) {
  const levels = [0.55, 1.05, 1.55]
  const perLevel = 75
  return (
    <group position={[side * 3.2, 0, 0]}>
      {/* back panel */}
      <mesh position={[side * 0.4, 1, 0]}>
        <boxGeometry args={[0.1, 2.2, 19]} />
        <meshStandardMaterial color="#2a2d34" />
      </mesh>
      {levels.map((y, li) => (
        <group key={y}>
          <mesh position={[0, y - 0.12, 0]}>
            <boxGeometry args={[0.7, 0.04, 19]} />
            <meshStandardMaterial color="#3a3f4a" />
          </mesh>
          {Array.from({ length: perLevel }).map((_, i) => (
            <mesh key={i} position={[0, y, -6 + i * 0.16]} rotation={[0, -side * 0.25, 0]}>
              <boxGeometry args={[0.04, 0.21, 0.14]} />
              <meshStandardMaterial color={`hsl(${(i * 37 + li * 80) % 360}, 55%, 45%)`} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

export default function Store() {
  return (
    <div id="store-root" style={{ width: '100vw', height: '100vh', position: 'relative' }}>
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
        <Player />
        <PointerLockControls selector="#store-root" />
      </Canvas>

      <div
        style={{
          position: 'absolute', bottom: 24, left: 0, right: 0, textAlign: 'center',
          color: '#cfd3dc', fontFamily: 'sans-serif', pointerEvents: 'none',
        }}
      >
        Click to enter · WASD to walk · Shift to run · Esc to release the mouse
      </div>
    </div>
  )
}