import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createSceneRig(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090310);
  // 指数雾让湖面远端与夜空自然衔接，消除方形边界穿帮
  scene.fog = new THREE.FogExp2(0x120522, 0.0085);

  const camera = new THREE.PerspectiveCamera(
    48,
    container.clientWidth / Math.max(1, container.clientHeight),
    0.1,
    260
  );
  const defaultCamPos = new THREE.Vector3(0, 6.2, 18.5);
  const defaultTarget = new THREE.Vector3(0, 4.2, 0);
  camera.position.copy(defaultCamPos);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(defaultTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 7;
  controls.maxDistance = 36;
  // 限制俯仰角略高于水面，防止视角钻入湖底
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minPolarAngle = 0.18;

  // 环境光 + 暖粉树心点光源
  scene.add(new THREE.HemisphereLight(0xf9a8d4, 0x1b082e, 0.9));
  const treeLight = new THREE.PointLight(0xffb6e6, 26, 28, 1.5);
  treeLight.position.set(0, 5.5, 2.5);
  scene.add(treeLight);

  // 1. 开放湖面（大尺度圆形平面 + 顶点轻微波纹）
  const lakeGeo = new THREE.CircleGeometry(95, 96);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeBasePos = new Float32Array(lakeGeo.attributes.position.array);
  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x160626,
    roughness: 0.22,
    metalness: 0.72
  });
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.position.y = 0;
  scene.add(lakeMesh);

  // 2. 360° 包围式极光穹顶（自定义 Shader，随相机环绕始终可见）
  const auroraUniforms = {
    uTime: { value: 0 },
    uEnergy: { value: 0 }
  };
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: auroraUniforms,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uEnergy;
      varying vec3 vWorldPos;

      void main() {
        vec3 dir = normalize(vWorldPos);
        if (dir.y < -0.05) discard;

        float angle = atan(dir.z, dir.x);
        float wave1 = sin(angle * 4.0 + uTime * 0.45) * 0.08;
        float wave2 = cos(angle * 7.0 - uTime * 0.32 + dir.y * 5.0) * 0.05;
        float band = smoothstep(0.12, 0.42, dir.y + wave1 + wave2) * (1.0 - smoothstep(0.45, 0.85, dir.y));

        vec3 pink = vec3(0.96, 0.45, 0.72);
        vec3 gold = vec3(1.0, 0.94, 0.55);
        vec3 violet = vec3(0.68, 0.42, 0.95);

        float mixFactor = 0.5 + 0.5 * sin(angle * 3.0 - uTime * 0.6);
        vec3 col = mix(pink, violet, mixFactor);
        col = mix(col, gold, smoothstep(0.65, 0.95, sin(angle * 5.0 + uTime * 0.8)) * 0.55);

        float alpha = band * (0.24 + uEnergy * 0.14);
        gl_FragColor = vec4(col * (1.0 + uEnergy * 0.35), alpha);
      }
    `
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(110, 48, 32), auroraMat);
  scene.add(skyDome);

  // 3. 夜空星辰点云（360° 环绕）
  const starCount = 600;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.46;
    const r = 82 + Math.random() * 18;
    starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r + 2;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xfbcfe8,
    size: 0.36,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  });
  scene.add(new THREE.Points(starGeo, starMat));

  // 4. 环形远山剪影（360 度环绕）
  const mountainGroup = new THREE.Group();
  const mountainCount = 24;
  const ringRadius = 46;
  for (let i = 0; i < mountainCount; i++) {
    const theta = (i / mountainCount) * Math.PI * 2;
    const h = 4.2 + (i % 4) * 1.4;
    const r = 6.5 + (i % 3) * 1.8;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 6),
      new THREE.MeshStandardMaterial({
        color: 0x180729,
        roughness: 0.95,
        metalness: 0.05
      })
    );
    cone.position.set(Math.cos(theta) * ringRadius, h * 0.45 - 0.2, Math.sin(theta) * ringRadius);
    cone.rotation.y = theta;
    mountainGroup.add(cone);
  }
  scene.add(mountainGroup);

  let resetLerp = false;
  let manualAzimuthVel = 0;

  function resetCamera() {
    resetLerp = true;
  }

  function addOrbitVelocity(vel) {
    manualAzimuthVel += vel;
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function update(elapsed, dt, energy = 0) {
    auroraUniforms.uTime.value = elapsed;
    auroraUniforms.uEnergy.value += (energy - auroraUniforms.uEnergy.value) * Math.min(1, dt * 4);

    // 湖面轻微波浪起伏
    const posAttr = lakeGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = lakeBasePos[i * 3];
      const bz = lakeBasePos[i * 3 + 2];
      const dist = Math.hypot(bx, bz);
      posAttr.array[i * 3 + 1] =
        Math.sin(bx * 0.35 + elapsed * 1.4) * 0.035 +
        Math.cos(bz * 0.35 + elapsed * 1.1) * 0.035 -
        dist * 0.0012;
    }
    posAttr.needsUpdate = true;

    // 手势挥动带来的水平环绕角速度
    if (Math.abs(manualAzimuthVel) > 0.0001) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), manualAzimuthVel * dt);
      camera.position.copy(controls.target).add(offset);
      manualAzimuthVel *= Math.pow(0.08, dt);
    }

    if (resetLerp) {
      camera.position.lerp(defaultCamPos, Math.min(1, dt * 5));
      controls.target.lerp(defaultTarget, Math.min(1, dt * 5));
      if (camera.position.distanceTo(defaultCamPos) < 0.05) {
        resetLerp = false;
      }
    }

    controls.update();
    renderer.render(scene, camera);
  }

  return {
    scene,
    camera,
    renderer,
    controls,
    update,
    resize,
    resetCamera,
    addOrbitVelocity
  };
}
