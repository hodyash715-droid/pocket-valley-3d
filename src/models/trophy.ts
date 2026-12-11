import * as THREE from 'three';

/**
 * The Champions' Cup: a gold two-handled cup on a dark plinth, about 1.5 units tall.
 * Shown on its pedestal at Crown Arena and in the victory card.
 */
export function createTrophyModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ChampionsCup';

  const gold = new THREE.MeshStandardMaterial({ color: 0xf6c544, metalness: 0.92, roughness: 0.2, emissive: 0x6b4a00, emissiveIntensity: 0.35 });
  const goldDark = new THREE.MeshStandardMaterial({ color: 0xc9952a, metalness: 0.9, roughness: 0.32 });
  const plinth = new THREE.MeshStandardMaterial({ color: 0x2a2233, metalness: 0.3, roughness: 0.45 });
  const gem = new THREE.MeshStandardMaterial({ color: 0x7fe7ff, emissive: 0x39c8ff, emissiveIntensity: 1.6, roughness: 0.15 });

  // Bowl, stem and foot turned from one profile.
  const profile: [number, number][] = [
    [0.0, 0.0], [0.3, 0.0], [0.32, 0.04], [0.2, 0.09], [0.075, 0.16], [0.06, 0.3], [0.1, 0.36], [0.07, 0.42],
    [0.12, 0.5], [0.26, 0.62], [0.36, 0.8], [0.4, 1.0], [0.41, 1.1], [0.385, 1.1], [0.36, 0.98], [0.3, 0.8],
    [0.18, 0.66], [0.0, 0.62],
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40), gold);
  cup.position.y = 0.38;
  cup.castShadow = true;
  group.add(cup);

  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.028, 10, 40), goldDark);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.38 + 1.1;
  group.add(lip);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.022, 8, 40), goldDark);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.38 + 0.9;
  group.add(band);

  // Two curled handles.
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.38, 1.02, 0),
      new THREE.Vector3(side * 0.62, 1.0, 0),
      new THREE.Vector3(side * 0.66, 0.74, 0),
      new THREE.Vector3(side * 0.46, 0.56, 0),
      new THREE.Vector3(side * 0.27, 0.62, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.035, 8), gold);
    handle.position.y = 0.38;
    handle.castShadow = true;
    group.add(handle);
  }

  // Crown points around the rim, each tipped with a gem.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 10;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), gold);
    spike.position.set(Math.cos(a) * 0.4, 0.38 + 1.2, Math.sin(a) * 0.4);
    spike.rotation.y = -a;
    group.add(spike);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), gem);
    jewel.position.set(Math.cos(a) * 0.4, 0.38 + 1.33, Math.sin(a) * 0.4);
    group.add(jewel);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), gem);
  star.position.set(0, 0.38 + 0.78, 0.35);
  star.scale.set(1, 1.4, 0.5);
  group.add(star);

  // Stepped plinth.
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.2, 8), plinth);
  base.position.y = 0.1;
  base.castShadow = true;
  group.add(base);
  const step = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.18, 8), plinth);
  step.position.y = 0.29;
  group.add(step);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.02), goldDark);
  plate.position.set(0, 0.12, 0.44);
  group.add(plate);

  return group;
}
