import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { DecorShapes } from './decorShapes'
import { createStoreMaterial } from './lighting'
import { canvasTexture } from './roomMaterials'
import { createRandom } from './textures'

// one set of materials for all the decoration in the store, made when first needed
let shared: ReturnType<typeof createMaterials> | null = null

function createMaterials() {
  const spill = canvasTexture(128, 128, (ctx) => {
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
    glow.addColorStop(0.28, 'rgba(255, 255, 255, 0.42)')
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 128, 128)
  })
  // spokes from one corner, tied together with sagging threads
  const web = canvasTexture(256, 256, (ctx) => {
    const random = createRandom(131)
    ctx.strokeStyle = 'rgba(235, 235, 228, 0.75)'
    ctx.lineWidth = 1.1
    const spokes = Array.from({ length: 8 }, (_, i) => (i / 7) * (Math.PI / 2))
    for (const angle of spokes) {
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(Math.cos(angle) * 250, Math.sin(angle) * 250)
      ctx.stroke()
    }
    for (let radius = 32; radius < 245; radius += 20 + random() * 16) {
      ctx.beginPath()
      spokes.forEach((angle, i) => {
        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius
        if (i === 0) return ctx.moveTo(x, y)
        const between = (angle + spokes[i - 1]) / 2
        ctx.quadraticCurveTo(Math.cos(between) * radius * 0.87, Math.sin(between) * radius * 0.87, x, y)
      })
      ctx.stroke()
    }
  })
  const light = () => new THREE.MeshBasicMaterial({
    map: spill, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })

  return {
    solid: createStoreMaterial({ vertexColors: true, shine: 0.45, glow: 0.07, side: THREE.DoubleSide }),
    glass: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    glow: light(),
    flickeringGlow: light(),
    web: new THREE.MeshBasicMaterial({ map: web, vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }),
  }
}

const materials = () => (shared ??= createMaterials())

export function DecorMeshes({ shapes }: { shapes: DecorShapes }) {
  const set = materials()
  return (
    <>
      {shapes.solid && <mesh geometry={shapes.solid} material={set.solid} />}
      {shapes.glass && <mesh geometry={shapes.glass} material={set.glass} />}
      {shapes.web && <mesh geometry={shapes.web} material={set.web} />}
      {shapes.glow && <mesh geometry={shapes.glow} material={shapes.flicker ? set.flickeringGlow : set.glow} />}
    </>
  )
}

// the uneven light of the old lamps in the darker sections
export function Flicker() {
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    materials().flickeringGlow.opacity =
      0.82 + 0.1 * Math.sin(t * 11) * Math.sin(t * 3.7) + 0.08 * Math.sin(t * 23 + 1.3)
  })
  return null
}
