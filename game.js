(() => {
  "use strict";

  // --- Cài đặt ---
  const SCREEN_W = 1280;
  const SCREEN_H = 720;
  const RENDER_W = 384;
  const RENDER_H = 216;
  const NUM_RAYS = 192;
  const STRIP_W = RENDER_W / NUM_RAYS;
  const TEX_SIZE = 64;

  const FOV = (66 * Math.PI) / 180;
  const HALF_FOV = FOV / 2;
  const MAX_DEPTH = 14.0;
  const DIST_PROJ_PLANE = RENDER_W / 2 / Math.tan(HALF_FOV);

  const PLAYER_RADIUS = 0.22;
  const WALK_SPEED = 2.45;
  const SPRINT_SPEED = 4.25;
  const CROUCH_SPEED = 1.35;
  const ROT_SPEED = 2.25;
  const MOUSE_SENS = 0.0024;

  const STAMINA_MAX = 100;
  const STAMINA_DRAIN = 28;
  const STAMINA_REGEN = 18;
  const STAMINA_REGEN_DELAY = 0.8;

  const BATTERY_MAX = 100;
  const BATTERY_DRAIN = 2.2;
  const BATTERY_PICKUP = 48;

  const TOTAL_FUSES = 5;

  const ENTITY_PATROL_SPEED = 1.55;
  const ENTITY_INVESTIGATE_SPEED = 2.15;
  const ENTITY_CHASE_SPEED = 3.05;
  const ENTITY_SEARCH_TIME = 4.5;
  const ENTITY_CATCH_DIST = 0.58;
  const ENTITY_BASE_VISION = 7.5;
  const ENTITY_FLASHLIGHT_VISION = 10.5;
  const ENTITY_HEAR_WALK_DIST = 4.2;
  const ENTITY_HEAR_SPRINT_DIST = 9.5;

  // --- Bản đồ 18x18 ---
  const RAW_MAP = [
    [2,2,1,1,1,1,1,2,4,2,1,1,1,1,1,2,2,2],
    [2,0,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0,2],
    [1,0,1,3,1,0,0,0,0,0,0,0,1,3,1,0,0,1],
    [1,0,1,0,0,0,2,0,0,0,2,0,0,0,1,0,0,1],
    [1,0,5,0,1,0,1,0,0,0,1,0,1,0,5,0,0,1],
    [1,0,0,0,1,0,0,0,2,0,0,0,1,0,0,0,0,1],
    [1,1,3,0,1,1,1,0,0,0,1,1,1,0,3,1,1,1],
    [2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2],
    [1,0,2,1,0,1,1,0,0,0,1,1,0,1,2,0,0,1],
    [1,0,0,0,0,3,0,0,0,0,0,3,0,0,0,0,0,1],
    [1,0,1,1,0,0,0,2,0,2,0,0,0,1,1,0,5,1],
    [1,0,0,0,0,5,0,1,0,1,0,1,0,0,0,0,0,1],
    [1,1,2,0,1,1,0,0,0,0,0,1,1,0,2,1,1,1],
    [2,0,0,0,0,0,0,3,0,3,0,0,0,0,0,0,0,2],
    [1,0,1,1,1,0,0,1,0,1,0,0,1,1,1,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  ];
  const MAP_H = RAW_MAP.length;
  const MAP_W = RAW_MAP[0].length;
  const SOLID = new Set([1, 2, 3, 4, 5]);
  const EXIT_TILE = 4;
  const LOCKER_TILE = 5;
  const EXIT_CELL = [8, 0];

  const PLAYER_SPAWN = [8.5, 15.5];
  const ENTITY_SPAWN = [1.5, 1.5];

  const FUSE_SPAWNS = [
    [1.5, 1.5],
    [16.5, 1.5],
    [8.5, 9.5],
    [1.5, 13.5],
    [16.5, 13.5],
  ];

  const BATTERY_SPAWNS = [
    [4.5, 7.5],
    [13.5, 7.5],
    [8.5, 3.5],
    [1.5, 7.5],
    [16.5, 7.5],
  ];

  const PATROL_WAYPOINTS = [
    [1.5, 1.5], [8.5, 1.5], [16.5, 1.5], [16.5, 7.5],
    [8.5, 7.5], [1.5, 7.5], [1.5, 9.5], [8.5, 9.5],
    [16.5, 9.5], [16.5, 13.5], [1.5, 13.5], [5.5, 15.5], [12.5, 15.5],
  ];

  const ZONE_NAMES = [
    [0, 0, 7, 6, "Phòng Bệnh Bắc"],
    [7, 0, 11, 6, "Sảnh Cửa Thoát Hiểm"],
    [11, 0, 18, 6, "Phòng Xét Nghiệm"],
    [0, 6, 18, 8, "Hành Lang Số 4"],
    [0, 8, 6, 12, "Kho Hồ Sơ Cũ"],
    [6, 8, 12, 12, "Giếng Trời Bỏ Hoang"],
    [12, 8, 18, 12, "Phòng Vật Tư"],
    [0, 12, 18, 18, "Khu Tiếp Nhận"],
  ];

  // --- DOM ---
  const screenCanvas = document.getElementById("screen");
  const ctx = screenCanvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const bufCanvas = document.createElement("canvas");
  bufCanvas.width = RENDER_W;
  bufCanvas.height = RENDER_H;
  const bctx = bufCanvas.getContext("2d");
  bctx.imageSmoothingEnabled = false;

  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const endOverlay = document.getElementById("end-overlay");
  const boardOverlay = document.getElementById("board-overlay");
  const endTitleEl = document.getElementById("end-title");
  const endStatsEl = document.getElementById("end-stats");
  const dangerOverlay = document.getElementById("danger-overlay");
  const playerNameInput = document.getElementById("player-name");
  const apiBadgeEl = document.getElementById("api-badge");
  const lbListEl = document.getElementById("lb-list");
  const qListEl = document.getElementById("q-list");

  // --- Kết nối Backend FastAPI Python (Queue FIFO & Bảng xếp hạng) ---
  // Tự động chạy khi mở qua server Python (localhost:8000 / *.onrender.com).
  // Khi mở trên GitHub Pages tĩnh không có backend thì tự bỏ qua êm ái, không lỗi game.
  let apiAvailable = false;
  function getPlayerName() {
    const raw = (playerNameInput?.value || "").trim();
    return raw ? raw.slice(0, 24) : "Ẩn danh";
  }
  async function apiFetch(path, options = {}) {
    try {
      const res = await fetch(path, {
        headers: { "Content-Type": "application/json" },
        ...options,
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }
  function pushServerEvent(eventType, message) {
    if (!apiAvailable) return;
    apiFetch("/api/events", {
      method: "POST",
      body: JSON.stringify({ player: getPlayerName(), event_type: eventType, message }),
    });
  }
  function submitServerScore(victory) {
    if (!apiAvailable) return;
    apiFetch("/api/scores", {
      method: "POST",
      body: JSON.stringify({
        player: getPlayerName(),
        victory,
        elapsed_sec: elapsed,
        fuses,
      }),
    });
  }
  async function checkApi() {
    const h = await apiFetch("/api/health");
    apiAvailable = Boolean(h && h.status === "ok");
    if (apiBadgeEl) {
      apiBadgeEl.textContent = apiAvailable
        ? `FastAPI Online • Queue: ${h.event_queue_size}`
        : "Chế độ tĩnh (không có Backend)";
      apiBadgeEl.classList.toggle("online", apiAvailable);
      apiBadgeEl.classList.toggle("offline", !apiAvailable);
    }
  }
  async function refreshBoard() {
    await checkApi();
    if (!lbListEl || !qListEl) return;
    if (!apiAvailable) {
      lbListEl.innerHTML = `<div class="tag-dim">Chạy qua server Python (Render hoặc <b>uvicorn server:app</b>) để xem bảng xếp hạng lưu trên server.</div>`;
      qListEl.innerHTML = `<div class="tag-dim">Hàng đợi <b>Queue (FIFO)</b> ở <code>src/queue_ds.py</code> chỉ hoạt động khi có backend FastAPI.</div>`;
      return;
    }
    const [lb, q] = await Promise.all([apiFetch("/api/leaderboard"), apiFetch("/api/queue")]);
    if (lb && lb.top && lb.top.length) {
      lbListEl.innerHTML = lb.top.map((r, i) => {
        const cls = r.victory ? "tag-win" : "tag-lose";
        const st = r.victory ? `THOÁT (${r.elapsed_sec}s)` : `${r.fuses}/5 cầu chì`;
        const safeName = String(r.player).replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
        return `<div class="list-row"><span><b>#${i + 1}</b> ${safeName}</span><span class="${cls}">${st}</span></div>`;
      }).join("");
    } else {
      lbListEl.innerHTML = `<div class="tag-dim">Chưa có lượt chơi nào. Hãy là người đầu tiên!</div>`;
    }
    if (q && q.items && q.items.length) {
      qListEl.innerHTML = q.items.map((ev, i) => {
        const role = i === 0 ? "HEAD" : (i === q.items.length - 1 ? "TAIL" : `#${i + 1}`);
        const safeMsg = String(ev.message || ev.event_type).replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
        return `<div class="list-row"><span><b class="tag-dim">[${role}]</b> ${safeMsg}</span><span class="tag-dim">${ev.time}</span></div>`;
      }).join("");
    } else {
      qListEl.innerHTML = `<div class="tag-dim">Hàng đợi đang rỗng (<code>is_empty() = True</code>).</div>`;
    }
  }
  checkApi();

  // --- RNG cố định để texture đồng nhất ---
  function mulberry32(seed) {
    let a = seed;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v) => Math.max(0, Math.min(255, v | 0));

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  // --- Tạo texture pixel PS1 ---
  function createTextures() {
    const rng = mulberry32(404);
    const rInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

    // 1: Tường gạch men bệnh viện cũ
    const t1 = makeCanvas(TEX_SIZE, TEX_SIZE);
    const c1 = t1.getContext("2d");
    const img1 = c1.createImageData(TEX_SIZE, TEX_SIZE);
    for (let y = 0; y < TEX_SIZE; y++) {
      for (let x = 0; x < TEX_SIZE; x++) {
        let [r, g, b] = y >= 32 ? [78, 92, 84] : [128, 130, 118];
        if (x % 16 === 0 || y % 16 === 0) { r -= 32; g -= 32; b -= 30; }
        if (y === 31 || y === 32) { r = 48; g = 52; b = 48; }
        const stain = Math.sin(x * 0.45) * Math.sin(x * 0.13);
        const drip = Math.max(0, stain) * (1 - Math.abs(y - 38) / 40) * 32;
        const n = rInt(-12, 12);
        const damp = Math.max(0, (y - 46) * 2);
        const idx = (y * TEX_SIZE + x) * 4;
        img1.data[idx] = clamp(r + n - drip - damp);
        img1.data[idx + 1] = clamp(g + n - drip * 0.85 - damp);
        img1.data[idx + 2] = clamp(b + n - drip * 1.1 - damp);
        img1.data[idx + 3] = 255;
      }
    }
    c1.putImageData(img1, 0, 0);
    c1.fillStyle = "rgb(38,38,34)";
    let cx = 44, cy = 18;
    for (let i = 0; i < 18; i++) {
      c1.fillRect(cx, cy, 1, 1);
      cx += rInt(-1, 1);
      cy += rInt(0, 1);
    }

    // 2: Tường rỉ sét & vệt máu khô
    const t2 = makeCanvas(TEX_SIZE, TEX_SIZE);
    const c2 = t2.getContext("2d");
    const img2 = c2.createImageData(TEX_SIZE, TEX_SIZE);
    for (let y = 0; y < TEX_SIZE; y++) {
      for (let x = 0; x < TEX_SIZE; x++) {
        let [r, g, b] = [96, 88, 82];
        const brick = y % 16 === 0 || (x + (Math.floor(y / 16) % 2 ? 8 : 0)) % 32 === 0;
        if (brick) { r = 52; g = 48; b = 45; }
        let rust = 0;
        if (x > 10 && x < 24 && y > 16) rust = Math.floor(28 * (1 - Math.abs(x - 17) / 8));
        const n = rInt(-16, 16);
        const damp = Math.max(0, (y - 44) * 2);
        const idx = (y * TEX_SIZE + x) * 4;
        img2.data[idx] = clamp(r + n + rust - damp);
        img2.data[idx + 1] = clamp(g + n - rust / 2 - damp);
        img2.data[idx + 2] = clamp(b + n - rust - damp);
        img2.data[idx + 3] = 255;
      }
    }
    c2.putImageData(img2, 0, 0);
    for (let k = 0; k < 5; k++) {
      const bx = rInt(14, 52), by = rInt(12, 34), len = rInt(10, 26), w = rInt(1, 3);
      for (let dy = 0; dy < len; dy++) {
        const yy = by + dy;
        if (yy >= TEX_SIZE) break;
        const fade = Math.max(0.35, 1 - dy / (len + 8));
        c2.fillStyle = `rgb(${Math.floor(95 + 35 * fade)},16,18)`;
        for (let dx = -w; dx <= w; dx++) {
          if (Math.abs(dx) <= w * fade + 0.3) c2.fillRect(bx + dx, yy, 1, 1);
        }
      }
    }
    c2.fillStyle = "rgb(30,14,14)";
    for (let i = 0; i < 3; i++) {
      const sx = 34 + i * 4;
      for (let j = 0; j < 16; j++) c2.fillRect(sx + Math.floor(j / 6), 20 + j, 1, 1);
    }

    // 3: Vách gỗ mục
    const t3 = makeCanvas(TEX_SIZE, TEX_SIZE);
    const c3 = t3.getContext("2d");
    const img3 = c3.createImageData(TEX_SIZE, TEX_SIZE);
    for (let y = 0; y < TEX_SIZE; y++) {
      for (let x = 0; x < TEX_SIZE; x++) {
        const plank = x % 16;
        const grain = Math.floor(10 * Math.sin(y * 0.35 + Math.floor(x / 16) * 2.1));
        const n = rInt(-9, 9);
        let [r, g, b] = [82, 58, 42];
        if (plank === 0 || plank === 15) { r = 38; g = 26; b = 20; }
        if ((y >= 28 && y <= 34) || y < 4 || y > 59) { r = 56; g = 39; b = 28; }
        const idx = (y * TEX_SIZE + x) * 4;
        img3.data[idx] = clamp(r + grain + n);
        img3.data[idx + 1] = clamp(g + grain * 0.7 + n);
        img3.data[idx + 2] = clamp(b + grain * 0.5 + n);
        img3.data[idx + 3] = 255;
      }
    }
    c3.putImageData(img3, 0, 0);
    c3.fillStyle = "rgb(18,24,26)";
    c3.fillRect(14, 9, 36, 16);
    c3.fillStyle = "rgb(58,46,38)";
    for (const bx of [23, 32, 41]) c3.fillRect(bx, 9, 2, 16);
    c3.strokeStyle = "rgb(44,30,22)";
    c3.lineWidth = 2;
    c3.strokeRect(14, 9, 36, 16);

    // 4 & 14: Cửa thoát hiểm (khóa đỏ / mở xanh)
    function makeExit(unlocked) {
      const te = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ce = te.getContext("2d");
      const imge = ce.createImageData(TEX_SIZE, TEX_SIZE);
      for (let y = 0; y < TEX_SIZE; y++) {
        for (let x = 0; x < TEX_SIZE; x++) {
          const n = rInt(-8, 8);
          const [r, g, b] = (x < 6 || x >= 58 || y < 6) ? [52, 56, 58] : [72, 78, 82];
          const idx = (y * TEX_SIZE + x) * 4;
          imge.data[idx] = clamp(r + n);
          imge.data[idx + 1] = clamp(g + n);
          imge.data[idx + 2] = clamp(b + n);
          imge.data[idx + 3] = 255;
        }
      }
      ce.putImageData(imge, 0, 0);
      ce.fillStyle = "rgb(24,26,28)";
      ce.fillRect(31, 18, 2, 46);
      ce.fillStyle = "rgb(125,130,128)";
      ce.fillRect(12, 37, 40, 4);
      ce.strokeStyle = "rgb(38,40,42)";
      ce.strokeRect(12, 37, 40, 4);
      ce.fillStyle = unlocked ? "rgb(12,30,20)" : "rgb(32,10,12)";
      ce.fillRect(16, 20, 11, 13);
      ce.fillRect(37, 20, 11, 13);
      ce.fillStyle = unlocked ? "rgb(16,90,40)" : "rgb(90,14,16)";
      ce.fillRect(16, 5, 32, 11);
      ce.strokeStyle = unlocked ? "rgb(56,235,116)" : "rgb(220,42,42)";
      ce.strokeRect(16.5, 5.5, 31, 10);
      ce.fillStyle = unlocked ? "rgb(235,255,240)" : "rgb(255,210,210)";
      const pts = [
        [19,7],[20,7],[21,7],[19,8],[19,9],[20,9],[19,10],[19,11],[20,11],[21,11],
        [24,7],[28,7],[25,8],[27,8],[26,9],[25,10],[27,10],[24,11],[28,11],
        [31,7],[32,7],[33,7],[32,8],[32,9],[32,10],[31,11],[32,11],[33,11],
        [36,7],[37,7],[38,7],[39,7],[40,7],[38,8],[38,9],[38,10],[38,11],
      ];
      for (const [px, py] of pts) ce.fillRect(px, py, 1, 1);
      return te;
    }

    // 5: Tủ sắt
    const t5 = makeCanvas(TEX_SIZE, TEX_SIZE);
    const c5 = t5.getContext("2d");
    const img5 = c5.createImageData(TEX_SIZE, TEX_SIZE);
    for (let y = 0; y < TEX_SIZE; y++) {
      for (let x = 0; x < TEX_SIZE; x++) {
        const n = rInt(-7, 7);
        const [r, g, b] = (x < 5 || x >= 59 || y < 4 || y > 60) ? [32, 36, 40] : [54, 62, 68];
        const idx = (y * TEX_SIZE + x) * 4;
        img5.data[idx] = clamp(r + n);
        img5.data[idx + 1] = clamp(g + n);
        img5.data[idx + 2] = clamp(b + n);
        img5.data[idx + 3] = 255;
      }
    }
    c5.putImageData(img5, 0, 0);
    c5.fillStyle = "rgb(18,22,26)";
    c5.fillRect(31, 5, 2, 56);
    c5.fillStyle = "rgb(10,12,14)";
    for (const bx of [10, 38]) {
      for (let i = 0; i < 6; i++) c5.fillRect(bx, 12 + i * 3, 15, 2);
      for (let i = 0; i < 3; i++) c5.fillRect(bx, 48 + i * 3, 15, 2);
    }
    c5.fillStyle = "rgb(142,148,150)";
    c5.fillRect(26, 30, 3, 9);
    c5.fillRect(35, 30, 3, 9);
    c5.fillStyle = "rgb(160,145,110)";
    c5.fillRect(14, 34, 8, 5);

    // Sprite Cầu chì
    const sprFuse = makeCanvas(48, 48);
    const sf = sprFuse.getContext("2d");
    sf.fillStyle = "rgba(255,165,50,0.14)";
    sf.beginPath(); sf.arc(24, 24, 17, 0, Math.PI * 2); sf.fill();
    sf.fillStyle = "rgba(255,210,90,0.24)";
    sf.beginPath(); sf.arc(24, 24, 11, 0, Math.PI * 2); sf.fill();
    sf.fillStyle = "rgb(210,215,220)"; sf.fillRect(19, 13, 10, 22);
    sf.fillStyle = "rgb(255,195,65)"; sf.fillRect(21, 17, 6, 14);
    sf.fillStyle = "rgb(255,245,180)"; sf.fillRect(22, 18, 2, 12);
    sf.fillStyle = "rgb(168,120,52)"; sf.fillRect(18, 11, 12, 5); sf.fillRect(18, 32, 12, 5);

    // Sprite Pin
    const sprBat = makeCanvas(48, 48);
    const sb = sprBat.getContext("2d");
    sb.fillStyle = "rgba(90,210,255,0.2)";
    sb.beginPath(); sb.arc(24, 26, 16, 0, Math.PI * 2); sb.fill();
    sb.fillStyle = "rgb(38,44,52)"; sb.fillRect(16, 17, 16, 20);
    sb.fillStyle = "rgb(62,196,220)"; sb.fillRect(16, 22, 16, 10);
    sb.fillStyle = "rgb(185,192,198)"; sb.fillRect(21, 13, 6, 4);
    sb.fillStyle = "rgb(240,252,255)";
    sb.beginPath();
    sb.moveTo(25,23); sb.lineTo(21,28); sb.lineTo(24,28); sb.lineTo(23,32); sb.lineTo(27,26); sb.lineTo(24,26);
    sb.closePath(); sb.fill();

    // Sprite Thực Thể
    const sprEnt = makeCanvas(96, 144);
    const se = sprEnt.getContext("2d");
    const erng = mulberry32(666);
    for (let i = 0; i < 6; i++) {
      se.fillStyle = `rgba(8,4,6,${(26 + i * 10) / 255})`;
      se.beginPath();
      se.ellipse(48, 74 + i * 1.5, 30 - i * 2, 62 - i * 2, 0, 0, Math.PI * 2);
      se.fill();
    }
    se.strokeStyle = "rgba(6,4,6,0.96)";
    se.lineWidth = 8;
    se.beginPath(); se.moveTo(36, 44); se.lineTo(16, 114); se.moveTo(60, 44); se.lineTo(80, 116); se.stroke();
    se.strokeStyle = "rgba(14,10,12,0.9)";
    se.lineWidth = 2;
    for (const fx of [12, 16, 20]) { se.beginPath(); se.moveTo(16, 112); se.lineTo(fx, 130); se.stroke(); }
    for (const fx of [76, 80, 84]) { se.beginPath(); se.moveTo(80, 114); se.lineTo(fx, 132); se.stroke(); }
    se.fillStyle = "rgb(5,4,6)";
    se.beginPath();
    se.moveTo(34,38); se.lineTo(62,38); se.lineTo(56,88); se.lineTo(66,142); se.lineTo(48,136); se.lineTo(30,142); se.lineTo(40,88);
    se.closePath(); se.fill();
    se.fillStyle = "rgb(8,6,8)";
    se.beginPath(); se.ellipse(48, 26, 14, 18, 0, 0, Math.PI * 2); se.fill();
    for (let i = 0; i < 90; i++) {
      se.fillStyle = `rgba(12,8,10,${(90 + erng() * 110) / 255})`;
      se.fillRect(24 + Math.floor(erng() * 48), 10 + Math.floor(erng() * 126), 1, 1);
    }
    se.fillStyle = "rgba(190,20,28,0.75)";
    se.beginPath(); se.ellipse(43, 23, 5, 3, 0, 0, Math.PI * 2); se.fill();
    se.beginPath(); se.ellipse(55, 25, 5, 3, 0, 0, Math.PI * 2); se.fill();
    se.fillStyle = "rgb(255,220,220)";
    se.beginPath(); se.arc(43, 23, 2, 0, Math.PI * 2); se.fill();
    se.beginPath(); se.arc(55, 25, 2, 0, Math.PI * 2); se.fill();
    se.strokeStyle = "rgba(130,18,22,0.88)";
    se.lineWidth = 2;
    se.beginPath(); se.arc(48.5, 34, 8, 0.2, Math.PI - 0.2); se.stroke();
    se.strokeStyle = "rgba(210,200,195,0.88)";
    se.lineWidth = 1;
    for (const tx of [43, 46, 49, 52, 54]) { se.beginPath(); se.moveTo(tx, 34); se.lineTo(tx, 37); se.stroke(); }

    return {
      walls: { 1: t1, 2: t2, 3: t3, 4: makeExit(false), 14: makeExit(true), 5: t5 },
      fuse: sprFuse,
      battery: sprBat,
      entity: sprEnt,
    };
  }

  const textures = createTextures();

  // --- Bộ tổng hợp âm thanh Web Audio API ---
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.droneGain = null;
      this.started = false;
    }
    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.startDrone();
      } catch (_) {}
    }
    startDrone() {
      if (!this.ctx || this.started) return;
      this.started = true;
      const g = this.ctx.createGain();
      g.gain.value = 0.08;
      g.connect(this.ctx.destination);
      this.droneGain = g;

      const freqs = [46, 69.3, 103.5];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.value = f;
        const og = this.ctx.createGain();
        og.gain.value = idx === 0 ? 0.55 : idx === 1 ? 0.25 : 0.08;
        osc.connect(og);
        og.connect(g);
        osc.start();
      });
    }
    setDroneLevel(danger) {
      if (!this.droneGain || !this.ctx) return;
      const target = 0.06 + danger * 0.14;
      this.droneGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    }
    muteDrone(mute) {
      if (!this.droneGain || !this.ctx) return;
      this.droneGain.gain.setTargetAtTime(mute ? 0.0 : 0.07, this.ctx.currentTime, 0.08);
    }
    heartbeat(vol) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      for (const [dt, f, a] of [[0, 58, 1.0], [0.22, 50, 0.72]]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.frequency.setValueAtTime(f, now + dt);
        osc.frequency.exponentialRampToValueAtTime(28, now + dt + 0.14);
        g.gain.setValueAtTime(0.001, now + dt);
        g.gain.linearRampToValueAtTime(vol * a * 0.45, now + dt + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.16);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now + dt); osc.stop(now + dt + 0.18);
      }
    }
    footstep(heavy) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(heavy ? 76 : 102, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
      g.gain.setValueAtTime(heavy ? 0.16 : 0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + 0.12);
    }
    click() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(1400, now);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + 0.05);
    }
    pickup(isFuse) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = isFuse ? [440, 523.25, 659.25] : [580, 860];
      notes.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.001, now + i * 0.07);
        g.gain.linearRampToValueAtTime(0.11, now + i * 0.07 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.42);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now + i * 0.07); osc.stop(now + i * 0.07 + 0.44);
      });
    }
    noiseBurst(dur, vol, lowFreq, highFreq) {
      if (!this.ctx) return;
      const bufSize = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(lowFreq, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(highFreq, this.ctx.currentTime + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      src.connect(filter); filter.connect(g); g.connect(this.ctx.destination);
      src.start();
    }
    creak() { this.noiseBurst(0.9, 0.08, 220, 480); }
    alert() {
      if (!this.ctx) return;
      this.noiseBurst(0.65, 0.18, 600, 180);
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(195, now + 0.55);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + 0.62);
    }
    jumpscare() {
      if (!this.ctx) return;
      this.noiseBurst(1.1, 0.42, 900, 260);
      const now = this.ctx.currentTime;
      for (const f of [310, 155, 54]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f * 1.8, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.6, now + 1.0);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 1.12);
      }
    }
    doorUnlock() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      for (const f of [110, 165, 330]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 0.9);
      }
    }
    victory() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      for (const f of [261.63, 329.63, 392, 523.25]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.08, now + 0.25);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 1.8);
      }
    }
  }

  const audio = new AudioEngine();

  // --- Bản đồ & BFS ---
  function tileAt(cx, cy) {
    if (cx >= 0 && cx < MAP_W && cy >= 0 && cy < MAP_H) return RAW_MAP[cy][cx];
    return 1;
  }
  const isSolid = (cx, cy) => SOLID.has(tileAt(cx, cy));
  const isWalkable = (cx, cy) => !isSolid(cx, cy);

  function canMoveCircle(x, y, rad) {
    for (const ox of [-rad, rad]) {
      for (const oy of [-rad, rad]) {
        if (isSolid(Math.floor(x + ox), Math.floor(y + oy))) return false;
      }
    }
    return true;
  }

  function hasLineOfSight(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) return true;
    const steps = Math.max(2, Math.floor(dist * 6));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (isSolid(Math.floor(x0 + dx * t), Math.floor(y0 + dy * t))) return false;
    }
    return true;
  }

  function bfsNextStep(sx0, sy0, gx0, gy0) {
    const sx = Math.floor(sx0), sy = Math.floor(sy0);
    const gx = Math.floor(gx0), gy = Math.floor(gy0);
    if (sx === gx && sy === gy) return [gx0, gy0];
    if (!isWalkable(gx, gy)) return [gx0, gy0];
    const q = [[sx, sy]];
    const came = new Map();
    const key = (x, y) => `${x},${y}`;
    came.set(key(sx, sy), null);
    let found = false;
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    let head = 0;
    while (head < q.length) {
      const [cx, cy] = q[head++];
      if (cx === gx && cy === gy) { found = true; break; }
      for (const [dx, dy] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        const k = key(nx, ny);
        if (!came.has(k) && isWalkable(nx, ny)) {
          came.set(k, [cx, cy]);
          q.push([nx, ny]);
        }
      }
    }
    if (!found) return [gx0, gy0];
    let cur = [gx, gy];
    while (true) {
      const prev = came.get(key(cur[0], cur[1]));
      if (!prev || (prev[0] === sx && prev[1] === sy)) break;
      cur = prev;
    }
    return [cur[0] + 0.5, cur[1] + 0.5];
  }

  function findNearbyLocker(x, y, maxDist = 1.35) {
    let best = null, bestD2 = maxDist * maxDist;
    const cx = Math.floor(x), cy = Math.floor(y);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (tileAt(nx, ny) === LOCKER_TILE) {
          const d2 = (nx + 0.5 - x) ** 2 + (ny + 0.5 - y) ** 2;
          if (d2 < bestD2) { bestD2 = d2; best = [nx, ny]; }
        }
      }
    }
    return best;
  }

  function getZoneName(x, y) {
    const cx = Math.floor(x), cy = Math.floor(y);
    for (const [x0, y0, x1, y1, name] of ZONE_NAMES) {
      if (cx >= x0 && cx < x1 && cy >= y0 && cy < y1) return name;
    }
    return "Hành Lang Số 4";
  }

  // --- Trạng thái game ---
  let state = "MENU"; // MENU | PLAYING | PAUSED | JUMPSCARE | GAMEOVER | VICTORY
  let explored = [];
  let px, py, pa, bobPhase, bobOffset;
  let stamina, staminaDelay, battery, flashlightOn, crouching, hiding, hideReturn;
  let fuses, exitUnlocked, items, elapsed, danger;
  let stepTimer, heartbeatTimer, creakTimer, jumpscareTimer;
  let showMap = true;
  let notice = "", noticeTimer = 0, promptText = "";
  let entity = null;
  const zBuffer = new Float32Array(NUM_RAYS);

  const keys = new Set();

  function markExplored(x, y, r = 2) {
    const cx = Math.floor(x), cy = Math.floor(y);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx >= 0 && nx < MAP_W && ny >= 0 && ny < MAP_H && dx * dx + dy * dy <= r * r + 1) {
          explored[ny][nx] = true;
        }
      }
    }
  }

  function resetGame(toMenu = false) {
    explored = Array.from({ length: MAP_H }, () => Array(MAP_W).fill(false));
    [px, py] = PLAYER_SPAWN;
    pa = -Math.PI / 2;
    bobPhase = 0; bobOffset = 0;
    stamina = STAMINA_MAX; staminaDelay = 0;
    battery = BATTERY_MAX; flashlightOn = true;
    crouching = false; hiding = false; hideReturn = [px, py];
    fuses = 0; exitUnlocked = false;
    items = [
      ...FUSE_SPAWNS.map(([x, y]) => ({ type: "fuse", x, y, collected: false })),
      ...BATTERY_SPAWNS.map(([x, y]) => ({ type: "battery", x, y, collected: false })),
    ];
    elapsed = 0; danger = 0;
    stepTimer = 0; heartbeatTimer = 0; creakTimer = 8 + Math.random() * 8;
    jumpscareTimer = 0;
    notice = ""; noticeTimer = 0; promptText = "";
    entity = {
      x: ENTITY_SPAWN[0],
      y: ENTITY_SPAWN[1],
      state: "PATROL",
      tx: PATROL_WAYPOINTS[Math.floor(Math.random() * PATROL_WAYPOINTS.length)][0],
      ty: PATROL_WAYPOINTS[Math.floor(Math.random() * PATROL_WAYPOINTS.length)][1],
      searchTimer: 0,
      repathTimer: 0,
      wp: [ENTITY_SPAWN[0], ENTITY_SPAWN[1]],
      bob: 0,
      dist: 99,
    };
    markExplored(px, py, 2);
    state = toMenu ? "MENU" : "PLAYING";
    updateOverlays();
    if (!toMenu) {
      audio.unlock();
      audio.muteDrone(false);
      showNotice("Thu thập đủ 5 cầu chì để mở cửa thoát hiểm!", 4.2);
      pushServerEvent("START", `${getPlayerName()} bước vào Hành Lang Số 4`);
      requestPointerLockSafe();
    }
  }

  function showNotice(txt, dur = 3.0) {
    notice = txt;
    noticeTimer = dur;
  }

  function updateOverlays() {
    menuOverlay.classList.toggle("visible", state === "MENU");
    pauseOverlay.classList.toggle("visible", state === "PAUSED");
    const isEnd = state === "GAMEOVER" || state === "VICTORY";
    endOverlay.classList.toggle("visible", isEnd);
    endOverlay.classList.toggle("victory", state === "VICTORY");
    endOverlay.classList.toggle("gameover", state === "GAMEOVER");
    if (isEnd) {
      const m = String(Math.floor(elapsed / 60)).padStart(2, "0");
      const s = String(Math.floor(elapsed % 60)).padStart(2, "0");
      endTitleEl.textContent = state === "VICTORY" ? "BẠN ĐÃ THOÁT RA NGOÀI" : "NÓ ĐÃ BẮT ĐƯỢC BẠN";
      endTitleEl.classList.toggle("victory", state === "VICTORY");
      endStatsEl.textContent = `Thời gian: ${m}:${s}  •  Cầu chì thu thập: ${fuses} / ${TOTAL_FUSES}`;
    }
  }

  function requestPointerLockSafe() {
    try {
      if (screenCanvas.requestPointerLock) {
        const res = screenCanvas.requestPointerLock();
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
    } catch (_) {}
  }

  function exitPointerLockSafe() {
    try {
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    } catch (_) {}
  }

  function interact() {
    if (hiding) {
      hiding = false;
      [px, py] = hideReturn;
      audio.click();
      return;
    }
    for (const it of items) {
      if (!it.collected && Math.hypot(it.x - px, it.y - py) < 1.15) {
        it.collected = true;
        if (it.type === "fuse") {
          fuses++;
          audio.pickup(true);
          if (entity.state !== "CHASE") {
            entity.state = "INVESTIGATE";
            entity.tx = px; entity.ty = py; entity.repathTimer = 0;
          }
          if (fuses >= TOTAL_FUSES) {
            exitUnlocked = true;
            audio.doorUnlock();
            showNotice("CỬA THOÁT HIỂM ĐÃ MỞ! CHẠY VỀ PHÍA BẮC!", 4.5);
            pushServerEvent("UNLOCK", `${getPlayerName()} đã mở khóa Cửa Thoát Hiểm!`);
          } else {
            showNotice(`Đã nhặt cầu chì (${fuses}/${TOTAL_FUSES}). Nó đã nghe thấy bạn...`, 3.0);
            pushServerEvent("FUSE", `${getPlayerName()} nhặt cầu chì (${fuses}/${TOTAL_FUSES})`);
          }
        } else {
          battery = Math.min(BATTERY_MAX, battery + BATTERY_PICKUP);
          audio.pickup(false);
          showNotice("Đã thay pin đèn pin (+48%).", 2.0);
        }
        return;
      }
    }
    const ex = EXIT_CELL[0] + 0.5, ey = EXIT_CELL[1] + 0.5;
    if (Math.hypot(ex - px, ey - py) < 1.55) {
      if (exitUnlocked) {
        state = "VICTORY";
        exitPointerLockSafe();
        audio.muteDrone(true);
        audio.victory();
        submitServerScore(true);
        updateOverlays();
      } else {
        showNotice(`Cửa đã khóa! Cần thêm ${TOTAL_FUSES - fuses} cầu chì nữa.`, 2.6);
      }
      return;
    }
    const locker = findNearbyLocker(px, py, 1.35);
    if (locker) {
      hiding = true; crouching = false;
      hideReturn = [px, py];
      pa = Math.atan2(py - (locker[1] + 0.5), px - (locker[0] + 0.5));
      flashlightOn = false;
      audio.click();
      showNotice("Bạn đang nín thở trong tủ sắt... [E] để bước ra.", 2.5);
    }
  }

  // --- Sự kiện ---
  document.getElementById("btn-start").addEventListener("click", () => resetGame(false));
  document.getElementById("btn-board").addEventListener("click", () => {
    boardOverlay.classList.add("visible");
    refreshBoard();
  });
  document.getElementById("btn-board-end").addEventListener("click", () => {
    boardOverlay.classList.add("visible");
    refreshBoard();
  });
  document.getElementById("btn-close-board").addEventListener("click", () => {
    boardOverlay.classList.remove("visible");
  });
  document.getElementById("btn-refresh-board").addEventListener("click", () => refreshBoard());
  document.getElementById("btn-dequeue").addEventListener("click", async () => {
    await apiFetch("/api/queue/oldest", { method: "DELETE" });
    refreshBoard();
  });
  document.getElementById("btn-resume").addEventListener("click", () => {
    state = "PLAYING";
    updateOverlays();
    requestPointerLockSafe();
  });
  document.getElementById("btn-restart-pause").addEventListener("click", () => resetGame(false));
  document.getElementById("btn-restart").addEventListener("click", () => resetGame(false));

  screenCanvas.addEventListener("mousedown", () => {
    if (state === "PLAYING" && !document.pointerLockElement) requestPointerLockSafe();
  });

  document.addEventListener("mousemove", (e) => {
    if (state === "PLAYING" && document.pointerLockElement === screenCanvas) {
      pa += e.movementX * MOUSE_SENS;
    }
  });

  document.addEventListener("pointerlockchange", () => {
    if (state === "PLAYING" && !document.pointerLockElement) {
      // Vẫn cho phép chơi bằng phím mũi tên nếu người dùng không khóa chuột
    }
  });

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    keys.add(code);
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) e.preventDefault();

    if (state === "MENU" && (code === "Enter" || code === "Space")) {
      if (document.activeElement === playerNameInput) {
        if (code === "Space") return;
        playerNameInput.blur();
      }
      if (boardOverlay.classList.contains("visible")) return;
      resetGame(false);
      return;
    }
    if (state === "PLAYING") {
      if (code === "Escape") {
        state = "PAUSED";
        exitPointerLockSafe();
        updateOverlays();
      } else if (code === "KeyF") {
        if (battery > 1) {
          flashlightOn = !flashlightOn;
          audio.click();
        } else {
          flashlightOn = false;
          showNotice("Đèn pin hết pin! Hãy tìm pin dự phòng.", 2.2);
        }
      } else if (code === "KeyM") {
        showMap = !showMap;
      } else if (code === "KeyC" && !hiding) {
        crouching = !crouching;
      } else if (code === "KeyE") {
        interact();
      }
    } else if (state === "PAUSED") {
      if (code === "Escape") {
        state = "PLAYING";
        updateOverlays();
        requestPointerLockSafe();
      } else if (code === "KeyR") {
        resetGame(false);
      }
    } else if (state === "GAMEOVER" || state === "VICTORY") {
      if (code === "KeyR" || code === "Enter" || code === "Space") resetGame(false);
    }
  });

  window.addEventListener("keyup", (e) => keys.delete(e.code));

  // --- Cập nhật ---
  function pickWaypoint(aggression) {
    if (aggression > 0.35 && Math.random() < 0.45) {
      const sorted = [...PATROL_WAYPOINTS].sort(
        (a, b) => Math.abs(Math.hypot(a[0] - px, a[1] - py) - 6) - Math.abs(Math.hypot(b[0] - px, b[1] - py) - 6)
      );
      return sorted[Math.floor(Math.random() * 4)];
    }
    const far = PATROL_WAYPOINTS.filter((w) => Math.hypot(w[0] - entity.x, w[1] - entity.y) > 2.5);
    const pool = far.length ? far : PATROL_WAYPOINTS;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function update(dt, nowMs) {
    if (state === "MENU") {
      pa = -Math.PI / 2 + Math.sin(nowMs * 0.00035) * 0.42;
      bobOffset = Math.sin(nowMs * 0.0018) * 1.8;
      return;
    }
    if (state === "JUMPSCARE") {
      jumpscareTimer -= dt;
      if (jumpscareTimer <= 0) {
        state = "GAMEOVER";
        exitPointerLockSafe();
        updateOverlays();
      }
      return;
    }
    if (state !== "PLAYING") return;

    elapsed += dt;
    if (noticeTimer > 0) noticeTimer -= dt;

    let turn = 0;
    if (keys.has("ArrowLeft")) turn -= 1;
    if (keys.has("ArrowRight")) turn += 1;
    pa += turn * ROT_SPEED * dt;

    let moving = false, sprinting = false;
    if (!hiding) {
      const fwd = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
      const strafe = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
      if (fwd !== 0 || strafe !== 0) {
        moving = true;
        const wantsSprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
        let speed = WALK_SPEED;
        if (wantsSprint && stamina > 6 && !crouching) {
          sprinting = true;
          speed = SPRINT_SPEED;
          stamina = Math.max(0, stamina - STAMINA_DRAIN * dt);
          staminaDelay = STAMINA_REGEN_DELAY;
        } else if (crouching) {
          speed = CROUCH_SPEED;
        }
        const cosA = Math.cos(pa), sinA = Math.sin(pa);
        let vx = fwd * cosA - strafe * sinA;
        let vy = fwd * sinA + strafe * cosA;
        const mag = Math.hypot(vx, vy) || 1;
        vx /= mag; vy /= mag;
        const nx = px + vx * speed * dt;
        const ny = py + vy * speed * dt;
        if (canMoveCircle(nx, py, PLAYER_RADIUS)) px = nx;
        if (canMoveCircle(px, ny, PLAYER_RADIUS)) py = ny;

        bobPhase += dt * (sprinting ? 11.5 : crouching ? 5.5 : 8.0);
        stepTimer -= dt;
        if (stepTimer <= 0) {
          stepTimer = sprinting ? 0.28 : crouching ? 0.62 : 0.44;
          if (!crouching) audio.footstep(sprinting);
        }
      }
    }

    if (!sprinting) {
      if (staminaDelay > 0) staminaDelay -= dt;
      else stamina = Math.min(STAMINA_MAX, stamina + STAMINA_REGEN * dt);
    }

    const crouchDrop = crouching ? -14 : 0;
    const targetBob = (moving ? Math.sin(bobPhase) * (sprinting ? 4.2 : 2.2) : 0) + crouchDrop;
    bobOffset += (targetBob - bobOffset) * Math.min(1, dt * 10);

    if (flashlightOn) {
      battery = Math.max(0, battery - BATTERY_DRAIN * dt);
      if (battery <= 0) {
        flashlightOn = false;
        audio.click();
        showNotice("Đèn pin đã cạn sạch pin!", 2.5);
      }
    }

    markExplored(px, py, 2);

    // Cập nhật AI Thực Thể
    const aggression = fuses / TOTAL_FUSES;
    entity.dist = Math.hypot(px - entity.x, py - entity.y);
    let vision = flashlightOn ? ENTITY_FLASHLIGHT_VISION : ENTITY_BASE_VISION;
    if (crouching) vision *= 0.72;
    if (hiding) vision = 0;

    const canSee = entity.dist <= vision && hasLineOfSight(entity.x, entity.y, px, py);
    const canHear = !hiding && moving && (
      (sprinting && entity.dist <= ENTITY_HEAR_SPRINT_DIST) ||
      (!crouching && entity.dist <= ENTITY_HEAR_WALK_DIST)
    );

    if (canSee) {
      if (entity.state !== "CHASE") {
        audio.alert();
        showNotice("NÓ ĐÃ THẤY BẠN! CHẠY HOẶC TRỐN NGAY!", 1.8);
        pushServerEvent("SPOTTED", `${getPlayerName()} bị Thực Thể phát hiện!`);
      }
      entity.state = "CHASE";
      entity.tx = px; entity.ty = py;
      entity.searchTimer = ENTITY_SEARCH_TIME;
    } else if (canHear) {
      if (entity.state !== "CHASE") entity.state = "INVESTIGATE";
      entity.tx = px; entity.ty = py;
    } else {
      if (entity.state === "CHASE") {
        entity.state = "SEARCH";
        entity.searchTimer = ENTITY_SEARCH_TIME;
      } else if (entity.state === "SEARCH") {
        entity.searchTimer -= dt;
        if (entity.searchTimer <= 0) {
          entity.state = "PATROL";
          [entity.tx, entity.ty] = pickWaypoint(aggression);
        }
      } else if (entity.state === "INVESTIGATE") {
        if (Math.hypot(entity.tx - entity.x, entity.ty - entity.y) < 0.45) {
          entity.state = "SEARCH";
          entity.searchTimer = 2.6;
        }
      } else if (Math.hypot(entity.tx - entity.x, entity.ty - entity.y) < 0.55) {
        [entity.tx, entity.ty] = pickWaypoint(aggression);
      }
    }

    const boost = 1 + 0.22 * aggression;
    const eSpeed = entity.state === "CHASE" ? ENTITY_CHASE_SPEED * boost
      : entity.state === "INVESTIGATE" ? ENTITY_INVESTIGATE_SPEED * boost
      : entity.state === "SEARCH" ? ENTITY_PATROL_SPEED * 0.65
      : ENTITY_PATROL_SPEED * boost;

    entity.repathTimer -= dt;
    if (entity.repathTimer <= 0) {
      entity.repathTimer = entity.state === "CHASE" ? 0.22 : 0.45;
      entity.wp = bfsNextStep(entity.x, entity.y, entity.tx, entity.ty);
    }
    const mx = entity.wp[0] - entity.x, my = entity.wp[1] - entity.y;
    const md = Math.hypot(mx, my);
    if (md > 0.02) {
      const step = Math.min(md, eSpeed * dt);
      const nx = entity.x + (mx / md) * step;
      const ny = entity.y + (my / md) * step;
      if (isWalkable(Math.floor(nx), Math.floor(entity.y))) entity.x = nx;
      if (isWalkable(Math.floor(entity.x), Math.floor(ny))) entity.y = ny;
      entity.bob += dt * (entity.state === "CHASE" ? 7.0 : 3.5);
    }

    let tDanger = Math.max(0, Math.min(1, (9 - entity.dist) / 7.5));
    if (entity.state === "CHASE") tDanger = Math.max(tDanger, 0.72);
    danger += (tDanger - danger) * Math.min(1, dt * 4);
    audio.setDroneLevel(danger);

    if (danger > 0.16) {
      heartbeatTimer -= dt;
      if (heartbeatTimer <= 0) {
        heartbeatTimer = Math.max(0.42, 1.35 - danger * 0.9);
        audio.heartbeat(0.3 + danger * 0.65);
      }
    }

    creakTimer -= dt;
    if (creakTimer <= 0) {
      creakTimer = 11 + Math.random() * 11;
      audio.creak();
    }

    if (!hiding && entity.dist < ENTITY_CATCH_DIST) {
      state = "JUMPSCARE";
      jumpscareTimer = 1.15;
      audio.muteDrone(true);
      audio.jumpscare();
      submitServerScore(false);
      return;
    }

    // Lời nhắc tương tác
    promptText = "";
    if (hiding) promptText = "[E] Bước ra khỏi tủ sắt";
    else {
      for (const it of items) {
        if (!it.collected && Math.hypot(it.x - px, it.y - py) < 1.15) {
          promptText = it.type === "fuse" ? "[E] Nhặt CẦU CHÌ" : "[E] Nhặt PIN ĐÈN";
          break;
        }
      }
      if (!promptText && Math.hypot(EXIT_CELL[0] + 0.5 - px, EXIT_CELL[1] + 0.5 - py) < 1.55) {
        promptText = exitUnlocked ? "[E] Mở cửa THOÁT HIỂM!" : `Cửa khóa — Cần ${TOTAL_FUSES - fuses} cầu chì nữa`;
      }
      if (!promptText && findNearbyLocker(px, py, 1.35)) promptText = "[E] Trốn vào tủ sắt";
    }
  }

  // --- Render ---
  function render(nowMs) {
    if (state === "JUMPSCARE") {
      const prog = 1 - Math.max(0, jumpscareTimer / 1.15);
      ctx.fillStyle = Math.random() < 0.35 ? "#78080c" : "#040204";
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
      const scale = 2.6 + prog * 2.2;
      const w = textures.entity.width * scale;
      const h = textures.entity.height * scale;
      ctx.drawImage(
        textures.entity,
        SCREEN_W / 2 - w / 2 + (Math.random() - 0.5) * 56,
        SCREEN_H / 2 - h / 2 + (Math.random() - 0.5) * 48 + 40,
        w,
        h
      );
      dangerOverlay.style.background = "rgba(140,8,12,0.35)";
      return;
    }

    const halfH = Math.floor(RENDER_H / 2 + bobOffset);
    // Trần & sàn gradient
    const ceilGrad = bctx.createLinearGradient(0, 0, 0, Math.max(1, halfH));
    ceilGrad.addColorStop(0, "rgb(12,15,18)");
    ceilGrad.addColorStop(1, "rgb(2,2,3)");
    bctx.fillStyle = ceilGrad;
    bctx.fillRect(0, 0, RENDER_W, Math.max(0, halfH));

    const floorGrad = bctx.createLinearGradient(0, Math.max(0, halfH), 0, RENDER_H);
    floorGrad.addColorStop(0, "rgb(3,3,3)");
    floorGrad.addColorStop(1, "rgb(20,18,16)");
    bctx.fillStyle = floorGrad;
    bctx.fillRect(0, Math.max(0, halfH), RENDER_W, RENDER_H - Math.max(0, halfH));

    const flPower = state === "MENU" ? 0.72
      : (flashlightOn && battery > 0)
        ? (battery < 22 && Math.random() < 0.14 ? 0.25 : danger > 0.55 && Math.random() < danger * 0.12 ? 0.15 : 1.0)
        : 0.0;
    const ambBase = 0.22 + 0.06 * Math.sin(nowMs * 0.002);
    const cosP = Math.cos(pa), sinP = Math.sin(pa);

    // Raycasting
    for (let r = 0; r < NUM_RAYS; r++) {
      const camX = (r / (NUM_RAYS - 1)) * 2 - 1;
      const rayAngle = pa + Math.atan2(camX * Math.tan(HALF_FOV), 1);
      const rdx = Math.cos(rayAngle), rdy = Math.sin(rayAngle);

      let mapX = Math.floor(px), mapY = Math.floor(py);
      const dX = Math.abs(rdx) > 1e-6 ? Math.abs(1 / rdx) : 1e30;
      const dY = Math.abs(rdy) > 1e-6 ? Math.abs(1 / rdy) : 1e30;
      const stepX = rdx < 0 ? -1 : 1;
      const stepY = rdy < 0 ? -1 : 1;
      let sideX = rdx < 0 ? (px - mapX) * dX : (mapX + 1 - px) * dX;
      let sideY = rdy < 0 ? (py - mapY) * dY : (mapY + 1 - py) * dY;

      let hit = 0, side = 0, dist = MAX_DEPTH;
      while (hit === 0) {
        if (sideX < sideY) {
          sideX += dX; mapX += stepX; side = 0; dist = sideX - dX;
        } else {
          sideY += dY; mapY += stepY; side = 1; dist = sideY - dY;
        }
        if (dist >= MAX_DEPTH) { dist = MAX_DEPTH; break; }
        const t = tileAt(mapX, mapY);
        if (t !== 0) { hit = t; break; }
      }

      const perp = Math.max(0.08, dist * Math.cos(rayAngle - pa));
      zBuffer[r] = perp;
      if (hit === 0) continue;
      if (hit === EXIT_TILE && exitUnlocked) hit = 14;

      const wallH = Math.min(RENDER_H * 4, Math.floor(DIST_PROJ_PLANE / perp));
      const top = Math.floor(halfH - wallH / 2);

      let wallX = side === 0 ? py + dist * rdy : px + dist * rdx;
      wallX -= Math.floor(wallX);
      let texX = Math.floor(wallX * TEX_SIZE);
      if ((side === 0 && rdx < 0) || (side === 1 && rdy > 0)) texX = TEX_SIZE - texX - 1;
      texX = Math.max(0, Math.min(TEX_SIZE - 1, texX));

      const tex = textures.walls[hit] || textures.walls[1];
      bctx.drawImage(tex, texX, 0, 1, TEX_SIZE, r * STRIP_W, top, STRIP_W, wallH);

      // Sương mù + đèn pin nón
      const cone = Math.max(0, 1 - Math.abs(camX) * 1.18) ** 1.45;
      const flLight = flPower * cone * Math.max(0, 1 - perp / 10.5) * 1.25;
      const amb = ambBase * Math.max(0, 1 - perp / 5.2);
      const exitGlow = hit === 14 ? 0.55 : hit === EXIT_TILE ? 0.28 : 0;
      let light = Math.min(1, amb + flLight + exitGlow);
      if (side === 1) light *= 0.78;
      const darkness = 1 - (0.04 + 0.96 * (light ** 1.45));
      if (darkness > 0.01) {
        bctx.fillStyle = `rgba(2,2,4,${darkness.toFixed(3)})`;
        bctx.fillRect(r * STRIP_W, top, STRIP_W, wallH);
      }
    }

    // Sprite 2D (vật phẩm & Thực Thể)
    const sprites = [];
    const tSec = nowMs * 0.001;
    for (const it of items) {
      if (it.collected) continue;
      sprites.push({
        dist: Math.hypot(it.x - px, it.y - py),
        x: it.x, y: it.y,
        img: it.type === "fuse" ? textures.fuse : textures.battery,
        scaleH: 0.34,
        yShift: Math.sin(tSec * 3.8 + it.x) * 0.06 + 0.18,
        isEntity: false,
      });
    }
    if (state !== "MENU" && entity) {
      sprites.push({
        dist: Math.hypot(entity.x - px, entity.y - py),
        x: entity.x, y: entity.y,
        img: textures.entity,
        scaleH: 1.08,
        yShift: Math.sin(entity.bob) * 0.035 - 0.04,
        isEntity: true,
      });
    }
    sprites.sort((a, b) => b.dist - a.dist);

    for (const sp of sprites) {
      if (sp.dist < 0.18 || sp.dist > MAX_DEPTH) continue;
      const dx = sp.x - px, dy = sp.y - py;
      const fwd = dx * cosP + dy * sinP;
      if (fwd <= 0.12) continue;
      const right = -dx * sinP + dy * cosP;
      const sx = RENDER_W / 2 + (right / fwd) * DIST_PROJ_PLANE;
      const sprH = Math.floor((DIST_PROJ_PLANE / fwd) * sp.scaleH);
      if (sprH <= 2 || sprH > RENDER_H * 3) continue;
      const sprW = Math.max(2, Math.floor(sprH * (sp.img.width / sp.img.height)));
      const drawX = Math.floor(sx - sprW / 2);
      const drawY = Math.floor(halfH - sprH / 2 + (sp.yShift / fwd) * DIST_PROJ_PLANE);
      if (drawX + sprW < 0 || drawX >= RENDER_W) continue;

      const jitter = sp.isEntity && danger > 0.35 ? (Math.random() - 0.5) * 4 : 0;
      const xStart = Math.max(0, drawX);
      const xEnd = Math.min(RENDER_W, drawX + sprW);
      bctx.save();
      bctx.globalAlpha = sp.isEntity
        ? Math.max(0.42, 1 - fwd / (flPower > 0 ? 11.5 : 7.0))
        : Math.max(0.55, 1 - fwd / 11);
      for (let rx = xStart; rx < xEnd; rx += STRIP_W) {
        const rayIdx = Math.min(NUM_RAYS - 1, Math.floor(rx / STRIP_W));
        if (fwd < zBuffer[rayIdx]) {
          const srcX = ((rx - drawX) / sprW) * sp.img.width;
          const srcW = Math.max(1, (STRIP_W / sprW) * sp.img.width);
          bctx.drawImage(sp.img, srcX, 0, srcW, sp.img.height, rx + jitter, drawY, STRIP_W, sprH);
        }
      }
      bctx.restore();
    }

    // Scale lên canvas chính + rung màn hình
    let shX = 0, shY = 0;
    if (state === "PLAYING" && danger > 0.45) {
      const amp = (danger - 0.35) * 9;
      shX = (Math.random() - 0.5) * 2 * amp;
      shY = (Math.random() - 0.5) * 2 * amp;
    }
    ctx.fillStyle = "#040406";
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    ctx.drawImage(bufCanvas, shX, shY, SCREEN_W, SCREEN_H);

    // Lưới tủ sắt khi đang trốn
    if (hiding) {
      ctx.fillStyle = "rgba(4,6,8,0.92)";
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
      for (let i = 0; i < 5; i++) {
        const yy = 175 + i * 74;
        ctx.clearRect(140, yy, SCREEN_W - 280, 34);
        ctx.drawImage(bufCanvas, 0, (yy / SCREEN_H) * RENDER_H, RENDER_W, (34 / SCREEN_H) * RENDER_H, 140, yy, SCREEN_W - 280, 34);
        ctx.strokeStyle = "#1c2226"; ctx.lineWidth = 3;
        ctx.strokeRect(140, yy, SCREEN_W - 280, 34);
      }
    }

    // Nhiễu VHS grain
    const gCount = 40 + Math.floor((state === "PLAYING" ? danger : 0.1) * 140);
    ctx.fillStyle = "rgba(220,220,215,0.45)";
    for (let i = 0; i < gCount; i++) {
      ctx.fillRect(Math.random() * SCREEN_W, Math.random() * SCREEN_H, 2 + Math.random() * 6, 1);
    }
    if (state === "PLAYING" && danger > 0.4 && Math.random() < danger * 0.45) {
      ctx.fillStyle = "rgba(220,220,230,0.22)";
      ctx.fillRect(0, Math.random() * SCREEN_H, SCREEN_W, 2 + Math.random() * 4);
    }

    // Đỏ cảnh báo tim đập
    const dVal = state === "PLAYING" ? danger : 0;
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * (0.008 + dVal * 0.015));
    dangerOverlay.style.background = dVal > 0.08
      ? `rgba(140,8,12,${Math.min(0.52, dVal * (0.28 + 0.24 * pulse)).toFixed(3)})`
      : "rgba(140,8,12,0)";

    if (state === "PLAYING") drawHud(nowMs);
  }

  function drawHud(nowMs) {
    // Tâm ngắm
    if (!hiding) {
      ctx.fillStyle = danger > 0.55 ? "#da2a2a" : "#e6e6dc";
      ctx.beginPath(); ctx.arc(SCREEN_W / 2, SCREEN_H / 2, 2.2, 0, Math.PI * 2); ctx.fill();
    }

    // Góc trên trái: Khu vực & Cầu chì
    ctx.fillStyle = "rgba(0,0,0,0.52)";
    ctx.fillRect(22, 18, 338, 96);
    ctx.fillStyle = "#af161a";
    ctx.fillRect(22, 18, 3, 96);

    ctx.fillStyle = "#8a8c87";
    ctx.font = "15px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(getZoneName(px, py).toUpperCase(), 36, 40);

    ctx.fillStyle = exitUnlocked ? "#44dc76" : (fuses > 0 ? "#e8b240" : "#e2e0d6");
    ctx.font = "bold 20px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(exitUnlocked ? "CHẠY TỚI CỬA THOÁT HIỂM!" : `CẦU CHÌ: ${fuses} / ${TOTAL_FUSES}`, 36, 70);

    const mins = String(Math.floor(elapsed / 60)).padStart(2, "0");
    const secs = String(Math.floor(elapsed % 60)).padStart(2, "0");
    const mode = hiding ? "ĐANG TRỐN" : crouching ? "CÚI NGƯỜI" : "ĐANG DI CHUYỂN";
    ctx.fillStyle = "#8a8c87";
    ctx.font = "14px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`${mins}:${secs}  •  ${mode}`, 36, 98);

    // Góc dưới trái: Pin & Thể lực
    ctx.fillStyle = "rgba(0,0,0,0.52)";
    ctx.fillRect(22, SCREEN_H - 96, 260, 74);
    ctx.fillStyle = "#e2e0d6";
    ctx.font = "14px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(flashlightOn ? "PIN [F]: BẬT" : "PIN [F]: TẮT", 34, SCREEN_H - 76);
    ctx.fillStyle = "#26282a"; ctx.fillRect(34, SCREEN_H - 66, 232, 9);
    ctx.fillStyle = battery > 35 ? "#44dc76" : battery > 15 ? "#e8b240" : "#da2a2a";
    ctx.fillRect(34, SCREEN_H - 66, 232 * (battery / 100), 9);

    ctx.fillStyle = "#8a8c87";
    ctx.fillText("THỂ LỰC [SHIFT]", 34, SCREEN_H - 40);
    ctx.fillStyle = "#26282a"; ctx.fillRect(34, SCREEN_H - 33, 232, 6);
    ctx.fillStyle = "#c4c6be"; ctx.fillRect(34, SCREEN_H - 33, 232 * (stamina / 100), 6);

    // Gợi ý phím
    ctx.fillStyle = "#969690";
    ctx.font = "14px 'Segoe UI', Arial, sans-serif";
    const hint = "WASD: Đi • E: Tương tác • C: Cúi • M: Bản đồ • ESC: Tạm dừng";
    ctx.fillText(hint, SCREEN_W - ctx.measureText(hint).width - 24, SCREEN_H - 22);

    // Nhãn REC
    ctx.fillStyle = "#dc3030";
    ctx.fillText("REC", SCREEN_W - 60, 35);
    if (Math.floor(nowMs / 600) % 2 === 0) {
      ctx.beginPath(); ctx.arc(SCREEN_W - 72, 30, 5, 0, Math.PI * 2); ctx.fill();
    }

    // Minimap
    if (showMap) {
      const cell = 8;
      const mw = MAP_W * cell, mh = MAP_H * cell;
      const ox = SCREEN_W - mw - 24, oy = 52;
      ctx.fillStyle = "rgba(4,6,8,0.7)";
      ctx.fillRect(ox - 6, oy - 6, mw + 12, mh + 12);
      ctx.strokeStyle = "#444846"; ctx.lineWidth = 1;
      ctx.strokeRect(ox - 6, oy - 6, mw + 12, mh + 12);
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          if (!explored[y][x]) continue;
          const t = tileAt(x, y);
          ctx.fillStyle = t === 0 ? "#1c201e" : t === 4 ? (exitUnlocked ? "#44dc76" : "#da2a2a") : t === 5 ? "#4b6e7d" : "#5c625c";
          ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
        }
      }
      ctx.fillStyle = exitUnlocked ? "#44dc76" : "#af161a";
      ctx.fillRect(ox + EXIT_CELL[0] * cell, oy + EXIT_CELL[1] * cell, cell, cell);
      const ppx = ox + px * cell, ppy = oy + py * cell;
      ctx.strokeStyle = "#e8b240"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ppx, ppy); ctx.lineTo(ppx + Math.cos(pa) * 10, ppy + Math.sin(pa) * 10); ctx.stroke();
      ctx.fillStyle = "#faf0c8";
      ctx.beginPath(); ctx.arc(ppx, ppy, 3, 0, Math.PI * 2); ctx.fill();
    }

    // Lời nhắc tương tác
    if (promptText) {
      ctx.font = "bold 20px 'Segoe UI', Arial, sans-serif";
      const tw = ctx.measureText(promptText).width;
      const bx = SCREEN_W / 2 - (tw + 28) / 2, by = SCREEN_H - 160;
      ctx.fillStyle = "rgba(0,0,0,0.7)";
      ctx.fillRect(bx, by, tw + 28, 40);
      ctx.fillStyle = "#e8b240";
      ctx.fillText(promptText, bx + 14, by + 27);
    }

    // Thông báo mờ dần
    if (notice && noticeTimer > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, noticeTimer);
      ctx.font = "22px 'Segoe UI', Arial, sans-serif";
      const nw = ctx.measureText(notice).width;
      ctx.fillStyle = "#e2e0d6";
      ctx.fillText(notice, SCREEN_W / 2 - nw / 2, 138);
      ctx.restore();
    }
  }

  // --- Vòng lặp chính ---
  resetGame(true);
  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt, ts);
    render(ts);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
