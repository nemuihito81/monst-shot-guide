function initVisionCircles(sourceImg) {
  const r = Math.max(20, Math.min(110, Math.round(sourceImg.width * 0.08)));
  const centerY = Math.round(sourceImg.height * 0.42);
  const leftX = Math.round(sourceImg.width * 0.35);
  const rightX = Math.round(sourceImg.width * 0.65);

  state.visionCircles = [
    { x: leftX, y: centerY, r },
    { x: rightX, y: centerY, r }
  ].slice(0, state.initialVisionCount);

  state.selectedVisionIndex = 0;
  updateVisionCountUI();
  syncVisionSizeSlider();
}

function updateVisionCountUI() {
  dom.vbCountVal.textContent = `${state.visionCircles.length}`;
}

function syncVisionSizeSlider() {
  if (state.visionCircles.length === 0) return;
  const idx = Math.max(0, Math.min(state.visionCircles.length - 1, state.selectedVisionIndex));
  dom.vbSizeSlider.value = state.visionCircles[idx].r;
}

function addVisionCircle() {
  if (!state.img || state.visionCircles.length >= state.maxVisionCircles) return;
  const base = state.visionCircles[state.visionCircles.length - 1] || {
    x: Math.round(state.img.width * 0.5),
    y: Math.round(state.img.height * 0.42),
    r: 48
  };
  const offset = Math.max(36, base.r * 1.4);
  const nextX = Math.min(state.img.width - base.r, Math.max(base.r, base.x + offset));
  const nextY = base.y;
  state.visionCircles.push({ x: nextX, y: nextY, r: base.r });
  state.selectedVisionIndex = state.visionCircles.length - 1;
  updateVisionCountUI();
  syncVisionSizeSlider();
  draw();
}

function removeVisionCircle() {
  if (!state.img || state.visionCircles.length <= 1) return;
  state.visionCircles.pop();
  state.selectedVisionIndex = Math.max(0, Math.min(state.selectedVisionIndex, state.visionCircles.length - 1));
  updateVisionCountUI();
  syncVisionSizeSlider();
  draw();
}

function findNearestVisionIndex(px, py) {
  let bestIdx = -1;
  let bestDist = Infinity;
  state.visionCircles.forEach((c, idx) => {
    const d = Math.hypot(c.x - px, c.y - py);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

/**
 * 弾道に沿って最初に接触・通過したビジョンベース円のインデックスと接触点を返す
 */
function findFirstVisionTrigger(points, circles) {
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const steps = 32;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = a.x + (b.x - a.x) * t;
      const py = a.y + (b.y - a.y) * t;
      for (let idx = 0; idx < circles.length; idx++) {
        const c = circles[idx];
        if (Math.hypot(px - c.x, py - c.y) <= c.r) {
          return { index: idx, point: { x: px, y: py } };
        }
      }
    }
  }
  return null;
}

/**
 * ビジョンベース描画：
 * - 最初に踏んだVB円（triggeredIndex）自身からは発射しない
 * - 他の全VB円（idx !== triggeredIndex）から基準と同じ反射数・同じ角度で壁反射する分身弾道を描画
 */
function drawVisionBaseOverlay(w, leftX, rightX, topY, bottomY, basePoints, drawCircles = true, drawProjected = true) {
  const firstHit = drawProjected ? findFirstVisionTrigger(basePoints, state.visionCircles) : null;
  const triggeredIndex = firstHit ? firstHit.index : -1;

  state.visionCircles.forEach((circle, idx) => {
    const isSelected = idx === state.selectedVisionIndex;
    const isTriggered = idx === triggeredIndex;

    if (drawCircles) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2);
      if (isTriggered) {
        ctx.strokeStyle = "#facc15";
        ctx.fillStyle = "rgba(250, 204, 21, 0.20)";
      } else if (state.isVisionEditMode && isSelected) {
        ctx.strokeStyle = "#38bdf8";
        ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
      } else {
        ctx.strokeStyle = "rgba(52, 211, 153, 0.85)";
        ctx.fillStyle = "rgba(52, 211, 153, 0.12)";
      }
      ctx.lineWidth = (isSelected || isTriggered) ? Math.max(3, w * 0.005) : Math.max(2, w * 0.0035);
      ctx.setLineDash([8, 6]);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (drawProjected && firstHit && idx !== triggeredIndex) {
      const startPos = { x: circle.x, y: circle.y };

      ctx.save();
      ctx.beginPath();
      ctx.arc(startPos.x, startPos.y, Math.max(6, w * 0.012), 0, Math.PI * 2);
      ctx.fillStyle = "#34d399";
      ctx.fill();
      ctx.restore();

      if (state.isReflect) {
        drawPierceMode(w, leftX, rightX, topY, bottomY, state.angleDeg, "#34d399", true, startPos);
      } else {
        drawReflectMode(w, leftX, rightX, topY, bottomY, state.angleDeg, "#34d399", true, startPos);
      }
    }
  });

  if (firstHit) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(firstHit.point.x, firstHit.point.y, Math.max(6, w * 0.012), 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.restore();
  }
}
