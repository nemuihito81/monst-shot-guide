function getSelectedEnemy() {
  if (state.selectedEnemyIndex >= 0 && state.selectedEnemyIndex < state.enemyCircles.length) {
    return state.enemyCircles[state.selectedEnemyIndex];
  }
  return null;
}

function updateEnemyCountUI() {
  if (dom.enemyCountVal) {
    dom.enemyCountVal.textContent = `${state.enemyCircles.length}`;
  }
  const targetLabel = document.getElementById("enemyTargetLabel");
  const selected = getSelectedEnemy();
  if (targetLabel) {
    targetLabel.textContent = selected ? `敵 #${state.selectedEnemyIndex + 1} サイズ` : "新規敵サイズ";
  }
}

function syncEnemyRadiusSlider(r) {
  const clamped = Math.max(15, Math.min(140, Math.round(r)));
  dom.enemyRadiusSlider.value = clamped;
  dom.enemyRadiusVal.textContent = `${clamped}`;
  const selected = getSelectedEnemy();
  if (selected) {
    selected.r = clamped;
  } else {
    state.currentEnemyRadius = clamped;
  }
  updateEnemyCountUI();
}

function selectEnemyAt(idx) {
  if (idx >= 0 && idx < state.enemyCircles.length) {
    state.selectedEnemyIndex = idx;
    syncEnemyRadiusSlider(state.enemyCircles[idx].r);
  } else {
    state.selectedEnemyIndex = -1;
    syncEnemyRadiusSlider(state.currentEnemyRadius);
  }
  updateEnemyCountUI();
}

function addEnemyCircleAt(x, y, r = state.currentEnemyRadius) {
  if (!state.img || state.enemyCircles.length >= state.maxEnemyCircles) return;
  const clampedR = Math.max(15, Math.min(140, Math.round(r)));
  const clampedX = Math.max(0, Math.min(state.img.width, x));
  const clampedY = Math.max(0, Math.min(state.img.height, y));
  state.enemyCircles.push({ x: clampedX, y: clampedY, r: clampedR });
  state.currentEnemyRadius = clampedR;
  selectEnemyAt(state.enemyCircles.length - 1);
  draw();
}

function addDefaultEnemyCircle() {
  if (!state.img || state.enemyCircles.length >= state.maxEnemyCircles) return;
  const { leftX, rightX, topY, bottomY } = getStageBounds();
  const base = getSelectedEnemy() || state.enemyCircles[state.enemyCircles.length - 1];
  const r = base ? base.r : state.currentEnemyRadius;
  const step = Math.max(36, r * 1.4);

  let cx = base ? base.x + step : (leftX + rightX) * 0.5;
  let cy = base ? base.y : (topY + bottomY) * 0.5;

  if (cx > rightX - r) {
    cx = leftX + r + ((state.enemyCircles.length % 4) * step);
    cy = Math.min(bottomY - r, cy + step * 0.8);
  }
  addEnemyCircleAt(cx, cy, r);
}

function detectEnemyCirclesFromImage(sourceImg) {
  const sampleW = 240;
  const scale = sampleW / sourceImg.width;
  const w = sampleW;
  const h = Math.max(1, Math.round(sourceImg.height * scale));

  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d", { willReadFrequently: true });
  octx.drawImage(sourceImg, 0, 0, w, h);
  const data = octx.getImageData(0, 0, w, h).data;

  const minY = Math.round(h * ((state.wall.top + 2) / 100));
  const maxY = Math.round(h * ((state.wall.bottom - 6) / 100));
  const minX = Math.round(w * (state.wall.side / 100));
  const maxX = Math.round(w * (1 - state.wall.side / 100));

  const hits = [];
  for (let y = minY; y < maxY; y += 2) {
    let runStart = -1;
    for (let x = minX; x <= maxX; x += 2) {
      const p = (y * w + x) * 4;
      const r = data[p], g = data[p + 1], b = data[p + 2];
      const isEnemyHpGreen = g > 175 && r < 145 && b < 110 && (g - r) > 55;
      if (isEnemyHpGreen) {
        if (runStart === -1) runStart = x;
      } else if (runStart !== -1) {
        const runLen = x - runStart;
        if (runLen >= 8 && runLen <= 46) {
          const cx = ((runStart + x) * 0.5) / scale;
          const cy = (y - 12) / scale;
          const rad = Math.max(24, Math.min(120, Math.round(Math.max(sourceImg.width * 0.045, (runLen / scale) * 0.65))));
          hits.push({ x: cx, y: cy, r: rad });
        }
        runStart = -1;
      }
    }
  }

  const merged = [];
  const minDist = sourceImg.width * 0.06;
  for (const c of hits) {
    const near = merged.find((m) => Math.hypot(m.x - c.x, m.y - c.y) < minDist);
    if (!near) merged.push(c);
  }
  return merged.slice(0, state.maxEnemyCircles);
}

