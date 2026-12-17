/**
 * 貫通側の弾道計算（開始地点 startPos を任意指定可能）
 */
function computePiercePoints(leftX, rightX, topY, bottomY, shotAngleDeg, startPos = state.origin) {
  const rad = (shotAngleDeg * Math.PI) / 180;
  let vx = Math.cos(rad);
  let vy = Math.sin(rad);
  let cx = startPos.x;
  let cy = startPos.y;

  const points = [{ x: cx, y: cy }];
  const bounces = state.maxBounces;

  for (let i = 0; i <= bounces; i++) {
    let tMin = Infinity;
    let hitAxis = null;

    if (vx > 0) {
      const t = (rightX - cx) / vx;
      if (t > 0.001 && t < tMin) { tMin = t; hitAxis = "x"; }
    } else if (vx < 0) {
      const t = (leftX - cx) / vx;
      if (t > 0.001 && t < tMin) { tMin = t; hitAxis = "x"; }
    }

    if (vy > 0) {
      const t = (bottomY - cy) / vy;
      if (t > 0.001 && t < tMin) { tMin = t; hitAxis = "y"; }
    } else if (vy < 0) {
      const t = (topY - cy) / vy;
      if (t > 0.001 && t < tMin) { tMin = t; hitAxis = "y"; }
    }

    if (!isFinite(tMin)) break;

    cx += vx * tMin;
    cy += vy * tMin;
    points.push({ x: cx, y: cy });

    if (hitAxis === "x") vx = -vx;
    if (hitAxis === "y") vy = -vy;
  }

  return points;
}

function drawPierceMode(w, leftX, rightX, topY, bottomY, shotAngleDeg = state.angleDeg, strokeColor = "#38bdf8", dashed = false, startPos = state.origin) {
  const points = computePiercePoints(leftX, rightX, topY, bottomY, shotAngleDeg, startPos);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(4, w * 0.008);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(0,0,0,0.8)";
  ctx.shadowBlur = 6;
  if (dashed) ctx.setLineDash([14, 10]);
  ctx.stroke();

  for (let i = 1; i < points.length - 1; i++) {
    ctx.beginPath();
    ctx.arc(points[i].x, points[i].y, Math.max(5, w * 0.01), 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
  }
  ctx.restore();
  return points;
}

/**
 * 反射側の弾道計算（開始地点 startPos を任意指定可能）
 */
function computeReflectPoints(leftX, rightX, topY, bottomY, shotAngleDeg, startPos = state.origin) {
  const rad = (shotAngleDeg * Math.PI) / 180;
  let vx = Math.cos(rad);
  let vy = Math.sin(rad);
  let cx = startPos.x;
  let cy = startPos.y;

  const points = [{ x: cx, y: cy }];
  const bounces = state.maxBounces;

  for (let i = 0; i <= bounces; i++) {
    let tMin = Infinity;
    let hitType = null;
    let hitNormal = null;

    if (vx > 0) {
      const t = (rightX - cx) / vx;
      if (t > 0.001 && t < tMin) { tMin = t; hitType = "x"; }
    } else if (vx < 0) {
      const t = (leftX - cx) / vx;
      if (t > 0.001 && t < tMin) { tMin = t; hitType = "x"; }
    }

    if (vy > 0) {
      const t = (bottomY - cy) / vy;
      if (t > 0.001 && t < tMin) { tMin = t; hitType = "y"; }
    } else if (vy < 0) {
      const t = (topY - cy) / vy;
      if (t > 0.001 && t < tMin) { tMin = t; hitType = "y"; }
    }

    for (const c of state.enemyCircles) {
      const ocx = cx - c.x;
      const ocy = cy - c.y;
      const b = ocx * vx + ocy * vy;
      const disc = b * b - (ocx * ocx + ocy * ocy - c.r * c.r);
      if (disc >= 0) {
        const sqrtD = Math.sqrt(disc);
        const tHit = -b - sqrtD;
        if (tHit > 0.5 && tHit < tMin) {
          tMin = tHit;
          hitType = "enemy";
          const hx = cx + vx * tHit;
          const hy = cy + vy * tHit;
          const nx = hx - c.x;
          const ny = hy - c.y;
          const len = Math.hypot(nx, ny) || 1;
          hitNormal = { x: nx / len, y: ny / len };
        }
      }
    }

    if (!isFinite(tMin)) break;

    cx += vx * tMin;
    cy += vy * tMin;
    points.push({ x: cx, y: cy });

    if (hitType === "x") {
      vx = -vx;
    } else if (hitType === "y") {
      vy = -vy;
    } else if (hitType === "enemy" && hitNormal) {
      const dot = vx * hitNormal.x + vy * hitNormal.y;
      vx = vx - 2 * dot * hitNormal.x;
      vy = vy - 2 * dot * hitNormal.y;
      cx += hitNormal.x * 0.5;
      cy += hitNormal.y * 0.5;
    }
  }

  return points;
}

function drawReflectMode(w, leftX, rightX, topY, bottomY, shotAngleDeg = state.angleDeg, strokeColor = "#f43f5e", dashed = false, startPos = state.origin) {
  const points = computeReflectPoints(leftX, rightX, topY, bottomY, shotAngleDeg, startPos);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(4, w * 0.008);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(0,0,0,0.8)";
  ctx.shadowBlur = 6;
  if (dashed) ctx.setLineDash([14, 10]);
  ctx.stroke();

  for (let i = 1; i < points.length - 1; i++) {
    ctx.beginPath();
    ctx.arc(points[i].x, points[i].y, Math.max(5, w * 0.01), 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
  }
  ctx.restore();
  return points;
}

function drawEnemyCirclesOverlay(w) {
  ctx.save();
  const fontSize = Math.max(12, Math.round(w * 0.02));
  ctx.font = `bold ${fontSize}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  state.enemyCircles.forEach((c, idx) => {
    const isSelected = idx === state.selectedEnemyIndex;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.strokeStyle = isSelected ? "rgba(250, 204, 21, 0.95)" : "rgba(244, 63, 94, 0.68)";
    ctx.fillStyle = isSelected ? "rgba(250, 204, 21, 0.18)" : "rgba(244, 63, 94, 0.12)";
    ctx.lineWidth = isSelected ? Math.max(3, w * 0.005) : Math.max(2, w * 0.003);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSelected ? "#facc15" : "#fda4af";
    ctx.fillText(`#${idx + 1}`, c.x, c.y);
  });
  ctx.restore();
}
