import * as THREE from 'three';
import { createSceneRig } from './sceneRig.js';
import { createTreeSystem } from './treeSystem.js';
import { createParticleEffects } from './particles.js';
import { createMediaTools } from './mediaTools.js';

const host = document.getElementById('canvas-host');
const timelineBar = document.getElementById('timeline-bar');
const wishOverlay = document.getElementById('wish-overlay');
const toastBanner = document.getElementById('toast-banner');

const btnResetCam = document.getElementById('btn-reset-cam');
const btnBurst = document.getElementById('btn-burst');
const btnReplay = document.getElementById('btn-replay');
const btnFullscreen = document.getElementById('btn-fullscreen');
const fsLabel = document.getElementById('fs-label');

// 初始化开放视角场景、波点圣诞树与氛围粒子特效
const rig = createSceneRig(host);
const tree = createTreeSystem(rig.scene);
const fx = createParticleEffects(rig.scene);

let startTime = performance.now();
let lastTime = startTime;
let hiddenAt = 0;
let rafId = 0;
let toastTimer = null;
let wishTriggered = false;
let subWishTriggered = false;

function showToast(msg, ms = 2400) {
  toastBanner.textContent = msg;
  toastBanner.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastBanner.classList.remove('show');
  }, ms);
}

// 接入八音盒与魔法手势互动
const media = createMediaTools({
  btnAudio: document.getElementById('btn-audio'),
  audioIcon: document.getElementById('audio-icon'),
  audioLabel: document.getElementById('audio-label'),
  btnCv: document.getElementById('btn-cv'),
  cvIcon: document.getElementById('cv-icon'),
  cvLabel: document.getElementById('cv-label'),
  cvPreviewBox: document.getElementById('cv-preview-box'),
  cvVideo: document.getElementById('cv-video'),
  cvOverlayCanvas: document.getElementById('cv-overlay-canvas'),
  cvStatusBar: document.getElementById('cv-status-bar'),
  showToast,
  onWaveOrbit: (vel) => {
    rig.addOrbitVelocity(vel);
  },
  onOpenPalm: () => {
    tree.setExplosion(1);
    btnBurst.classList.add('active');
    fx.spawnRipple(0, 0, 3.8);
  },
  onClosedFist: () => {
    tree.setExplosion(0);
    btnBurst.classList.remove('active');
  }
});

// 湖面射线检测（区分轻点水面生成涟漪与拖拽旋转视角）
const lakePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const hitPoint = new THREE.Vector3();
let downPos = { x: 0, y: 0 };

rig.renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});

rig.renderer.domElement.addEventListener('pointerup', (e) => {
  const moveDist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  if (moveDist > 6) return;

  const rect = rig.renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointerNdc, rig.camera);
  if (raycaster.ray.intersectPlane(lakePlane, hitPoint)) {
    const distFromCenter = Math.hypot(hitPoint.x, hitPoint.z);
    if (distFromCenter < 85) {
      fx.spawnRipple(hitPoint.x, hitPoint.z, 2.8);
    }
  }
});

// HUD 按钮交互
btnResetCam.addEventListener('click', () => {
  rig.resetCamera();
  showToast('已平滑复位开放视角');
});

btnBurst.addEventListener('click', () => {
  const exploded = tree.toggleExplosion();
  btnBurst.classList.toggle('active', exploded);
  if (exploded) {
    fx.spawnRipple(0, 0, 3.8);
  }
  showToast(exploded ? '✦ 波点星爆散开' : '⚪ 波点引力聚拢');
});

btnReplay.addEventListener('click', () => {
  startTime = performance.now();
  lastTime = startTime;
  wishTriggered = false;
  subWishTriggered = false;
  wishOverlay.classList.remove('visible', 'writing', 'sub-visible');
  tree.reset();
  btnBurst.classList.remove('active');
  fx.spawnRipple(0, 0, 3.2);
  showToast('已重新播放波点聚拢与星升动画');
});

btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {
      showToast('当前环境已铺满视口');
    });
  } else {
    document.exitFullscreen().catch(() => {});
  }
});

document.addEventListener('fullscreenchange', () => {
  fsLabel.textContent = document.fullscreenElement ? '退出全屏' : '全屏';
});

// 后台切出标签页时间补偿
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = performance.now();
  } else if (hiddenAt > 0) {
    const delta = performance.now() - hiddenAt;
    startTime += delta;
    lastTime = performance.now();
    hiddenAt = 0;
  }
});

window.addEventListener('resize', () => rig.resize());

// 主渲染循环
function animate(now) {
  rafId = requestAnimationFrame(animate);

  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const elapsed = (now - startTime) / 1000;

  timelineBar.style.width = `${Math.min(100, (elapsed / 15) * 100)}%`;

  if (elapsed >= 11.8 && !wishTriggered) {
    wishTriggered = true;
    wishOverlay.classList.add('visible', 'writing');
  }
  if (elapsed >= 13.5 && !subWishTriggered) {
    subWishTriggered = true;
    wishOverlay.classList.add('sub-visible');
  }

  tree.update(elapsed, dt);
  fx.update(elapsed, dt);
  rig.update(elapsed, dt, tree.getExplosion());
}

window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(rafId);
  media.dispose();
  rig.renderer.dispose();
});

rig.resize();
rafId = requestAnimationFrame(animate);
