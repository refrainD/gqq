import * as THREE from 'three';

function createBubbleTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 56);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  grad.addColorStop(0.75, 'rgba(251, 207, 232, 0.36)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 245, 252, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(64, 64, 50, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(44, 44, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createParticleEffects(scene) {
  const bubbleTex = createBubbleTexture();

  // 1. 漫天飘浮波点泡泡（3D 空间循环下落）
  const bubbleCount = 240;
  const bubblePos = new Float32Array(bubbleCount * 3);
  const bubbleMeta = [];

  const boundsX = 28;
  const boundsZ = 28;
  const minY = 0.15;
  const maxY = 22;

  for (let i = 0; i < bubbleCount; i++) {
    const x = (Math.random() - 0.5) * boundsX * 2;
    const y = minY + Math.random() * (maxY - minY);
    const z = (Math.random() - 0.5) * boundsZ * 2;

    bubblePos[i * 3] = x;
    bubblePos[i * 3 + 1] = y;
    bubblePos[i * 3 + 2] = z;

    bubbleMeta.push({
      baseX: x,
      baseZ: z,
      speedY: 0.45 + Math.random() * 0.85,
      driftAmp: 0.25 + Math.random() * 0.55,
      driftFreq: 0.6 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2
    });
  }

  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3));

  const bubbleMat = new THREE.PointsMaterial({
    size: 0.34,
    map: bubbleTex,
    color: 0xfbcfe8,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
  });

  const bubbles = new THREE.Points(bubbleGeo, bubbleMat);
  scene.add(bubbles);

  // 2. 夜空波点流星
  const shootingStars = [];
  let meteorTimer = 1.6;

  function spawnShootingStar() {
    const start = new THREE.Vector3(
      (Math.random() - 0.5) * 44,
      14 + Math.random() * 12,
      -12 - Math.random() * 24
    );
    const vel = new THREE.Vector3(
      -9 - Math.random() * 6,
      -3.2 - Math.random() * 2.2,
      4 + Math.random() * 5
    );

    const pts = [start.clone(), start.clone().addScaledVector(vel, 0.22)];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: 0xffd6ec,
      transparent: true,
      opacity: 0.95
    });
    const line = new THREE.Line(geo, mat);
    scene.add(line);

    shootingStars.push({ line, geo, mat, pos: start, vel, life: 1 });
  }

  // 3. 湖面波点光纹涟漪环
  const ripples = [];

  function spawnRipple(x = 0, z = 0, speed = 3.2) {
    const ringGeo = new THREE.RingGeometry(0.32, 0.42, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf9a8d4,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.position.set(x, 0.02, z);
    scene.add(mesh);

    ripples.push({ mesh, ringGeo, ringMat, scale: 1, speed, life: 1 });
  }

  function update(elapsed, dt) {
    const pArr = bubbleGeo.attributes.position.array;
    for (let i = 0; i < bubbleCount; i++) {
      const m = bubbleMeta[i];
      let y = pArr[i * 3 + 1] - m.speedY * dt;
      if (y < minY) {
        y = maxY;
        m.baseX = (Math.random() - 0.5) * boundsX * 2;
        m.baseZ = (Math.random() - 0.5) * boundsZ * 2;
      }
      pArr[i * 3] = m.baseX + Math.sin(elapsed * m.driftFreq + m.phase) * m.driftAmp;
      pArr[i * 3 + 1] = y;
      pArr[i * 3 + 2] = m.baseZ + Math.cos(elapsed * m.driftFreq * 0.8 + m.phase) * m.driftAmp;
    }
    bubbleGeo.attributes.position.needsUpdate = true;

    meteorTimer -= dt;
    if (meteorTimer <= 0 && shootingStars.length < 2) {
      spawnShootingStar();
      meteorTimer = 3.2 + Math.random() * 3.8;
    }

    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const s = shootingStars[i];
      s.life -= dt * 0.95;
      if (s.life <= 0) {
        scene.remove(s.line);
        s.geo.dispose();
        s.mat.dispose();
        shootingStars.splice(i, 1);
        continue;
      }
      s.pos.addScaledVector(s.vel, dt);
      const tail = s.pos.clone().addScaledVector(s.vel, 0.22 * s.life);
      s.geo.setFromPoints([s.pos, tail]);
      s.mat.opacity = Math.max(0, s.life);
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.scale += r.speed * dt;
      r.life -= dt * 0.52;
      if (r.life <= 0) {
        scene.remove(r.mesh);
        r.ringGeo.dispose();
        r.ringMat.dispose();
        ripples.splice(i, 1);
        continue;
      }
      r.mesh.scale.set(r.scale, 1, r.scale);
      r.ringMat.opacity = Math.max(0, r.life * 0.72);
    }
  }

  return {
    update,
    spawnRipple
  };
}
