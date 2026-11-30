import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { emptyDetails, type Movie, type Winner } from '../lib/movies'
import { createBackTexture, createFrontTexture, createSpineTexture } from './posters'
import { canvasTexture, useDisposableSet } from './roomMaterials'
import { createRandom } from './textures'

// The winning film, shown like a jewel: its case on a wine-red velvet cushion, on a gilded column,
// under its own beam of light and behind velvet ropes.

// the aiming code looks for this object, so the case can be picked up like those on the shelves
export const SHOWPIECE = 'showpiece-case'

const WINE = '#5a0a1e'
const CUSHION = { x: 0.34, y: 0.09, z: 0.25, height: 1.085 }
const CASE_SIZE = { width: 0.36, height: 0.52, depth: 0.055 }
const LEAN = 0.17

// a plump square pillow: flat-sided from above, thinner at the corners, dented where the case rests
function createCushionGeometry() {
  const geometry = new THREE.SphereGeometry(1, 72, 40)
  const positions = geometry.attributes.position
  // pushes a round outline out towards a square one
  const square = (value: number) => Math.sign(value) * Math.abs(value) ** 0.55
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const y = positions.getY(i)
    const z = positions.getZ(i)
    const ring = Math.hypot(x, z)
    const px = ring ? square(x / ring) * ring : 0
    const pz = ring ? square(z / ring) * ring : 0
    const corner = Math.abs(px * pz)
    let py = Math.sign(y) * Math.abs(y) ** 0.8 * (1 - 0.5 * corner ** 1.5)
    if (y > 0) py -= 0.28 * Math.exp(-(px * px * 3.5 + pz * pz * 14))
    positions.setXYZ(i, px * CUSHION.x, py * CUSHION.y, pz * CUSHION.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

// the gold cord running round the cushion's seam
function createPipingGeometry() {
  const square = (value: number) => Math.sign(value) * Math.abs(value) ** 0.55
  const points = Array.from({ length: 96 }, (_, i) => {
    const angle = (i / 96) * Math.PI * 2
    return new THREE.Vector3(square(Math.cos(angle)) * CUSHION.x, 0, square(Math.sin(angle)) * CUSHION.z)
  })
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 192, 0.0085, 10, true)
}

// a turned and fluted column
function createColumnGeometry() {
  const profile = [
    [0, 0.13], [0.23, 0.13], [0.235, 0.165], [0.17, 0.19], [0.125, 0.235], [0.14, 0.27], [0.108, 0.3],
    [0.1, 0.5], [0.108, 0.7], [0.125, 0.76], [0.108, 0.785], [0.17, 0.81], [0.135, 0.845], [0.155, 0.875],
    [0.23, 0.93], [0.3, 0.945], [0, 0.95],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const geometry = new THREE.LatheGeometry(profile, 96)
  const positions = geometry.attributes.position
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i)
    if (y < 0.3 || y > 0.7) continue
    const x = positions.getX(i)
    const z = positions.getZ(i)
    const groove = 1 - 0.09 * Math.abs(Math.sin(Math.atan2(z, x) * 10))
    positions.setXYZ(i, x * groove, y, z * groove)
  }
  geometry.computeVertexNormals()
  return geometry
}

