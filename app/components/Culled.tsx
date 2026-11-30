import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type * as THREE from 'three'
import { FOG, PITCH, crossingPoint, type Crossing } from './dimensions'

// how far from an aisle's middle line the visitor still counts as being on it
const ON_LINE = 2.4

// While the store gets ready behind the loading screen, everything is drawn once
export const culling = { showAll: false }

// Whether the stretch from one crossing to another can be seen. Aisles are straight and walled by
// shelving, so only those on the visitor's own line, or opening off it, are ever in view; the
// aisles running alongside are hidden even when they are close. Those lost in the dark are skipped too.
export function canSee(from: Crossing, to: Crossing, viewer: THREE.Vector3) {
  if (culling.showAll) return true
  const [ax, az] = crossingPoint(from)
  const [bx, bz] = crossingPoint(to)
  // the closest point of the stretch to the viewer
  const dx = bx - ax
  const dz = bz - az
  const length = dx * dx + dz * dz
  const t = length ? Math.min(1, Math.max(0, ((viewer.x - ax) * dx + (viewer.z - az) * dz) / length)) : 0
  if (Math.hypot(viewer.x - ax - dx * t, viewer.z - az - dz * t) >= FOG.far + 0.5) return false

  const column = Math.round(viewer.x / PITCH)
  const row = Math.round(-viewer.z / PITCH)
  const onColumn = Math.abs(viewer.x - column * PITCH) < ON_LINE
  const onRow = Math.abs(viewer.z + row * PITCH) < ON_LINE
  // away from every line, as in the winner's room, distance alone decides
  if (!onColumn && !onRow) return true
  return (onColumn && (from[0] === column || to[0] === column)) || (onRow && (from[1] === row || to[1] === row))
}

// skips drawing the furniture of an aisle or crossing while it is out of view
export default function Culled({ from, to = from, children }: {
  from: Crossing
  to?: Crossing
  children: React.ReactNode
}) {
  const ref = useRef<THREE.Group>(null)
  const frame = useRef(0)

  useFrame(({ camera }) => {
    if (frame.current++ % 5 === 0 || culling.showAll) ref.current!.visible = canSee(from, to, camera.position)
  })

  return <group ref={ref}>{children}</group>
}
