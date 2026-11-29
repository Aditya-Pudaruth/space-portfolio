import * as THREE from 'three'

// A smooth positive cosine gives the illustrative Sun a broad transition
// into night. Fully lit areas retain their original diffuse response.
const softPlanetLighting = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
  `float planetLightAngle = dot(geometryNormal, directLight.direction);
   const float planetPenumbra = 0.32;
   float planetEdge = max(planetPenumbra - abs(planetLightAngle), 0.0);
   float planetDiffuse = max(planetLightAngle, 0.0)
     + planetEdge * planetEdge / (4.0 * planetPenumbra);
   reflectedLight.directDiffuse += planetDiffuse * directLight.color * BRDF_Lambert(material.diffuseColor);`,
)

/** Keep existing texture/shadow hooks while softening the day/night boundary. */
export function softenPlanetLight<T extends THREE.MeshStandardMaterial>(material: T): T {
  const customize = material.onBeforeCompile.bind(material)
  const baseCacheKey = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    customize(shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', softPlanetLighting)
  }
  material.customProgramCacheKey = () => baseCacheKey + '-soft-planet-diffuse-v1'
  material.dithering = true
  return material
}