function loadImageFromSrc(src) {
  const newImg = new Image();
  newImg.onload = () => {
    state.img = newImg;
    canvas.width = state.img.width;
    canvas.height = state.img.height;
    placeholder.style.display = "none";
    canvas.style.display = "block";

    state.origin.x = Math.round(state.img.width * 0.5);
    state.origin.y = Math.round(state.img.height * 0.5);
    dom.xSlider.max = state.img.width;
    dom.ySlider.max = state.img.height;
    dom.xSlider.value = state.origin.x;
    dom.ySlider.value = state.origin.y;

    initVisionCircles(state.img);

    const defaultR = Math.max(24, Math.min(120, Math.round(state.img.width * 0.055)));
    state.currentEnemyRadius = defaultR;
    state.enemyCircles = detectEnemyCirclesFromImage(state.img);
    selectEnemyAt(state.enemyCircles.length > 0 ? 0 : -1);

    state.isLocked = false;
    updateLockUI();
    draw();
  };
  newImg.src = src;
}

function updateLockUI() {
  if (state.isLocked) {
    dom.lockBtn.textContent = "始点ロック中（解除）";
    dom.lockBtn.classList.add("lock-active");
  } else {
    dom.lockBtn.textContent = "始点を固定する";
    dom.lockBtn.classList.remove("lock-active");
  }
}

function updateModeControls() {
  dom.enemyFeatureCard.style.display = state.isReflect ? "none" : "block";
  if (state.isReflect) {
    state.isEnemyEditMode = false;
    dom.toggleEnemyEditBtn.textContent = "敵円 編集: OFF";
    dom.toggleEnemyEditBtn.classList.remove("primary");
  }
}

function updateCannonUI() {
  dom.cannonToggleBtn.textContent = state.isCannonEnabled ? "壁バウンドキャノン: ON" : "壁バウンドキャノン: OFF";
  dom.cannonToggleBtn.classList.toggle("primary", state.isCannonEnabled);
  dom.cannonViewRow.style.display = state.isCannonEnabled ? "flex" : "none";
}

function setCannonViewMode(mode, activeBtnId) {
  state.cannonViewMode = mode;
  ["viewBoth", "viewReverse", "viewBase"].forEach((id) => {
    document.getElementById(id).classList.toggle("active", id === activeBtnId);
  });
  draw();
}

function updateVisionEditBtnUI() {
  dom.visionEditBtn.textContent = state.isVisionEditMode ? "円配置: ON" : "円配置: OFF";
  dom.visionEditBtn.classList.toggle("primary", state.isVisionEditMode);
}

function updateVisionUI() {
  dom.visionToggleBtn.textContent = state.isVisionBaseEnabled ? "ビジョンベース: ON" : "ビジョンベース: OFF";
  dom.visionToggleBtn.classList.toggle("primary", state.isVisionBaseEnabled);
  dom.visionEditBtn.style.display = state.isVisionBaseEnabled ? "inline-flex" : "none";
  dom.visionSettings.style.display = state.isVisionBaseEnabled ? "block" : "none";
  if (!state.isVisionBaseEnabled) {
    state.isVisionEditMode = false;
    updateVisionEditBtnUI();
  }
}

function setVisionViewMode(mode, activeBtnId) {
  state.visionViewMode = mode;
  ["vbShowBoth", "vbShowProjected", "vbShowBase"].forEach((id) => {
    document.getElementById(id).classList.toggle("active", id === activeBtnId);
  });
  draw();
}

function setAngle(val) {
  state.angleDeg = ((val % 360) + 360) % 360;
  dom.angleSlider.value = state.angleDeg.toFixed(1);
  dom.angleVal.textContent = `${state.angleDeg.toFixed(1)}°`;
  draw();
}

function getCanvasPos(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY
  };
}

function findHitEnemyIndex(px, py) {
  for (let i = state.enemyCircles.length - 1; i >= 0; i--) {
    const c = state.enemyCircles[i];
    if (Math.hypot(c.x - px, c.y - py) <= c.r * 1.15) {
      return i;
    }
  }
  return -1;
}

let activeEnemyDragIndex = -1;
let enemyDragMoved = false;
let enemyPointerStart = { x: 0, y: 0 };
let enemyDragOffset = { x: 0, y: 0 };

