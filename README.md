# Merry Christmas — 3D 粉色波点极光圣诞树

基于原生 ES Module 与 Three.js 的 3D 开放视角互动圣诞树页面，支持 360° 自由环绕、湖面倒影与涟漪、极光穹顶、星爆聚拢、花体星光祝福语、Web Audio 八音盒以及摄像头魔法手势。

## 目录结构

```text
christmas-3d/
├── index.html          # 主页面与 Import Map 配置
├── style.css           # 波点边框、法式角花、HUD 样式与花体字动效
├── README.md           # 部署与使用说明
└── src/
    ├── main.js         # 入口与主循环、时间轴、事件管理
    ├── sceneRig.js     # 开放视角相机、OrbitControls、极光穹顶与湖面
    ├── treeSystem.js   # 3D 粉色波点圣诞树、挂饰、礼物盒与湖面倒影
    ├── particles.js    # 飘浮波点泡泡、夜空流星与湖面涟漪
    └── mediaTools.js   # Web Audio 八音盒与 MediaPipe/光流魔法手势
```

## 本地预览与 GitHub Pages 部署

1. **本地预览**：由于使用了原生 `<script type="module">`，请通过静态 HTTP 服务器打开（例如 `npx serve .` 或 VS Code Live Server），避免直接双击 `file://` 打开。
2. **GitHub Pages**：将本目录全部文件推送至仓库根目录（或 `docs/` 目录），在仓库 `Settings -> Pages` 中选择对应分支与目录即可直接上线。
