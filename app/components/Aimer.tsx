import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

const REACH = 4.5
const CENTER = new THREE.Vector2(0, 0)

// Reports which movie case is under the middle of the screen
export default function Aimer({ onAim }: { onAim: (movieIndex: number | null) => void }) {
  const raycaster = useMemo(() => new THREE.Raycaster(undefined, undefined, 0, REACH), [])
  const last = useRef<number | null>(null)

  useFrame(({ camera, scene }) => {
    const cases = scene.children.filter((object) => object.userData.movieIndex !== undefined)
    // this ref is shared between frames, so React only re-renders when the target changes
    raycaster.setFromCamera(CENTER, camera)
    const hit = raycaster.intersectObjects(cases, false)[0]
    const movieIndex: number | null = hit ? hit.object.userData.movieIndex : null
    if (movieIndex !== last.current) {
      last.current = movieIndex
      onAim(movieIndex)
    }
  })

  return null
}
