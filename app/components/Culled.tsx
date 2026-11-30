import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type * as THREE from 'three'
import { FOG, runPoint, type ShelfRun } from './dimensions'

// whether any part of a run of shelving is close enough to be seen through the dark
export function isRunNear(run: ShelfRun, viewer: THREE.Vector3) {
  const [ax, az] = runPoint(run, 0)
  const [bx, bz] = runPoint(run, run.length)
  const dx = bx - ax
  const dz = bz - az
  // the closest point on the run to the viewer
  const t = Math.min(1, Math.max(0, ((viewer.x - ax) * dx + (viewer.z - az) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(viewer.x - ax - dx * t, viewer.z - az - dz * t) < FOG.far + 0.5
}

// skips drawing a run's furniture while it is lost in the dark
export default function Culled({ run, children }: { run: ShelfRun; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const frame = useRef(0)

  useFrame(({ camera }) => {
    if (frame.current++ % 6 === 0) ref.current!.visible = isRunNear(run, camera.position)
  })

  return <group ref={ref}>{children}</group>
}
