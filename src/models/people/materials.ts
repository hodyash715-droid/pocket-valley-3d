import * as THREE from 'three';
import { livingFillColor, livingFillUniform } from '../../rendering/livingSurfaces';

/** The three surfaces of a person: outfit, skin (with eyes and lashes) and hair. */
export type PersonSurface = 'outfit' | 'skin' | 'hair';

const fill = (kind: PersonSurface): string => /* glsl */ `
${kind === 'hair' ? 'reflectedLight.indirectDiffuse = mix( vec3( dot( reflectedLight.indirectDiffuse, vec3( 0.3, 0.6, 0.1 ) ) ), reflectedLight.indirectDiffuse, 0.5 );' : ''}
reflectedLight.indirectDiffuse *= vec3( ${SHADE_TINT[kind]} );
reflectedLight.indirectDiffuse += material.diffuseColor * uFillColor * uFill * ( 0.55 + 0.45 * normalize( vWorldN ).y );
`;

/** In the shade only blue sky light is left. Real ground and neighbours send warm light back, so people stay human. */
const SHADE_TINT: Record<PersonSurface, string> = { skin: '1.32, 1.0, 0.70', outfit: '1.12, 1.0, 0.84', hair: '1.14, 0.92, 0.90' };

/** Light that enters the skin comes out a little further round, and redder. */
const SKIN_LIGHT = /* glsl */ `
void RE_Direct_Skin( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  float nl = dot( geometryNormal, directLight.direction );
  float past = max( 0.0, ( nl + 0.42 ) / 1.42 ) - max( nl, 0.0 );
  float back = pow( saturate( dot( geometryViewDir, -normalize( directLight.direction + geometryNormal * 0.45 ) ) ), 3.0 ) * 0.22;
  reflectedLight.directDiffuse += directLight.color * material.diffuseColor * vec3( 1.0, 0.40, 0.26 ) * ( past * 0.85 + back ) * RECIPROCAL_PI;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Skin
`;

/** Hair shines across its strands in two bands: a white one, and a coloured one further down. */
const HAIR_LIGHT = /* glsl */ `
vec3 hairAlong = vec3( 0.0, 1.0, 0.0 );
float hairShift = 0.0;
float hairGleam = 0.5;
float strandShine( vec3 along, vec3 h, float power ) {
  float th = dot( along, h );
  return smoothstep( -1.0, 0.0, th ) * pow( sqrt( max( 0.0, 1.0 - th * th ) ), power );
}
void RE_Direct_Hair( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  float nl = dot( geometryNormal, directLight.direction );
  float lit = saturate( ( nl + 0.35 ) / 1.35 );
  vec3 h = normalize( directLight.direction + geometryViewDir );
  float one = strandShine( normalize( hairAlong + geometryNormal * ( hairShift - 0.10 ) ), h, 70.0 );
  float two = strandShine( normalize( hairAlong + geometryNormal * ( hairShift + 0.12 ) ), h, 16.0 );
  float back = pow( saturate( dot( geometryViewDir, -directLight.direction ) ), 4.0 );
  reflectedLight.directDiffuse += directLight.color * material.diffuseColor * ( lit + back * 0.5 ) * RECIPROCAL_PI;
  reflectedLight.directSpecular += directLight.color * lit * ( vec3( 0.040 * one * hairGleam ) + material.diffuseColor * two * 0.30 ) * vHairShade;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Hair
`;

export interface PersonDyes {
  /** Colour of the outfit's main cloth, and of its second cloth. */
  main?: THREE.Color;
  second?: THREE.Color;
  hair?: THREE.Color;
}

