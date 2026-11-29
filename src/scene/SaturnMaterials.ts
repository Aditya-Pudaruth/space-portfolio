import * as THREE from 'three'

export const SATURN_POLAR_SCALE = 0.9
export const SATURN_RING_INNER = 1.03
export const SATURN_RING_OUTER = 1.85

// Apply the shadow inside the Sun's point-light pass. The directional fill
// represents scattered light and cannot cast the same ring shadows.
function shadowedPointLights(visibility: string) {
  return THREE.ShaderChunk.lights_fragment_begin.replace(
    'getPointLightInfo( pointLight, geometryPosition, directLight );',
    `getPointLightInfo( pointLight, geometryPosition, directLight );
     directLight.color *= ${visibility};`,
  )
}

/** Project sunlight through the ring plane onto Saturn's cloud surface. */
export function saturnMaterial(surface: THREE.Texture, rings: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({ map: surface, roughness: 1, metalness: 0, dithering: true })
  material.onBeforeCompile = shader => {
    shader.uniforms.saturnRings = { value: rings }
    shader.uniforms.saturnRingBounds = { value: new THREE.Vector2(SATURN_RING_INNER, SATURN_RING_OUTER) }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vSaturnCenter; varying vec3 vSaturnAxis;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vSaturnCenter = modelViewMatrix[3].xyz;
      vSaturnAxis = normalize(mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0));`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D saturnRings; uniform vec2 saturnRingBounds;
      varying vec3 vSaturnCenter; varying vec3 vSaturnAxis;

      float ringSunVisibility(vec3 cloudPoint, vec3 toLight) {
        vec3 ringAxis = normalize(vSaturnAxis);
        float incidence = dot(toLight, ringAxis);
        if (abs(incidence) < 0.001) return 1.0;

        float travel = dot(vSaturnCenter - cloudPoint, ringAxis) / incidence;
        if (travel <= 0.0 || travel >= 1.0) return 1.0;

        float ringRadius = length(cloudPoint + toLight * travel - vSaturnCenter);
        float ringUv = (ringRadius - saturnRingBounds.x) / (saturnRingBounds.y - saturnRingBounds.x);
        float edge = smoothstep(saturnRingBounds.x, saturnRingBounds.x + 0.025, ringRadius)
          * (1.0 - smoothstep(saturnRingBounds.y - 0.025, saturnRingBounds.y, ringRadius));
        float density = texture2D(saturnRings, vec2(clamp(ringUv, 0.0, 1.0), 0.5)).a;
        return 1.0 - density * edge * 0.78;
      }`)
      .replace('#include <lights_fragment_begin>', shadowedPointLights('ringSunVisibility(geometryPosition, pointLight.position - geometryPosition)'))
  }
  material.customProgramCacheKey = () => 'saturn-ring-shadow-on-clouds-v2'
  return material
}

/** Saturn's oblate body casts a soft shadow onto its translucent rings. */
export function saturnRingMaterial(map: THREE.Texture, radius: number) {
  const material = new THREE.MeshStandardMaterial({
    map, color: new THREE.Color(1.12, 1.08, 1), roughness: 1, metalness: 0,
    transparent: true, opacity: 1, alphaTest: 0.025, side: THREE.DoubleSide,
    depthWrite: false, forceSinglePass: true, dithering: true,
  })
  material.onBeforeCompile = shader => {
    shader.uniforms.saturnRadii = { value: new THREE.Vector3(radius, radius, radius * SATURN_POLAR_SCALE) }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vRingPoint; varying mat3 vRingBasis;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vRingPoint = position;
      vRingBasis = mat3(modelViewMatrix);`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 saturnRadii; varying vec3 vRingPoint; varying mat3 vRingBasis;

      float globeSunVisibility(vec3 toLight) {
        // Transform the light ray from view space into the ring's local plane.
        vec3 ray = (toLight * vRingBasis) / saturnRadii;
        vec3 point = vRingPoint / saturnRadii;
        float approach = clamp(-dot(point, ray) / max(dot(ray, ray), 0.000001), 0.0, 1.0);
        float separation = length(point + ray * approach);
        float shadow = 1.0 - smoothstep(0.94, 1.04, separation);
        return 1.0 - shadow * 0.88;
      }`)
      .replace('#include <lights_fragment_begin>', shadowedPointLights('globeSunVisibility(pointLight.position - geometryPosition)'))
  }
  material.customProgramCacheKey = () => 'saturn-oblate-shadow-on-rings-v2'
  return material
}