function createMarbleTexture() {
  return canvasTexture(512, 512, (ctx) => {
    const random = createRandom(53)
    ctx.fillStyle = '#0d0b0c'
    ctx.fillRect(0, 0, 512, 512)
    // gold and pale veins wandering across black stone
    for (let vein = 0; vein < 26; vein++) {
      let x = random() * 512
      let y = random() * 512
      ctx.strokeStyle = vein % 3 === 0 ? 'rgba(214, 170, 80, 0.5)' : 'rgba(200, 190, 185, 0.16)'
      ctx.lineWidth = 0.6 + random() * 1.8
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let step = 0; step < 14; step++) {
        x += (random() - 0.35) * 46
        y += (random() - 0.5) * 30
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
  })
}

function createPlateTexture(winner: Winner) {
  return canvasTexture(768, 224, (ctx) => {
    const brass = ctx.createLinearGradient(0, 0, 768, 224)
    brass.addColorStop(0, '#f3d98a')
    brass.addColorStop(0.45, '#a67a22')
    brass.addColorStop(1, '#e2bd58')
    ctx.fillStyle = brass
    ctx.fillRect(0, 0, 768, 224)
    ctx.strokeStyle = '#3c2704'
    ctx.lineWidth = 6
    ctx.strokeRect(14, 14, 740, 196)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#1f1302'
    ctx.font = 'bold 38px sans-serif'
    ctx.fillText(`BEST PICTURE · ${winner.awards[0]?.year ?? ''}`, 384, 82, 700)
    ctx.font = "bold 62px Georgia, 'Times New Roman', serif"
    ctx.fillText(winner.title.toUpperCase(), 384, 168, 700)
  })
}

// a soft shaft of light, fading towards the floor
function createBeamTexture() {
  return canvasTexture(8, 256, (ctx) => {
    const fade = ctx.createLinearGradient(0, 0, 0, 256)
    fade.addColorStop(0, 'rgba(255, 226, 165, 0.55)')
    fade.addColorStop(0.7, 'rgba(255, 214, 140, 0.12)')
    fade.addColorStop(1, 'rgba(255, 214, 140, 0)')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, 8, 256)
  })
}

function createDotTexture() {
  return canvasTexture(64, 64, (ctx) => {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    glow.addColorStop(0, 'rgba(255, 246, 215, 1)')
    glow.addColorStop(0.3, 'rgba(255, 215, 120, 0.55)')
    glow.addColorStop(1, 'rgba(255, 200, 90, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 64, 64)
  })
}

// dust glinting in the beam
function createSparkGeometry() {
  const random = createRandom(97)
  const points = new Float32Array(90 * 3)
  for (let i = 0; i < 90; i++) {
    const angle = random() * Math.PI * 2
    const radius = 0.12 + random() * 0.36
    points.set([Math.cos(angle) * radius, 1.05 + random() * 1.5, Math.sin(angle) * radius], i * 3)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3))
  return geometry
}

// the ring of posts around the stand, with a velvet rope hanging between each pair
const POSTS = Array.from({ length: 4 }, (_, i) => {
  const angle = Math.PI / 4 + (i * Math.PI) / 2
  return new THREE.Vector3(Math.cos(angle) * 0.9, 0, Math.sin(angle) * 0.9)
})

function createRopeGeometry(from: THREE.Vector3, to: THREE.Vector3) {
  const points = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12
    const point = from.clone().lerp(to, t)
    // the rope sags most in the middle
    point.y = 0.82 - 0.17 * 4 * t * (1 - t)
    return point
  })
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, 0.021, 12, false)
}