export function personMaterial(
  kind: PersonSurface,
  maps: { colour: THREE.Texture; normal?: THREE.Texture; surface?: THREE.Texture },
  dyes: PersonDyes = {},
  /** Hair above this slanted plane is hidden by a hat. */
  band?: { y: number; z: number; lean: number }
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: kind === 'outfit' ? 1 : 0 });
  mat.name = `person-${kind}`;
  mat.map = maps.colour;
  if (maps.normal) mat.normalMap = maps.normal;
  if (maps.surface) {
    mat.roughnessMap = maps.surface;
    mat.aoMap = maps.surface;
    if (kind === 'outfit') mat.metalnessMap = maps.surface;
  }
  mat.envMapIntensity = 1;
  // cloth is a single sheet: hems, hoods and sleeves show their inside
  mat.side = kind === 'skin' ? THREE.FrontSide : THREE.DoubleSide;
  // the multisampled picture turns the see-through edges of lashes and strands into soft ones
  if (kind !== 'outfit') mat.alphaToCoverage = true;
  if (kind === 'skin') mat.alphaTest = 0.4;
  if (kind === 'hair') {
    mat.alphaTest = 0.36;
    mat.roughness = 0.62;
    mat.envMapIntensity = 0.3;
  }
  mat.defines = { ...mat.defines, WET_BODY: '' };
  const uniforms = {
    uFill: livingFillUniform,
    uFillColor: livingFillColor,
    uDyeMain: { value: dyes.main ?? new THREE.Color(0.5, 0.5, 0.5) },
    uDyeSecond: { value: dyes.second ?? new THREE.Color(0.5, 0.5, 0.5) },
    uBand: { value: new THREE.Vector3(band?.y ?? 99, band?.z ?? 0, band?.lean ?? 0) },
    uHair: { value: dyes.hair ?? new THREE.Color(0.2, 0.1, 0.05) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldN;\n#ifdef PERSON_HAIR\nattribute float shade;\nvarying float vHairShade;\nvarying vec3 vRest;\n#endif')
      .replace(
        '#include <defaultnormal_vertex>',
        '#include <defaultnormal_vertex>\nvWorldN = inverseTransformDirection( transformedNormal, viewMatrix );\n#ifdef PERSON_HAIR\nvHairShade = shade;\nvRest = ( bindMatrix * vec4( position, 1.0 ) ).xyz;\n#endif'
      );
    let f = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWorldN;\nuniform float uFill;\nuniform vec3 uFillColor, uDyeMain, uDyeSecond, uHair;\n#ifdef PERSON_HAIR\nuniform vec3 uBand;\nvarying float vHairShade;\nvarying vec3 vRest;\n#endif'
      )
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${fill(kind)}`);
    if (kind === 'outfit') {
      f = f.replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec4 cloth = texture2D( map, vMapUv );
        // alpha 0.5 = as painted; above it the main dye, below it the second one
        float dye = cloth.a * 2.0 - 1.0;
        diffuseColor.rgb = cloth.rgb * mix( vec3( 1.0 ), uDyeMain * 2.0, saturate( dye ) ) * mix( vec3( 1.0 ), uDyeSecond * 2.0, saturate( -dye ) );`
      );
    }
    if (kind === 'skin') f = f.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${SKIN_LIGHT}`);
    if (kind === 'hair') {
      f = f
        .replace(
          '#include <map_fragment>',
          /* glsl */ `
          if ( vRest.y - uBand.x > ( vRest.z - uBand.y ) * uBand.z ) discard;
          vec4 strand = texture2D( map, vMapUv );
          // far away the thin strands average out: keep the head covered
          float far = max( length( dFdx( vMapUv ) ), length( dFdy( vMapUv ) ) ) * 1024.0;
          diffuseColor.a = strand.a * ( 1.0 + 0.12 * log2( max( far, 1.0 ) ) );
          diffuseColor.rgb = uHair * ( 0.18 + 1.65 * strand.g ) * vHairShade;`
        )
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${HAIR_LIGHT}`)
        .replace(
          '#include <lights_physical_fragment>',
          /* glsl */ `#include <lights_physical_fragment>
          {
            vec3 dx = dFdx( vViewPosition ), dy = dFdy( vViewPosition );
            vec2 ux = dFdx( vMapUv ), uy = dFdy( vMapUv );
            vec3 along = ( dy * ux.x - dx * uy.x ) * sign( ux.x * uy.y - ux.y * uy.x );
            hairAlong = normalize( along + vec3( 0.0, 1e-5, 0.0 ) );
            hairShift = ( strand.g - 0.5 ) * 0.5;
            hairGleam = strand.g * strand.g * 1.6;
          }`
        );
      // hair normals follow the head, not each card's own side
      f = f.replace('#include <normal_fragment_begin>', 'float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;');
    }
    shader.fragmentShader = f;
  };
  mat.defines = { ...mat.defines, ALWAYS_SEEN: '', ...(kind === 'hair' ? { PERSON_HAIR: '' } : {}) };
  mat.customProgramCacheKey = () => `person-v3-${kind}`;
  return mat;
}
