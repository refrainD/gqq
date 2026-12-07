import * as THREE from 'three';

// 程序化生成草间弥生风立体波点贴图（圆盘 + 左上高光）
function createPolkaDotTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(54, 54, 6, 64, 64, 58);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.55, 'rgba(255, 245, 252, 0.96)');
  grad.addColorStop(0.85, 'rgba(255, 230, 244, 0.72)');
  grad.addColorStop(1, 'rgba(255, 230, 244, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fill();

  // 左上方高光波点，增强球体体积感
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(43, 43, 13, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// 生成树顶六角星几何体
function createSixPointStarGeo(outerR = 0.72, innerR = 0.28, depth = 0.14) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 12; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2
  });
  geo.center();
  return geo;
}

export function createTreeSystem(scene) {
  const root = new THREE.Group();
  scene.add(root);

  // 湖面倒影组（沿 y = 0 镜像翻转）
  const reflectionGroup = new THREE.Group();
  reflectionGroup.scale.set(1, -1, 1);
  reflectionGroup.position.y = -0.04;
  scene.add(reflectionGroup);

  const dotTex = createPolkaDotTexture();

  const treeHeight = 8.4;
  const treeBaseY = 0.25;
  const maxRadius = 3.25;

  // 1. 内外层波点粒子（共 2900 颗）
  const innerCount = 750;
  const outerCount = 2150;
  const totalCount = innerCount + outerCount;

  const homePositions = new Float32Array(totalCount * 3);
  const explodeDirs = new Float32Array(totalCount * 3);
  const currentPositions = new Float32Array(totalCount * 3);
  const colors = new Float32Array(totalCount * 3);
  const phases = new Float32Array(totalCount);
  const hRatios = new Float32Array(totalCount);

  const innerPalette = [0x9d174d, 0xbe185d, 0xdb2777, 0x831843];
  const outerPalette = [0xf472b6, 0xf9a8d4, 0xfbcfe8, 0xfef08a, 0xfff1f2];
  const tmpColor = new THREE.Color();

  for (let i = 0; i < totalCount; i++) {
    const isInner = i < innerCount;
    const hRatio = Math.pow(Math.random(), isInner ? 0.86 : 0.82);
    const tierCount = 8;
    const tierProgress = (hRatio * tierCount) % 1;
    const skirtFlare = isInner
      ? 1 + 0.14 * Math.sin(hRatio * Math.PI * 8)
      : 0.76 + 0.34 * (1 - tierProgress);

    const rScale = isInner ? 0.78 * (0.25 + 0.75 * Math.sqrt(Math.random())) : 0.68 + 0.36 * Math.random();
    const radius = maxRadius * (1 - hRatio) * skirtFlare * rScale;
    const angle = isInner
      ? Math.random() * Math.PI * 2
      : hRatio * Math.PI * 18 + (Math.random() - 0.5) * 1.4;

    const x = Math.cos(angle) * radius;
    const y = treeBaseY + hRatio * treeHeight;
    const z = Math.sin(angle) * radius;

    homePositions[i * 3] = x;
    homePositions[i * 3 + 1] = y;
    homePositions[i * 3 + 2] = z;

    currentPositions[i * 3] = x;
    currentPositions[i * 3 + 1] = y;
    currentPositions[i * 3 + 2] = z;

    const outDir = new THREE.Vector3(x, (hRatio - 0.35) * 4.2 + (Math.random() - 0.4) * 3.0, z);
    if (outDir.lengthSq() < 0.001) outDir.set(Math.random() - 0.5, 1, Math.random() - 0.5);
    outDir.normalize().multiplyScalar(3.5 + Math.random() * 6.5);

    explodeDirs[i * 3] = outDir.x;
    explodeDirs[i * 3 + 1] = outDir.y;
    explodeDirs[i * 3 + 2] = outDir.z;

    const hex = isInner
      ? innerPalette[i % innerPalette.length]
      : outerPalette[Math.floor(Math.random() * outerPalette.length)];
    tmpColor.setHex(hex);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;

    phases[i] = Math.random() * Math.PI * 2;
    hRatios[i] = hRatio;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(currentPositions, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const particleMat = new THREE.PointsMaterial({
    size: 0.24,
    map: dotTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
  });

  const treePoints = new THREE.Points(particleGeo, particleMat);
  root.add(treePoints);

  // 湖面半透明倒影点云
  const refPointsMat = new THREE.PointsMaterial({
    size: 0.26,
    map: dotTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
  });
  const refPoints = new THREE.Points(particleGeo, refPointsMat);
  reflectionGroup.add(refPoints);

  // 2. 枝头波点挂饰球（InstancedMesh）
  const ornamentCount = 56;
  const ornamentGeo = new THREE.SphereGeometry(0.14, 16, 16);
  const ornamentMat = new THREE.MeshStandardMaterial({
    map: dotTex,
    roughness: 0.25,
    metalness: 0.35
  });
  const ornaments = new THREE.InstancedMesh(ornamentGeo, ornamentMat, ornamentCount);
  const ornamentData = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < ornamentCount; i++) {
    const hRatio = 0.1 + (i / ornamentCount) * 0.82;
    const radius = maxRadius * (1 - hRatio) * 1.03;
    const angle = i * 2.39996;
    const pos = new THREE.Vector3(
      Math.cos(angle) * radius,
      treeBaseY + hRatio * treeHeight,
      Math.sin(angle) * radius
    );
    const expDir = pos.clone().normalize().multiplyScalar(4.0 + Math.random() * 4.0);
    ornamentData.push({ pos, expDir, scale: 0.75 + (1 - hRatio) * 0.65, phase: i * 0.7 });

    tmpColor.setHex(i % 3 === 0 ? 0xfef08a : i % 2 === 0 ? 0xf472b6 : 0xfbcfe8);
    ornaments.setColorAt(i, tmpColor);
  }
  if (ornaments.instanceColor) ornaments.instanceColor.needsUpdate = true;
  root.add(ornaments);

  // 3. 树底礼物盒（InstancedMesh）
  const giftSpecs = [
    { x: -1.65, z: 0.85, sx: 0.68, sy: 0.56, sz: 0.68, color: 0xbe185d },
    { x: -1.05, z: 1.25, sx: 0.52, sy: 0.44, sz: 0.52, color: 0xfbcfe8 },
    { x: 1.35, z: 0.95, sx: 0.72, sy: 0.52, sz: 0.64, color: 0x9d174d },
    { x: 1.85, z: 0.55, sx: 0.54, sy: 0.62, sz: 0.54, color: 0xf472b6 },
    { x: -0.25, z: 1.48, sx: 0.58, sy: 0.42, sz: 0.58, color: 0x831843 }
  ];
  const giftGeo = new THREE.BoxGeometry(1, 1, 1);
  const giftMat = new THREE.MeshStandardMaterial({
    map: dotTex,
    roughness: 0.35,
    metalness: 0.2
  });
  const gifts = new THREE.InstancedMesh(giftGeo, giftMat, giftSpecs.length);
  giftSpecs.forEach((g, idx) => {
    dummy.position.set(g.x, treeBaseY - 0.1 + g.sy * 0.5, g.z);
    dummy.rotation.set(0, idx * 0.4, 0);
    dummy.scale.set(g.sx, g.sy, g.sz);
    dummy.updateMatrix();
    gifts.setMatrixAt(idx, dummy.matrix);
    tmpColor.setHex(g.color);
    gifts.setColorAt(idx, tmpColor);
  });
  gifts.instanceMatrix.needsUpdate = true;
  if (gifts.instanceColor) gifts.instanceColor.needsUpdate = true;
  root.add(gifts);

  // 4. 树顶六角星（0~10.5s 螺旋飞升归位）
  const starGeo = createSixPointStarGeo(0.75, 0.28, 0.14);
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xf472b6,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.6
  });
  const topStar = new THREE.Mesh(starGeo, starMat);
  const starHome = new THREE.Vector3(0, treeBaseY + treeHeight + 0.55, 0);
  topStar.position.copy(starHome);
  root.add(topStar);

  let targetExplosion = 0;
  let currentExplosion = 0;

  function setExplosion(val) {
    targetExplosion = Math.max(0, Math.min(1, val));
  }

  function toggleExplosion() {
    targetExplosion = targetExplosion > 0.5 ? 0 : 1;
    return targetExplosion > 0.5;
  }

  function update(elapsed, dt) {
    currentExplosion += (targetExplosion - currentExplosion) * Math.min(1, dt * 4.5);

    const buildProgress = Math.min(1, elapsed / 8.8);
    const wavePhase = (elapsed * 0.45) % 1.2;

    root.rotation.y = elapsed * 0.28;
    reflectionGroup.rotation.y = root.rotation.y;

    const posArr = particleGeo.attributes.position.array;
    for (let i = 0; i < totalCount; i++) {
      const i3 = i * 3;
      const visible = hRatios[i] <= buildProgress * 1.12;
      const distWave = Math.abs(hRatios[i] - wavePhase);
      const waveLift = distWave < 0.12 ? (1 - distWave / 0.12) * 0.08 : 0;
      const jitter = Math.sin(elapsed * 2.2 + phases[i]) * 0.025;

      const targetX = homePositions[i3] + explodeDirs[i3] * currentExplosion + jitter;
      const targetY = visible
        ? homePositions[i3 + 1] + explodeDirs[i3 + 1] * currentExplosion + waveLift
        : treeBaseY - 1.5;
      const targetZ = homePositions[i3 + 2] + explodeDirs[i3 + 2] * currentExplosion - jitter;

      posArr[i3] += (targetX - posArr[i3]) * Math.min(1, dt * 7);
      posArr[i3 + 1] += (targetY - posArr[i3 + 1]) * Math.min(1, dt * 7);
      posArr[i3 + 2] += (targetZ - posArr[i3 + 2]) * Math.min(1, dt * 7);
    }
    particleGeo.attributes.position.needsUpdate = true;

    for (let i = 0; i < ornamentCount; i++) {
      const od = ornamentData[i];
      dummy.position.set(
        od.pos.x + od.expDir.x * currentExplosion,
        od.pos.y + od.expDir.y * currentExplosion + Math.sin(elapsed * 2.0 + od.phase) * 0.04,
        od.pos.z + od.expDir.z * currentExplosion
      );
      dummy.rotation.set(0, elapsed * 0.8 + od.phase, Math.sin(elapsed * 2.2 + od.phase) * 0.14);
      const s = od.scale * (1 + currentExplosion * 0.25);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      ornaments.setMatrixAt(i, dummy.matrix);
    }
    ornaments.instanceMatrix.needsUpdate = true;

    if (elapsed < 10.5) {
      const t = elapsed / 10.5;
      const ease = 1 - Math.pow(1 - t, 2.4);
      const spiralAngle = (1 - ease) * Math.PI * 5.0;
      const spiralR = (1 - ease) * 4.2;
      topStar.position.set(
        Math.cos(spiralAngle) * spiralR,
        0.5 + (starHome.y - 0.5) * ease + Math.sin(t * Math.PI) * 0.9,
        Math.sin(spiralAngle) * spiralR
      );
    } else {
      topStar.position.set(
        starHome.x,
        starHome.y + currentExplosion * 0.85 + Math.sin(elapsed * 3.0) * 0.06,
        starHome.z
      );
    }
    topStar.rotation.y = elapsed * 0.9;
    topStar.rotation.z = Math.sin(elapsed * 1.6) * 0.12;
  }

  function reset() {
    targetExplosion = 0;
    currentExplosion = 0;
    topStar.position.set(0, 0.5, 0);
  }

  return {
    root,
    setExplosion,
    toggleExplosion,
    update,
    reset,
    getExplosion: () => currentExplosion
  };
}