export default function Showpiece({ winner, movie, movieIndex, reflections }: {
  winner: Winner
  // the winner's own entry in the catalogue, or a stand-in when it has none
  movie: Movie
  movieIndex: number
  reflections: THREE.Texture
}) {
  const turner = useRef<THREE.Group>(null)
  const sparks = useRef<THREE.Points>(null)
  const sparkMaterial = useRef<THREE.PointsMaterial>(null)

  const maps = useDisposableSet(() => ({
    front: createFrontTexture(movie, Math.max(movieIndex, 0)),
    back: createBackTexture(movie, emptyDetails, Math.max(movieIndex, 0)),
    spine: createSpineTexture(movie),
    marble: createMarbleTexture(),
    plate: createPlateTexture(winner),
    beam: createBeamTexture(),
    dot: createDotTexture(),
  }), movie)

  const shapes = useDisposableSet(() => ({
    cushion: createCushionGeometry(),
    piping: createPipingGeometry(),
    column: createColumnGeometry(),
    sparks: createSparkGeometry(),
    ...Object.fromEntries(POSTS.map((post, i) => [`rope${i}`, createRopeGeometry(post, POSTS[(i + 1) % POSTS.length])])),
  }), 'shapes') as Record<string, THREE.BufferGeometry>

  const materials = useDisposableSet(() => ({
    gold: new THREE.MeshStandardMaterial({
      color: '#d9ac4a', metalness: 1, roughness: 0.24, envMap: reflections, envMapIntensity: 0.85, fog: false,
    }),
    marble: new THREE.MeshStandardMaterial({
      map: maps.marble, metalness: 0.3, roughness: 0.14, envMap: reflections, envMapIntensity: 0.5, fog: false,
    }),
    // velvet: matte face-on, with a rosy sheen where it turns away
    velvet: new THREE.MeshPhysicalMaterial({
      color: WINE, roughness: 0.92, sheen: 1, sheenColor: new THREE.Color('#d0476a'), sheenRoughness: 0.38, fog: false,
    }),
    plastic: new THREE.MeshPhysicalMaterial({
      color: '#b58b2c', metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1,
      envMap: reflections, envMapIntensity: 0.8, fog: false,
    }),
  }), reflections)

  useFrame(({ clock }) => {
    const time = clock.elapsedTime
    // the case turns gently from side to side, so the light slides across its gloss
    turner.current!.rotation.y = Math.sin(time * 0.35) * 0.24
    sparks.current!.rotation.y = time * 0.09
    sparkMaterial.current!.opacity = 0.65 + Math.sin(time * 2.3) * 0.2
  })

  const sleeve = (map: THREE.Texture) => (
    <meshPhysicalMaterial
      map={map} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.34} roughness={0.34}
      clearcoat={1} clearcoatRoughness={0.06} envMap={reflections} envMapIntensity={0.28} fog={false}
    />
  )
  const ring = (y: number, radius: number, thickness: number) => (
    <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.gold}>
      <torusGeometry args={[radius, thickness, 12, 96]} />
    </mesh>
  )
  const caseBottom = CUSHION.height + CUSHION.y * 0.68

  return (
    <group>
      {/* two round marble steps, edged in gold */}
      <mesh position={[0, 0.035, 0]} material={materials.marble}>
        <cylinderGeometry args={[0.52, 0.54, 0.07, 72]} />
      </mesh>
      {ring(0.07, 0.515, 0.012)}
      <mesh position={[0, 0.103, 0]} material={materials.marble}>
        <cylinderGeometry args={[0.4, 0.42, 0.065, 72]} />
      </mesh>
      {ring(0.136, 0.397, 0.01)}

      <mesh geometry={shapes.column} material={materials.gold} />
      {ring(0.235, 0.14, 0.014)}
      {ring(0.785, 0.125, 0.012)}

      {/* the tray the cushion sits on */}
      <RoundedBox args={[0.74, 0.055, 0.57]} radius={0.016} smoothness={4} position={[0, 0.975, 0]} material={materials.gold} />
      <mesh position={[0, 1.004, 0]} material={materials.marble}>
        <boxGeometry args={[0.66, 0.008, 0.49]} />
      </mesh>

      <group position={[0, CUSHION.height, 0]}>
        <mesh geometry={shapes.cushion} material={materials.velvet} />
        <mesh geometry={shapes.piping} material={materials.gold} />
        {/* a tassel hanging from each corner */}
        {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
          <group key={`${x}:${z}`} position={[x * CUSHION.x * 0.84, -0.004, z * CUSHION.z * 0.84]}>
            <mesh material={materials.gold}>
              <sphereGeometry args={[0.017, 16, 12]} />
            </mesh>
            <mesh position={[x * 0.012, -0.052, z * 0.012]} material={materials.gold}>
              <coneGeometry args={[0.023, 0.082, 14, 1, true]} />
            </mesh>
          </group>
        )))}
      </group>

      {/* the case, leaning back on a small gold easel */}
      <group ref={turner} userData={{ moves: true }}>
        {[-0.1, 0.1].map((x) => (
          <mesh key={x} position={[x, caseBottom + 0.16, -0.125]} rotation={[0.28, 0, 0]} material={materials.gold}>
            <cylinderGeometry args={[0.007, 0.007, 0.34, 10]} />
          </mesh>
        ))}
        <mesh position={[0, caseBottom, 0.066]} rotation={[0, 0, Math.PI / 2]} material={materials.gold}>
          <cylinderGeometry args={[0.011, 0.011, 0.3, 14]} />
        </mesh>

        <group position={[0, caseBottom, 0.035]} rotation={[-LEAN, 0, 0]}>
          <group name={SHOWPIECE} position={[0, CASE_SIZE.height / 2, 0]}>
            <RoundedBox
              args={[CASE_SIZE.width, CASE_SIZE.height, CASE_SIZE.depth]} radius={0.011} smoothness={4}
              material={materials.plastic}
            />
            <mesh
              position={[0, 0, CASE_SIZE.depth / 2 + 0.0012]}
              userData={movieIndex >= 0 ? { movieIndex } : {}}
            >
              <planeGeometry args={[CASE_SIZE.width - 0.024, CASE_SIZE.height - 0.024]} />
              {sleeve(maps.front)}
            </mesh>
            <mesh position={[0, 0, -CASE_SIZE.depth / 2 - 0.0012]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[CASE_SIZE.width - 0.024, CASE_SIZE.height - 0.024]} />
              {sleeve(maps.back)}
            </mesh>
            <mesh position={[-CASE_SIZE.width / 2 - 0.0012, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[CASE_SIZE.depth - 0.018, CASE_SIZE.height - 0.05]} />
              {sleeve(maps.spine)}
            </mesh>
          </group>
        </group>
      </group>

      {/* brass plate on a little stand in front of the column */}
      <group position={[0, 0.27, 0.43]} rotation={[-0.42, 0, 0]}>
        <mesh material={materials.gold}>
          <boxGeometry args={[0.43, 0.14, 0.016]} />
        </mesh>
        <mesh position={[0, 0, 0.0095]}>
          <planeGeometry args={[0.4, 0.117]} />
          <meshBasicMaterial map={maps.plate} toneMapped={false} fog={false} />
        </mesh>
      </group>
      <mesh position={[0, 0.19, 0.42]} material={materials.gold}>
        <cylinderGeometry args={[0.012, 0.018, 0.11, 12]} />
      </mesh>

      {POSTS.map((post, i) => (
        <group key={i}>
          <group position={post}>
            <mesh position={[0, 0.022, 0]} material={materials.gold}>
              <cylinderGeometry args={[0.1, 0.115, 0.044, 40]} />
            </mesh>
            <mesh position={[0, 0.45, 0]} material={materials.gold}>
              <cylinderGeometry args={[0.02, 0.026, 0.84, 20]} />
            </mesh>
            <mesh position={[0, 0.9, 0]} material={materials.gold}>
              <sphereGeometry args={[0.042, 24, 18]} />
            </mesh>
          </group>
          <mesh geometry={shapes[`rope${i}`]} material={materials.velvet} />
        </group>
      ))}

      {/* a gold ring set into the carpet */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.04, 1.07, 96]} />
        <meshBasicMaterial color="#b8923f" fog={false} />
      </mesh>

      <mesh position={[0, 2.02, 0]}>
        <cylinderGeometry args={[0.09, 0.6, 1.95, 48, 1, true]} />
        <meshBasicMaterial
          map={maps.beam} transparent opacity={0.34} depthWrite={false} side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending} toneMapped={false} fog={false}
        />
      </mesh>
      <points ref={sparks} geometry={shapes.sparks} userData={{ moves: true }}>
        <pointsMaterial
          ref={sparkMaterial} map={maps.dot} size={0.022} transparent depthWrite={false}
          blending={THREE.AdditiveBlending} toneMapped={false} fog={false}
        />
      </points>
    </group>
  )
}
