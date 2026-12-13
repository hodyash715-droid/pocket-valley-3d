import * as THREE from 'three';

/**
 * Painted look for creatures and people: two clean bands of light instead of a soft gradient,
 * a bright rim on the edges facing away from the camera, and a dark ink outline.
 * The shading is a small patch of the standard material, so shadows, fog, hit flashes and the
 * evolution glow keep working unchanged.
 */

/** Rim strength, shared by every painted material: the world lowers it at night. */
export const toonRimUniform = { value: 1 };

const OUTLINE_COLOR = 0x171b2e;

export function applyToonShading(mat: THREE.MeshStandardMaterial, rim = 0.5): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uToonRim = toonRimUniform;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uToonRim;')
      .replace(
        '#include <lights_physical_pars_fragment>',
        `#include <lights_physical_pars_fragment>
        void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          float d = dot( geometryNormal, directLight.direction );
          // two bands: a lit side and a softly lit turn, with a narrow blend between them
          float band = smoothstep( -0.08, 0.06, d ) * 0.42 + smoothstep( 0.4, 0.52, d ) * 0.4;
          vec3 irradiance = band * directLight.color;
          reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Toon`
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          float toonEdge = 1.0 - saturate( dot( normalize( vViewPosition ), normal ) );
          float toonRim = smoothstep( 0.62, 0.86, toonEdge ) * ( 0.45 + 0.55 * saturate( normal.y * 0.5 + 0.5 ) );
          outgoingLight += mix( diffuseColor.rgb, vec3( 1.0, 0.97, 0.9 ), 0.45 ) * toonRim * uToonRim * ${rim.toFixed(2)};
        }
        #include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => 'toon-' + rim.toFixed(2);
  mat.needsUpdate = true;
}

/** One ink material for every outline: the thickness is set in world units inside the shader. */
let inkMaterial: THREE.MeshBasicMaterial | null = null;
function getInkMaterial(): THREE.MeshBasicMaterial {
  if (inkMaterial) return inkMaterial;
  const mat = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      #ifdef USE_SKINNING
        vec3 inkNormal = normalize( transformedNormal );
        #ifdef FLIP_SIDED
          inkNormal = -inkNormal; // the back-face pass flips it; the hull must still grow outwards
        #endif
      #else
        vec3 inkNormal = normalize( normalMatrix * normal );
      #endif
      // the same width on every model whatever its scale, a little wider far away so it never breaks up
      mvPosition.xyz += inkNormal * 0.028 * clamp( -mvPosition.z / 7.0, 0.8, 2.4 );
      gl_Position = projectionMatrix * mvPosition;`
    );
  };
  mat.customProgramCacheKey = () => 'ink';
  inkMaterial = mat;
  return mat;
}

/**
 * Ink outline: a copy of each mesh drawn inside-out and pushed out along its normals.
 * The material is shared by every model and is never disposed.
 */
export function addOutline(root: THREE.Object3D): void {
  const mat = getInkMaterial();
  const sources: THREE.Mesh[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !mesh.userData.isContactShadow && !mesh.userData.isOutline) sources.push(mesh);
  });
  for (const src of sources) {
    const skinned = src as THREE.SkinnedMesh;
    let line: THREE.Mesh;
    if (skinned.isSkinnedMesh) {
      const s = new THREE.SkinnedMesh(src.geometry, mat);
      s.bind(skinned.skeleton, skinned.bindMatrix);
      line = s;
    } else {
      line = new THREE.Mesh(src.geometry, mat);
    }
    line.name = src.name + '_ink';
    line.position.copy(src.position);
    line.quaternion.copy(src.quaternion);
    line.scale.copy(src.scale);
    line.userData.isOutline = true;
    line.castShadow = false;
    line.receiveShadow = false;
    line.frustumCulled = false;
    line.visible = src.visible;
    src.parent?.add(line);
  }
}
