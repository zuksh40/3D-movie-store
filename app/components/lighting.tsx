import * as THREE from 'three'
import { LIGHT_SPACING, PITCH } from './dimensions'

// Real lights cost a lot on every pixel, and the store's ceiling panels never move. So instead the
// light from the panels is worked out by one short formula: the aisles form a grid and the panels
// are evenly spaced along it, so each point only needs the panels on either side, however big the store.
//
// It is worked out at the corners of each shape and blended across it, which costs a small fraction
// of doing it for every pixel. Large surfaces must therefore be cut into pieces no wider than
// about LIGHT_DETAIL, or the pools of light under the panels get lost between their corners.

export const LIGHT_DETAIL = 0.34

// how many pieces to cut a side of this length into
export const lightSegments = (length: number) => Math.max(1, Math.ceil(length / LIGHT_DETAIL))

const vertexBody = /* glsl */ `
vec4 storePosition = vec4(transformed, 1.0);
vec3 storeNormal = normal;
#ifdef USE_INSTANCING
  storePosition = instanceMatrix * storePosition;
  storeNormal = mat3(instanceMatrix) * storeNormal;
#endif
vStorePosition = (modelMatrix * storePosition).xyz;
vStoreNormal = mat3(modelMatrix) * storeNormal;
storeLighting();
`

const fragmentDeclarations = /* glsl */ `
varying vec3 vStoreLight;
varying vec3 vStoreGloss;
`

const lightingFunctions = /* glsl */ `
#define PITCH ${PITCH.toFixed(4)}
#define SPACING ${LIGHT_SPACING.toFixed(4)}
uniform float uGlow;
uniform float uShine;
vec3 vStorePosition;
vec3 vStoreNormal;
varying vec3 vStoreLight;
varying vec3 vStoreGloss;

// x: soft light reaching the surface, y: the panel's reflection on glossy things
vec2 storePanel(vec3 p, vec3 n, vec3 view, vec3 lamp, float along) {
  // fades to nothing one spacing away, so panels can come and go without a visible seam
  float reach = max(1.0 - (along * along) / (SPACING * SPACING), 0.0);
  vec3 toLamp = lamp - p;
  float d2 = dot(toLamp, toLamp);
  vec3 direction = toLamp * inversesqrt(d2);
  float light = (0.2 + 0.8 * max(dot(n, direction), 0.0)) * reach / (1.0 + d2 * 0.75);
  float gloss = 0.0;
  // matte surfaces skip the costly reflection
  if (uShine > 0.0) {
    float g = max(dot(n, normalize(direction + view)), 0.0);
    g *= g; g *= g; g *= g; g *= g;
    gloss = g * reach / (1.0 + d2 * 0.25);
  }
  return vec2(light, gloss);
}

// the two panels on either side of this point along one line of the grid.
// Panels over crossings belong to two lines, so the second line counts them only in part.
vec2 storeRow(vec3 p, vec3 n, vec3 view, float line, float position, bool alongX, float crossingShare) {
  vec2 sum = vec2(0.0);
  float before = floor(position / SPACING);
  for (int k = 0; k <= 1; k++) {
    float i = before + float(k);
    float share = abs(mod(i + 0.5, 4.0) - 0.5) < 0.25 ? crossingShare : 1.0;
    float at = i * SPACING;
    vec3 lamp = alongX ? vec3(at, 2.75, line) : vec3(line, 2.75, at);
    sum += share * storePanel(p, n, view, lamp, position - at);
  }
  return sum;
}

void storeLighting() {
  vec3 p = vStorePosition;
  vec3 n = normalize(vStoreNormal);
  vec3 view = normalize(cameraPosition - p);
  vec2 sum = vec2(0.0);

  // the nearest line of the grid each way; its panels only matter in and near that aisle
  float lineX = floor(p.x / PITCH + 0.5) * PITCH;
  float lineZ = floor(p.z / PITCH + 0.5) * PITCH;
  float nearX = 1.0 - smoothstep(1.5, 3.0, abs(p.x - lineX));
  float nearZ = 1.0 - smoothstep(1.5, 3.0, abs(p.z - lineZ));
  if (nearX > 0.0) sum += nearX * storeRow(p, n, view, lineX, p.z, false, 1.0);
  if (nearZ > 0.0) sum += nearZ * storeRow(p, n, view, lineZ, p.x, true, 1.0 - nearX);

  // each wing has its own colour of light
  float series = max(
    smoothstep(1.4, 2.6, p.x) * smoothstep(-7.0, -5.0, p.z),
    smoothstep(PITCH + 1.45, PITCH + 2.6, p.x) * smoothstep(-PITCH - 6.0, -PITCH - 4.0, p.z));
  float winners = (1.0 - smoothstep(1.5, 2.5, abs(p.x))) * smoothstep(3.0 * PITCH + 0.4, 3.0 * PITCH + 2.4, -p.z);

  // a dim base, a little stronger on surfaces facing up
  vec3 ambient = mix(vec3(0.07, 0.075, 0.09), vec3(0.085, 0.065, 0.15), series) + 0.04 * (n.y * 0.5 + 0.5);
  vec3 tint = mix(mix(vec3(1.0, 0.93, 0.82), vec3(0.98, 0.8, 0.95), series), vec3(1.0, 0.84, 0.55), winners);
  vStoreLight = ambient + tint * sum.x * 2.5 + uGlow;
  vStoreGloss = tint * sum.y * uShine * 0.8;
}
`

