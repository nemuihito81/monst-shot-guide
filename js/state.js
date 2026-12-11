const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const placeholder = document.getElementById("placeholder");

const state = {
  img: null,
  origin: { x: 0, y: 0 },
  angleDeg: 45.0,
  isLocked: false,
  isReflect: true, // true: 貫通モード / false: 反射モード
  maxBounces: 5,

  // 反射モード用の敵当たり判定リスト [{ x, y, r }]
  enemyCircles: [],
  selectedEnemyIndex: -1,
  isEnemyEditMode: false,
  currentEnemyRadius: 42,

  // 壁バウンドキャノン設定
  isCannonEnabled: false,
  cannonViewMode: "both", // "both" | "reverse" | "base"

  // ビジョンベース設定
  maxVisionCircles: 6,
  initialVisionCount: 2,
  isVisionBaseEnabled: false,
  isVisionEditMode: false,
  visionViewMode: "both", // "both" | "projected" | "base"
  visionCircles: [],
  selectedVisionIndex: 0,

  // ステージ枠（%）
  wall: { top: 18.8, bottom: 67.4, side: 3.6 }
};

const dom = {
  angleSlider: document.getElementById("angleSlider"),
  angleVal: document.getElementById("angleVal"),
  xSlider: document.getElementById("xSlider"),
  ySlider: document.getElementById("ySlider"),
  lockBtn: document.getElementById("lockBtn"),
  enemyFeatureCard: document.getElementById("enemyFeatureCard"),
  toggleEnemyEditBtn: document.getElementById("toggleEnemyEditBtn"),
  enemyRadiusSlider: document.getElementById("enemyRadiusSlider"),
  enemyRadiusVal: document.getElementById("enemyRadiusVal"),
  cannonToggleBtn: document.getElementById("cannonToggleBtn"),
  cannonViewRow: document.getElementById("cannonViewRow"),
  visionToggleBtn: document.getElementById("visionToggleBtn"),
  visionEditBtn: document.getElementById("visionEditBtn"),
  visionSettings: document.getElementById("visionSettings"),
  vbCountVal: document.getElementById("vbCountVal"),
  vbSizeSlider: document.getElementById("vbSizeSlider")
};

function getStageBounds() {
  const w = canvas.width;
  const h = canvas.height;
  const leftX = (w * state.wall.side) / 100;
  const rightX = w - leftX;
  const topY = (h * state.wall.top) / 100;
  const bottomY = (h * state.wall.bottom) / 100;
  return { w, h, leftX, rightX, topY, bottomY };
}
