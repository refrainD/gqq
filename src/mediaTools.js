// Web Audio 梦幻八音盒与计算机视觉（MediaPipe Hands + 原生光流自动降级）模块
export function createMediaTools({
  btnAudio,
  audioIcon,
  audioLabel,
  btnCv,
  cvIcon,
  cvLabel,
  cvPreviewBox,
  cvVideo,
  cvOverlayCanvas,
  cvStatusBar,
  showToast,
  onWaveOrbit,
  onOpenPalm,
  onClosedFist
}) {
  // 1. Web Audio API 八音盒合成器
  let audioCtx = null;
  let isAudioPlaying = false;
  let melodyTimer = null;

  const JINGLE_NOTES = [
    [659.25, 0.28], [659.25, 0.28], [659.25, 0.56],
    [659.25, 0.28], [659.25, 0.28], [659.25, 0.56],
    [659.25, 0.28], [783.99, 0.28], [523.25, 0.42], [587.33, 0.16], [659.25, 0.85],
    [698.46, 0.28], [698.46, 0.28], [698.46, 0.42], [698.46, 0.16],
    [698.46, 0.28], [659.25, 0.28], [659.25, 0.28], [659.25, 0.28],
    [659.25, 0.28], [587.33, 0.28], [587.33, 0.28], [659.25, 0.28], [587.33, 0.56], [783.99, 0.65]
  ];

  function playBellTone(freq, duration) {
    if (!audioCtx || !isAudioPlaying) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const overtone = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = audioCtx.createGain();
    overGain.gain.setValueAtTime(0.035, now);
    overGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 1.4);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 1.8);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration * 1.9);
    overtone.stop(now + duration * 1.9);
  }

  function toggleMusicBox() {
    if (!isAudioPlaying) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      isAudioPlaying = true;
      btnAudio.classList.add('active');
      audioIcon.textContent = '🎵';
      audioLabel.textContent = '播放中';

      let noteIdx = 0;
      const stepNote = () => {
        if (!isAudioPlaying) return;
        const [freq, dur] = JINGLE_NOTES[noteIdx];
        playBellTone(freq, dur);
        noteIdx = (noteIdx + 1) % JINGLE_NOTES.length;
        melodyTimer = setTimeout(stepNote, dur * 1000 + 60);
      };
      stepNote();
    } else {
      isAudioPlaying = false;
      if (melodyTimer) clearTimeout(melodyTimer);
      btnAudio.classList.remove('active');
      audioIcon.textContent = '🔇';
      audioLabel.textContent = '八音盒';
    }
  }

  btnAudio.addEventListener('click', toggleMusicBox);

  // 2. 摄像头魔法手势追踪
  const cvOverlayCtx = cvOverlayCanvas.getContext('2d');
  const cvState = {
    enabled: false,
    stream: null,
    handsInstance: null,
    useOpticalFlow: false,
    isOpenPalm: false,
    prevHandX: null,
    burstCooldown: 0,
    prevFrameData: null
  };

  const flowCanvas = document.createElement('canvas');
  flowCanvas.width = 64;
  flowCanvas.height = 48;
  const flowCtx = flowCanvas.getContext('2d', { willReadFrequently: true });

  function onMediaPipeResults(results) {
    if (!cvState.enabled) return;
    cvOverlayCtx.clearRect(0, 0, cvOverlayCanvas.width, cvOverlayCanvas.height);

    const landmarksList = results.multiHandLandmarks;
    if (landmarksList && landmarksList.length > 0) {
      const lm = landmarksList[0];

      cvOverlayCtx.fillStyle = '#f9a8d4';
      lm.forEach((pt) => {
        cvOverlayCtx.beginPath();
        cvOverlayCtx.arc(pt.x * cvOverlayCanvas.width, pt.y * cvOverlayCanvas.height, 3, 0, Math.PI * 2);
        cvOverlayCtx.fill();
      });

      const indexTip = lm[8];
      const mirrorX = 1 - indexTip.x;

      if (cvState.prevHandX !== null) {
        const dx = mirrorX - cvState.prevHandX;
        onWaveOrbit(dx * 14);
      }
      cvState.prevHandX = mirrorX;

      const wrist = lm[0];
      const fingerTips = [8, 12, 16, 20];
      const fingerPips = [6, 10, 14, 18];
      let extendedCount = 0;
      for (let i = 0; i < 4; i++) {
        const tipDist = Math.hypot(lm[fingerTips[i]].x - wrist.x, lm[fingerTips[i]].y - wrist.y);
        const pipDist = Math.hypot(lm[fingerPips[i]].x - wrist.x, lm[fingerPips[i]].y - wrist.y);
        if (tipDist > pipDist * 1.15) extendedCount++;
      }

      if (extendedCount >= 4) {
        if (!cvState.isOpenPalm && performance.now() - cvState.burstCooldown > 750) {
          onOpenPalm();
          cvState.burstCooldown = performance.now();
        }
        cvState.isOpenPalm = true;
        cvStatusBar.textContent = '🖐 张手星爆：波点散开！';
      } else if (extendedCount <= 1) {
        if (cvState.isOpenPalm) onClosedFist();
        cvState.isOpenPalm = false;
        cvStatusBar.textContent = '✊ 握拳：波点引力聚拢';
      } else {
        cvState.isOpenPalm = false;
        cvStatusBar.textContent = '🪄 挥手环绕 3D 视角';
      }
    } else {
      cvState.isOpenPalm = false;
      cvState.prevHandX = null;
      cvStatusBar.textContent = '请将手掌放入镜头前...';
    }
  }

  function processOpticalFlowFallback() {
    if (cvVideo.readyState < 2) return;
    flowCtx.drawImage(cvVideo, 0, 0, 64, 48);
    const frame = flowCtx.getImageData(0, 0, 64, 48).data;
    if (cvState.prevFrameData) {
      let sumX = 0;
      let count = 0;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 64; x++) {
          const idx = (y * 64 + x) * 4;
          const diff =
            Math.abs(frame[idx] - cvState.prevFrameData[idx]) +
            Math.abs(frame[idx + 1] - cvState.prevFrameData[idx + 1]);
          if (diff > 55) {
            sumX += 63 - x;
            count++;
          }
        }
      }
      if (count > 35) {
        const nx = sumX / count / 64;
        if (cvState.prevHandX !== null) {
          onWaveOrbit((nx - cvState.prevHandX) * 14);
        }
        cvState.prevHandX = nx;

        if (count > 420 && performance.now() - cvState.burstCooldown > 1000) {
          onOpenPalm();
          cvState.burstCooldown = performance.now();
          cvStatusBar.textContent = '✨ 大幅挥手：波点星爆！';
        } else {
          cvStatusBar.textContent = '🪄 动作追踪中...';
        }
      } else {
        cvState.prevHandX = null;
      }
    }
    cvState.prevFrameData = new Uint8ClampedArray(frame);
  }

  async function runCvLoop() {
    if (!cvState.enabled) return;
    if (cvState.useOpticalFlow) {
      processOpticalFlowFallback();
    } else if (cvState.handsInstance && cvVideo.readyState >= 2) {
      try {
        await cvState.handsInstance.send({ image: cvVideo });
      } catch {
        cvState.useOpticalFlow = true;
      }
    }
    if (cvState.enabled) {
      requestAnimationFrame(runCvLoop);
    }
  }

  async function toggleMagicGesture() {
    if (cvState.enabled) {
      stopMagicGesture();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('当前浏览器不支持摄像头访问，请使用 HTTPS 或现代浏览器打开');
      return;
    }

    try {
      cvLabel.textContent = '启动中...';
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false
      });
      cvState.stream = stream;
      cvVideo.srcObject = stream;
      await cvVideo.play();

      cvOverlayCanvas.width = 320;
      cvOverlayCanvas.height = 240;

      cvState.enabled = true;
      btnCv.classList.add('active');
      cvIcon.textContent = '🪄';
      cvLabel.textContent = '手势已开启';
      cvPreviewBox.classList.add('active');

      if (typeof window.Hands === 'function') {
        cvState.useOpticalFlow = false;
        cvState.handsInstance = new window.Hands({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
        });
        cvState.handsInstance.setOptions({
          maxNumHands: 1,
          modelComplexity: 0,
          minDetectionConfidence: 0.6,
          minTrackingConfidence: 0.55
        });
        cvState.handsInstance.onResults(onMediaPipeResults);
        cvStatusBar.textContent = '🖐 张手星爆 / ✊ 握拳聚拢';
        showToast('🪄 魔法手势已开启：张手爆散波点圣诞树，握拳聚拢，挥手环绕视角！', 3600);
      } else {
        cvState.useOpticalFlow = true;
        cvStatusBar.textContent = '挥手环绕 & 爆散';
        showToast('🪄 魔法手势已开启（轻量光流模式）：挥手可环绕并爆散波点圣诞树！', 3400);
      }

      runCvLoop();
    } catch {
      cvLabel.textContent = '魔法手势';
      showToast('未能获取摄像头权限，您仍可使用鼠标或触屏环绕互动 ✨');
    }
  }

  function stopMagicGesture() {
    cvState.enabled = false;
    cvState.isOpenPalm = false;
    if (cvState.stream) {
      cvState.stream.getTracks().forEach((t) => t.stop());
      cvState.stream = null;
    }
    btnCv.classList.remove('active');
    cvIcon.textContent = '📷';
    cvLabel.textContent = '魔法手势';
    cvPreviewBox.classList.remove('active');
    showToast('已关闭摄像头魔法手势');
  }

  btnCv.addEventListener('click', toggleMagicGesture);

  function dispose() {
    if (melodyTimer) clearTimeout(melodyTimer);
    if (audioCtx) audioCtx.close().catch(() => {});
    if (cvState.stream) {
      cvState.stream.getTracks().forEach((t) => t.stop());
    }
  }

  return { dispose };
}