function handlePointerDown(clientX, clientY) {
  if (!state.img) return;
  const pos = getCanvasPos(clientX, clientY);

  if (state.isVisionBaseEnabled && state.isVisionEditMode) {
    const nearest = findNearestVisionIndex(pos.x, pos.y);
    if (nearest >= 0) {
      state.selectedVisionIndex = nearest;
      state.visionCircles[nearest].x = Math.max(0, Math.min(state.img.width, Math.round(pos.x)));
      state.visionCircles[nearest].y = Math.max(0, Math.min(state.img.height, Math.round(pos.y)));
    }
    draw();
    return;
  }

  if (!state.isReflect) {
    const hitIdx = findHitEnemyIndex(pos.x, pos.y);
    if (hitIdx >= 0) {
      const target = state.enemyCircles[hitIdx];
      selectEnemyAt(hitIdx);
      activeEnemyDragIndex = hitIdx;
      enemyDragMoved = false;
      enemyPointerStart = { x: pos.x, y: pos.y };
      enemyDragOffset = { x: target.x - pos.x, y: target.y - pos.y };
      draw();
      return;
    }

    activeEnemyDragIndex = -1;
    enemyDragMoved = false;

    if (state.isEnemyEditMode) {
      addEnemyCircleAt(pos.x, pos.y, state.currentEnemyRadius);
      return;
    }
  }

  if (!state.isLocked) {
    state.origin.x = Math.max(0, Math.min(state.img.width, Math.round(pos.x)));
    state.origin.y = Math.max(0, Math.min(state.img.height, Math.round(pos.y)));
    dom.xSlider.value = state.origin.x;
    dom.ySlider.value = state.origin.y;
    draw();
  } else {
    const rad = Math.atan2(pos.y - state.origin.y, pos.x - state.origin.x);
    setAngle((rad * 180) / Math.PI);
  }
}

function handlePointerMove(clientX, clientY) {
  if (!state.img) return;
  const pos = getCanvasPos(clientX, clientY);

  if (!state.isReflect && activeEnemyDragIndex >= 0 && state.enemyCircles[activeEnemyDragIndex]) {
    if (Math.hypot(pos.x - enemyPointerStart.x, pos.y - enemyPointerStart.y) > 5) {
      enemyDragMoved = true;
    }
    const nextX = Math.max(0, Math.min(state.img.width, pos.x + enemyDragOffset.x));
    const nextY = Math.max(0, Math.min(state.img.height, pos.y + enemyDragOffset.y));
    state.enemyCircles[activeEnemyDragIndex].x = nextX;
    state.enemyCircles[activeEnemyDragIndex].y = nextY;
    draw();
    return;
  }

  if (state.isVisionBaseEnabled && state.isVisionEditMode) {
    const idx = Math.max(0, Math.min(state.visionCircles.length - 1, state.selectedVisionIndex));
    if (state.visionCircles[idx]) {
      state.visionCircles[idx].x = Math.max(0, Math.min(state.img.width, Math.round(pos.x)));
      state.visionCircles[idx].y = Math.max(0, Math.min(state.img.height, Math.round(pos.y)));
    }
    draw();
    return;
  }

  if (!state.isLocked) {
    state.origin.x = Math.max(0, Math.min(state.img.width, Math.round(pos.x)));
    state.origin.y = Math.max(0, Math.min(state.img.height, Math.round(pos.y)));
    dom.xSlider.value = state.origin.x;
    dom.ySlider.value = state.origin.y;
    draw();
  } else {
    const rad = Math.atan2(pos.y - state.origin.y, pos.x - state.origin.x);
    setAngle((rad * 180) / Math.PI);
  }
}

function handlePointerUp() {
  if (!state.isReflect && state.isEnemyEditMode && activeEnemyDragIndex >= 0 && !enemyDragMoved) {
    state.enemyCircles.splice(activeEnemyDragIndex, 1);
    const nextIdx = state.enemyCircles.length > 0 ? Math.min(activeEnemyDragIndex, state.enemyCircles.length - 1) : -1;
    selectEnemyAt(nextIdx);
    draw();
  }
  activeEnemyDragIndex = -1;
  enemyDragMoved = false;
}

