import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CEILING_HEIGHT, type StoreLayout, type Wing } from './dimensions'
import { StoreSurface } from './lighting'
import { THEMES } from './themes'

type Panel = StoreLayout['lights'][number]
type Part = { y: number; size: [number, number, number]; offsets: number[] }

const FRAME: Part = { y: -0.008, size: [0.66, 0.016, 1.26], offsets: [0] }
const DIFFUSER: Part = { y: -0.018, size: [0.58, 0.006, 1.18], offsets: [0] }
const DIVIDERS: Part = { y: -0.023, size: [0.01, 0.004, 1.18], offsets: [-0.097, 0.097] }

// the same part of many ceiling lamps, drawn in one go
function PanelParts({ panels, part, round = false, children }: {
  panels: Panel[]
  part: Part
  round?: boolean
  children: React.ReactNode
}) {
  const ref = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current!
    const object = new THREE.Object3D()
    let next = 0
    for (const { x, z, alongX } of panels) {
      for (const offset of part.offsets) {
        // dividers sit across the panel's width, which turns with the panel
        object.position.set(x + (alongX ? 0 : offset), CEILING_HEIGHT + part.y, z - (alongX ? offset : 0))
        object.rotation.set(0, alongX ? Math.PI / 2 : 0, 0)
        object.updateMatrix()
        mesh.setMatrixAt(next++, object.matrix)
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [panels, part])

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, panels.length * part.offsets.length]}>
      {round
        ? <cylinderGeometry args={[part.size[0] / 2, part.size[0] / 2, part.size[1], 28]} />
        : <boxGeometry args={part.size} />}
      {children}
    </instancedMesh>
  )
}

function WingLamps({ wing, lights }: { wing: Wing; lights: Panel[] }) {
  const panels = useMemo(() => lights.filter((panel) => panel.wing === wing), [lights, wing])
  const { lamp } = THEMES[wing]
  if (!panels.length) return null

  return (
    <>
      <PanelParts panels={panels} part={FRAME} round={lamp.round}>
        <StoreSurface copies="plain" color={lamp.frame} glow={0.1} shine={0.3} />
      </PanelParts>
      {/* the glowing diffusers */}
      <PanelParts panels={panels} part={DIFFUSER} round={lamp.round}>
        <meshBasicMaterial color={lamp.color} toneMapped={false} />
      </PanelParts>
      {wing === 'movies' && (
        <PanelParts panels={panels} part={DIVIDERS}>
          <meshBasicMaterial color="#c9cbc4" />
        </PanelParts>
      )}
    </>
  )
}

function Lights({ layout }: { layout: StoreLayout }) {
  return (
    <>
      {(['movies', 'series', 'winners'] as const).map((wing) => (
        <WingLamps key={wing} wing={wing} lights={layout.lights} />
      ))}
    </>
  )
}

export default memo(Lights)
