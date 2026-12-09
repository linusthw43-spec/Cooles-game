// Shared uniforms (ARCHITECTURE 14.2). Exported names are frozen.
import * as THREE from 'three';
import { MAP_H, MAP_W } from '../../core/constants';
export interface SharedUniforms {
  uTime: { value: number };                         // seconds
  uNight: { value: number };                        // 0 day .. 1 night
  uSunDir: { value: THREE.Vector3 }; uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color }; uGroundColor: { value: THREE.Color };   // hemisphere light
  uFogColor: { value: THREE.Color }; uFogParams: { value: THREE.Vector4 };   // x falloff, y min, z max, w distance haze
  uDesat: { value: number }; uPressure: { value: number };                   // Dämmer presses in at night / in a deficit
  uExposure: { value: number }; uEmissiveBoost: { value: number };
  uLightTex: { value: THREE.DataTexture };          // 128², RGBA8, linear filter: R light (0..1 = level / 3, eased), G explored (eased), B network depth / 32, A reveal pulse
  uCellTex: { value: THREE.DataTexture };           // 128², RGBA8, nearest: R terrain + district tint index, G top height / 16, B emissive spill, A flags (1 street, 2 blass, 4 rubble, 8 water edge, 16 kerze district)
  uInvMap: { value: THREE.Vector2 };                // 1 / 128
  uCamPos: { value: THREE.Vector3 };
  uAccent: { value: THREE.Color };                  // city accent light colour
  uDaemmer: { value: number };                      // 1 normal, 0 when an ending removed the Dämmer
  uDim: { value: number };                          // 0..1 city-wide voluntary dimming (Dunkelstunde, »Stille Nacht«): windows and lamps sink together
}

function dataTexture(filter: THREE.MagnificationTextureFilter): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array(MAP_W * MAP_H * 4), MAP_W, MAP_H, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = filter;
  tex.minFilter = filter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** The one shared uniforms object. render-world creates it once per renderer; every world material references the entries by identity. */
export function createSharedUniforms(): SharedUniforms {
  return {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.8, 0.35).normalize() }, uSunColor: { value: new THREE.Color(1.0, 0.95, 0.85) },
    uSkyColor: { value: new THREE.Color(0.42, 0.52, 0.66) }, uGroundColor: { value: new THREE.Color(0.16, 0.17, 0.2) },
    uFogColor: { value: new THREE.Color(0x2a2448) }, uFogParams: { value: new THREE.Vector4(0.35, 0.55, 0.9, 0.004) },
    uDesat: { value: 0.75 }, uPressure: { value: 0 },
    uExposure: { value: 1.1 }, uEmissiveBoost: { value: 1 },
    uLightTex: { value: dataTexture(THREE.LinearFilter) },
    uCellTex: { value: dataTexture(THREE.NearestFilter) },
    uInvMap: { value: new THREE.Vector2(1 / MAP_W, 1 / MAP_H) },
    uCamPos: { value: new THREE.Vector3() },
    uAccent: { value: new THREE.Color(0xffb347) },
    uDaemmer: { value: 1 },
    uDim: { value: 0 },
  };
}