function draw() {
  if (!state.img) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(state.img, 0, 0);

  const { w, leftX, rightX, topY, bottomY } = getStageBounds();

  ctx.save();
  ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
  ctx.lineWidth = Math.max(2, w * 0.004);
  ctx.setLineDash([12, 8]);
  ctx.strokeRect(leftX, topY, rightX - leftX, bottomY - topY);
  ctx.restore();

  if (!state.isReflect) {
    drawEnemyCirclesOverlay(w);
  }

  const showBaseByVision = !state.isVisionBaseEnabled || state.visionViewMode === "both" || state.visionViewMode === "base";
  const showProjByVision = state.isVisionBaseEnabled && (state.visionViewMode === "both" || state.visionViewMode === "projected");

  const reverseAngle = (state.angleDeg + 180) % 360;
  let primaryPoints = [];

  const drawShot = (ang, isCannonSub, shouldDrawLine) => {
    const color = isCannonSub ? "#c084fc" : (state.isReflect ? "#38bdf8" : "#f43f5e");
    if (!shouldDrawLine) {
      return state.isReflect
        ? computePiercePoints(leftX, rightX, topY, bottomY, ang)
        : computeReflectPoints(leftX, rightX, topY, bottomY, ang);
    }
    if (state.isReflect) {
      return drawPierceMode(w, leftX, rightX, topY, bottomY, ang, color, isCannonSub);
    } else {
      return drawReflectMode(w, leftX, rightX, topY, bottomY, ang, color, isCannonSub);
    }
  };

  if (!state.isCannonEnabled) {
    primaryPoints = drawShot(state.angleDeg, false, showBaseByVision);
  } else {
    if (state.cannonViewMode === "both") {
      drawShot(reverseAngle, true, showBaseByVision);
      primaryPoints = drawShot(state.angleDeg, false, showBaseByVision);
    } else if (state.cannonViewMode === "reverse") {
      primaryPoints = drawShot(reverseAngle, true, showBaseByVision);
    } else if (state.cannonViewMode === "base") {
      primaryPoints = drawShot(state.angleDeg, false, showBaseByVision);
    }
  }

  if (state.isVisionBaseEnabled) {
    drawVisionBaseOverlay(w, leftX, rightX, topY, bottomY, primaryPoints, true, showProjByVision);
  }

  // 始点マーカー（レティクル）描画（1.5倍サイズ）
  const r = Math.max(27, w * 0.0525);
  ctx.save();
  ctx.beginPath();
  ctx.arc(state.origin.x, state.origin.y, r, 0, Math.PI * 2);
  ctx.strokeStyle = state.isLocked ? "#ef4444" : "#22c55e";
  ctx.lineWidth = Math.max(4, w * 0.007);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(state.origin.x - r * 1.4, state.origin.y);
  ctx.lineTo(state.origin.x + r * 1.4, state.origin.y);
  ctx.moveTo(state.origin.x, state.origin.y - r * 1.4);
  ctx.lineTo(state.origin.x, state.origin.y + r * 1.4);
  ctx.stroke();
  ctx.restore();
}

