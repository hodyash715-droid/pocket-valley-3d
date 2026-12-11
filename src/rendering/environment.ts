import * as THREE from 'three';

/**
 * Generates a warm, sunlit studio-sky PMREM IBL environment texture procedurally
 * (zero external HDRIs). Applying this as `scene.environment` gives PBR materials
 * realistic sky-blue top reflections, golden sun specular highlights, and lush
 * meadow ground bounce instead of flat dark shadows.
 */
export function createSunlitEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Gradient sky sphere with warm sunlit zenith, crisp horizon, and lush green bounce below
  const skyGeo = new THREE.SphereGeometry(20, 32, 20);
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 256;
  const ctx = skyCanvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#1e74d8');
    grad.addColorStop(0.24, '#5eb8ff');
    grad.addColorStop(0.46, '#ccecff');
    grad.addColorStop(0.51, '#fff3d6');
    grad.addColorStop(0.57, '#8bc368');
    grad.addColorStop(0.76, '#568d45');
    grad.addColorStop(1.0, '#365c30');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Bright golden sun disc + warm solar halo in upper-right sky
    const sunHalo = ctx.createRadialGradient(360, 76, 4, 360, 76, 78);
    sunHalo.addColorStop(0, 'rgba(255, 254, 240, 1.0)');
    sunHalo.addColorStop(0.18, 'rgba(255, 244, 205, 0.92)');
    sunHalo.addColorStop(0.48, 'rgba(255, 230, 170, 0.35)');
    sunHalo.addColorStop(1, 'rgba(255, 225, 160, 0.0)');
    ctx.fillStyle = sunHalo;
    ctx.fillRect(0, 0, 512, 256);

    // Soft bright cloud bands for glossy reflections on orbs, shells & eyes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    const clouds = [
      [85, 92, 54, 16],
      [215, 84, 66, 18],
      [445, 98, 48, 14],
      [150, 108, 40, 11],
    ];
    for (const [cx, cy, rx, ry] of clouds) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.mapping = THREE.EquirectangularReflectionMapping;

  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Extra emissive sun key orb so metallic/clearcoat specular highlights sparkle cleanly
  const sunBall = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 16, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 4.1, 3.2) })
  );
  sunBall.position.set(9.5, 11.5, 8.5);
  envScene.add(sunBall);

  // Soft sky-blue fill panel opposite the sun
  const fillPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 1.8, 2.3),
      side: THREE.DoubleSide,
    })
  );
  fillPanel.position.set(-11, 7, -8);
  fillPanel.lookAt(0, 0, 0);
  envScene.add(fillPanel);

  const envRT = pmrem.fromScene(envScene, 0.035);
  skyTex.dispose();
  skyGeo.dispose();
  skyMat.dispose();
  sunBall.geometry.dispose();
  (sunBall.material as THREE.Material).dispose();
  fillPanel.geometry.dispose();
  (fillPanel.material as THREE.Material).dispose();
  pmrem.dispose();

  return envRT.texture;
}
