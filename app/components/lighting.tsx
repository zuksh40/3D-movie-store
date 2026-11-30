import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { StoreLayout } from './dimensions'

// Real lights cost a lot on every pixel, and the store's ceiling panels never move. So instead the
// light from the panels is worked out by one short formula: they are evenly spaced, so each point
// only needs the panel on either side of it, however long the aisle is.

const TURN_ROWS = 4

// shared by every store material, one per row of panels:
// (position of the first panel, spacing, how many, z of the row)
const mainPanels = { value: new THREE.Vector4(0, 1, 0, 0) }
const turnPanels = { value: Array.from({ length: TURN_ROWS }, () => new THREE.Vector4(0, 1, 0, 0)) }

export function setPanels(layout: StoreLayout) {
  const { mainRow, turnRows } = layout
  mainPanels.value.set(mainRow.first, mainRow.spacing, mainRow.count, mainRow.z)
  turnPanels.value.forEach((uniform, i) => {
    const row = turnRows[i]
    if (row) uniform.set(row.first, row.spacing, row.count, row.z)
    else uniform.set(0, 1, 0, 0)
  })
}

const vertexDeclarations = /* glsl */ `
varying vec3 vStorePosition;
varying vec3 vStoreNormal;
`

const vertexBody = /* glsl */ `
vec4 storePosition = vec4(transformed, 1.0);
vec3 storeNormal = normal;
#ifdef USE_INSTANCING
  storePosition = instanceMatrix * storePosition;
  storeNormal = mat3(instanceMatrix) * storeNormal;
#endif
vStorePosition = (modelMatrix * storePosition).xyz;
vStoreNormal = mat3(modelMatrix) * storeNormal;
`

const fragmentDeclarations = /* glsl */ `
uniform vec4 uMainPanels;
uniform vec4 uTurnPanels[4];
uniform float uGlow;
uniform float uShine;
varying vec3 vStorePosition;
varying vec3 vStoreNormal;

// x: soft light reaching the surface, y: the panel's reflection on glossy things
vec2 storePanel(vec3 p, vec3 n, vec3 view, vec3 lamp, float along, float spacing) {
  // fades to nothing one spacing away, so panels can come and go without a visible seam
  float reach = max(1.0 - (along * along) / (spacing * spacing), 0.0);
  vec3 toLamp = lamp - p;
  float d2 = dot(toLamp, toLamp);
  vec3 direction = toLamp * inversesqrt(d2);
  float light = (0.2 + 0.8 * max(dot(n, direction), 0.0)) * reach / (1.0 + d2 * 0.75);
  float gloss = 0.0;
  // matte surfaces skip the costly reflection
  if (uShine > 0.0) {
    float g = max(dot(n, normalize(direction + view)), 0.0);
    g *= g; g *= g; g *= g; g *= g; g *= g;
    gloss = g * reach / (1.0 + d2 * 0.25);
  }
  return vec2(light, gloss);
}

// the two panels on either side of this point along one row of them
vec2 storeRow(vec3 p, vec3 n, vec3 view, vec4 row, float position, bool alongX) {
  vec2 sum = vec2(0.0);
  float before = floor((row.x - position) / row.y);
  for (int k = 0; k <= 1; k++) {
    float i = before + float(k);
    if (i >= 0.0 && i < row.z) {
      float at = row.x - i * row.y;
      vec3 lamp = alongX ? vec3(at, 2.75, row.w) : vec3(0.0, 2.75, at);
      sum += storePanel(p, n, view, lamp, position - at, row.y);
    }
  }
  return sum;
}

vec3 storeLighting(vec3 base) {
  vec3 p = vStorePosition;
  vec3 n = normalize(vStoreNormal);
  vec3 view = normalize(cameraPosition - p);
  vec2 sum = vec2(0.0);

  // each aisle's panels only matter in and near that aisle
  float inMain = 1.0 - smoothstep(1.5, 3.0, abs(p.x));
  if (inMain > 0.0) sum += inMain * storeRow(p, n, view, uMainPanels, p.z, false);
  for (int r = 0; r < 4; r++) {
    vec4 row = uTurnPanels[r];
    float inTurn = 1.0 - smoothstep(1.5, 3.0, abs(p.z - row.w));
    // only between one spacing before the row's first panel and one after its last
    if (inTurn > 0.0 && p.x < row.x + row.y && p.x > row.x - row.z * row.y) {
      sum += inTurn * storeRow(p, n, view, row, p.x, true);
    }
  }

  // a dim cool base, a little stronger on surfaces facing up
  vec3 ambient = vec3(0.07, 0.075, 0.09) + 0.04 * (n.y * 0.5 + 0.5);
  vec3 warm = vec3(1.0, 0.93, 0.82);
  return base * (ambient + warm * sum.x * 2.5 + uGlow) + warm * sum.y * uShine;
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
      uMainPanels: mainPanels, uTurnPanels: turnPanels, uGlow: { value: glow }, uShine: { value: shine },
    })
    shader.vertexShader = vertexDeclarations + shader.vertexShader
      .replace('#include <project_vertex>', `#include <project_vertex>\n${vertexBody}`)
    if (atlasScale) {
      shader.uniforms.uAtlasScale = { value: new THREE.Vector2(...atlasScale) }
      shader.vertexShader = 'attribute vec2 atlasOffset;\nuniform vec2 uAtlasScale;\n' + shader.vertexShader
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uv * uAtlasScale + atlasOffset;')
    }
    shader.fragmentShader = fragmentDeclarations + shader.fragmentShader
      .replace('#include <opaque_fragment>', 'outgoingLight = storeLighting(diffuseColor.rgb);\n#include <opaque_fragment>')
  }
  // all store materials share their compiled shaders
  material.customProgramCacheKey = () => (atlasScale ? 'store-lit-atlas' : 'store-lit')
  return material
}

// <StoreSurface map={…} /> inside a mesh gives it a store material
export function StoreSurface(options: StoreMaterialOptions) {
  const { map, color, glow, shine, transparent, opacity, depthWrite } = options
  const material = useMemo(() => {
    const parameters: StoreMaterialOptions = { glow, shine }
    // three.js warns about parameters that are present but undefined
    for (const [key, value] of Object.entries({ map, color, transparent, opacity, depthWrite })) {
      if (value !== undefined) Object.assign(parameters, { [key]: value })
    }
    return createStoreMaterial(parameters)
  }, [map, color, glow, shine, transparent, opacity, depthWrite])
  useEffect(() => () => material.dispose(), [material])
  return <primitive object={material} attach="material" />
}
