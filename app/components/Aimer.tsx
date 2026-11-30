import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { MOVIE_GROUP } from './MovieCases'

const REACH = 3.5
const CENTER = new THREE.Vector2(0, 0)

// Reports which movie case is under the middle of the screen
export default function Aimer({ onAim }: { onAim: (movieIndex: number | null) => void }) {
  const raycaster = useMemo(() => new THREE.Raycaster(undefined, undefined, 0, REACH), [])
  const last = useRef<number | null>(null)
  const frame = useRef(0)

  useFrame(({ camera, scene }) => {
    // a few times a second is plenty for aiming
    if (frame.current++ % 4 !== 0) return
    const covers = (scene.getObjectByName(MOVIE_GROUP)?.children ?? [])
      .filter((run) => run.visible)
      .flatMap((run) => run.children.filter((mesh) => mesh.userData.movieIndexes))
    // this ref is shared between frames, so React only re-renders when the target changes
    raycaster.setFromCamera(CENTER, camera)
    const hit = raycaster.intersectObjects(covers, false)[0]
    const movieIndex: number | null = hit ? hit.object.userData.movieIndexes[hit.instanceId!] : null
    if (movieIndex !== last.current) {
      last.current = movieIndex
      onAim(movieIndex)
    }
  })

  return null
}