export type StoreMaterialOptions = THREE.MeshBasicMaterialParameters & {
  // light of its own, so signs and posters stay readable between panels
  glow?: number
  // how strongly it reflects the panels
  shine?: number
  // set when the map is a sheet of many posters: the size of one, in texture coordinates.
  // Each instance then needs an `atlasOffset` attribute saying where its own poster is.
  atlasScale?: [number, number]
}

export function createStoreMaterial({ glow = 0, shine = 0, atlasScale, ...parameters }: StoreMaterialOptions) {
  const material = new THREE.MeshBasicMaterial(parameters)
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uGlow: { value: glow }, uShine: { value: shine },
    })
    shader.vertexShader = lightingFunctions + shader.vertexShader
      .replace('#include <project_vertex>', `#include <project_vertex>\n${vertexBody}`)
    if (atlasScale) {
      shader.uniforms.uAtlasScale = { value: new THREE.Vector2(...atlasScale) }
      shader.vertexShader = 'attribute vec2 atlasOffset;\nuniform vec2 uAtlasScale;\n' + shader.vertexShader
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uv * uAtlasScale + atlasOffset;')
    }
    shader.fragmentShader = fragmentDeclarations + shader.fragmentShader
      .replace('#include <opaque_fragment>', 'outgoingLight = diffuseColor.rgb * vStoreLight + vStoreGloss;\n#include <opaque_fragment>')
  }
  // all store materials share their compiled shaders
  material.customProgramCacheKey = () => (atlasScale ? 'store-lit-atlas' : 'store-lit')
  return material
}

// Surfaces that look alike share one material. The graphics card then keeps its settings from one
// shape to the next instead of loading them again, which saves the processor much work per frame.
const surfaces = new Map<string, THREE.MeshBasicMaterial>()

type SurfaceOptions = StoreMaterialOptions & {
  // set on a shape drawn many times at once, and on one whose copies each have a colour:
  // each needs a shader of its own, so they must not share a material with the others
  copies?: 'plain' | 'coloured'
}

function sharedSurface({ copies, ...options }: SurfaceOptions) {
  const { map, color, glow, shine, transparent, opacity, depthWrite, vertexColors, side } = options
  const key = [copies, map?.uuid, color, glow, shine, transparent, opacity, depthWrite, vertexColors, side].join('|')
  let material = surfaces.get(key)
  if (!material) {
    // three.js warns about parameters that are present but undefined
    const given = Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined))
    material = createStoreMaterial(given)
    // kept for as long as the page is open
    surfaces.set(key, material)
  }
  return material
}

// <StoreSurface map={…} /> inside a mesh gives it a store material
export function StoreSurface(options: SurfaceOptions) {
  return <primitive object={sharedSurface(options)} attach="material" />
}