function bindEvents() {
  document.getElementById("fileInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => loadImageFromSrc(ev.target.result);
    reader.readAsDataURL(file);
  });

  document.getElementById("pasteBtn").addEventListener("click", async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((t) => t.startsWith("image/"));
        if (imageType) {
          const blob = await item.getType(imageType);
          loadImageFromSrc(URL.createObjectURL(blob));
          return;
        }
      }
      alert("クリップボードに画像が見つかりませんでした。");
    } catch (err) {
      alert("貼り付けが許可されていません。「画像読込」から選択してください。");
    }
  });

  dom.lockBtn.addEventListener("click", () => {
    state.isLocked = !state.isLocked;
    updateLockUI();
    draw();
  });

  document.getElementById("typeReflect").addEventListener("click", (e) => {
    state.isReflect = true;
    e.target.classList.add("active");
    document.getElementById("typePierce").classList.remove("active");
    updateModeControls();
    draw();
  });

  document.getElementById("typePierce").addEventListener("click", (e) => {
    state.isReflect = false;
    e.target.classList.add("active");
    document.getElementById("typeReflect").classList.remove("active");
    updateModeControls();
    draw();
  });

  dom.toggleEnemyEditBtn.addEventListener("click", () => {
    state.isEnemyEditMode = !state.isEnemyEditMode;
    if (state.isEnemyEditMode) state.isVisionEditMode = false;
    updateVisionEditBtnUI();
    dom.toggleEnemyEditBtn.textContent = state.isEnemyEditMode ? "敵円 編集: ON（タップ追加/削除・ドラッグ移動）" : "敵円 編集: OFF";
    dom.toggleEnemyEditBtn.classList.toggle("primary", state.isEnemyEditMode);
    draw();
  });

  dom.addEnemyBtn.addEventListener("click", addDefaultEnemyCircle);

  document.getElementById("clearEnemiesBtn").addEventListener("click", () => {
    state.enemyCircles = [];
    selectEnemyAt(-1);
    draw();
  });

  dom.enemyRadiusSlider.addEventListener("input", (e) => {
    const v = parseInt(e.target.value, 10);
    syncEnemyRadiusSlider(v);
    draw();
  });

  dom.cannonToggleBtn.addEventListener("click", () => {
    state.isCannonEnabled = !state.isCannonEnabled;
    updateCannonUI();
    draw();
  });

  document.getElementById("viewBoth").addEventListener("click", () => setCannonViewMode("both", "viewBoth"));
  document.getElementById("viewReverse").addEventListener("click", () => setCannonViewMode("reverse", "viewReverse"));
  document.getElementById("viewBase").addEventListener("click", () => setCannonViewMode("base", "viewBase"));

  dom.visionToggleBtn.addEventListener("click", () => {
    state.isVisionBaseEnabled = !state.isVisionBaseEnabled;
    updateVisionUI();
    draw();
  });

  dom.visionEditBtn.addEventListener("click", () => {
    state.isVisionEditMode = !state.isVisionEditMode;
    if (state.isVisionEditMode) {
      state.isEnemyEditMode = false;
      dom.toggleEnemyEditBtn.textContent = "敵円 編集: OFF";
      dom.toggleEnemyEditBtn.classList.remove("primary");
    }
    updateVisionEditBtnUI();
    draw();
  });

  document.getElementById("vbPlusBtn").addEventListener("click", addVisionCircle);
  document.getElementById("vbMinusBtn").addEventListener("click", removeVisionCircle);

  document.getElementById("vbShowBoth").addEventListener("click", () => setVisionViewMode("both", "vbShowBoth"));
  document.getElementById("vbShowProjected").addEventListener("click", () => setVisionViewMode("projected", "vbShowProjected"));
  document.getElementById("vbShowBase").addEventListener("click", () => setVisionViewMode("base", "vbShowBase"));

  document.getElementById("bounceSelect").addEventListener("change", (e) => {
    state.maxBounces = parseInt(e.target.value, 10);
    draw();
  });

  dom.angleSlider.addEventListener("input", (e) => setAngle(parseFloat(e.target.value)));

  document.querySelectorAll("[data-angle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setAngle(state.angleDeg + parseFloat(btn.dataset.angle));
    });
  });

  dom.xSlider.addEventListener("input", (e) => {
    if (state.isLocked) return;
    state.origin.x = parseInt(e.target.value, 10);
    draw();
  });

  dom.ySlider.addEventListener("input", (e) => {
    if (state.isLocked) return;
    state.origin.y = parseInt(e.target.value, 10);
    draw();
  });

  document.querySelectorAll("[data-dx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.isLocked || !state.img) return;
      state.origin.x = Math.max(0, Math.min(state.img.width, state.origin.x + parseInt(btn.dataset.dx, 10)));
      dom.xSlider.value = state.origin.x;
      draw();
    });
  });

  document.querySelectorAll("[data-dy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.isLocked || !state.img) return;
      state.origin.y = Math.max(0, Math.min(state.img.height, state.origin.y + parseInt(btn.dataset.dy, 10)));
      dom.ySlider.value = state.origin.y;
      draw();
    });
  });

  ["wallTop", "wallBottom", "wallSide"].forEach((id) => {
    document.getElementById(id).addEventListener("input", (e) => {
      const v = parseFloat(e.target.value);
      if (id === "wallTop") state.wall.top = v;
      if (id === "wallBottom") state.wall.bottom = v;
      if (id === "wallSide") state.wall.side = v;
      document.getElementById(id + "Val").textContent = `${v.toFixed(1)}%`;
      draw();
    });
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    if (!state.img) return;
    state.isLocked = false;
    updateLockUI();
    state.origin.x = Math.round(state.img.width * 0.5);
    state.origin.y = Math.round(state.img.height * 0.5);
    dom.xSlider.value = state.origin.x;
    dom.ySlider.value = state.origin.y;
    initVisionCircles(state.img);
    state.enemyCircles = detectEnemyCirclesFromImage(state.img);
    selectEnemyAt(state.enemyCircles.length > 0 ? 0 : -1);
    setAngle(270);
  });

  document.getElementById("shareBtn").addEventListener("click", async () => {
    if (!state.img) return;
    canvas.toBlob(async (blob) => {
      const file = new File([blob], "monst_guide.png", { type: "image/png" });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "弾道予測" });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "monst_guide.png";
        a.click();
      }
    });
  });

  let dragging = false;
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    handlePointerDown(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    handlePointerMove(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointerup", () => {
    handlePointerUp();
    dragging = false;
  });
  canvas.addEventListener("pointercancel", () => {
    handlePointerUp();
    dragging = false;
  });
}

bindEvents();
