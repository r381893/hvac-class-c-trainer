// 冷凍空調裝修丙級（00100）術科三站全真設備動畫互動模擬器
// 專為「家中無實體設備」學習者設計：親手操作護具、閥門、火炬、複合錶、真空泵、喇叭口擴管、彩色配線與三用電錶探棒
window.HVACPracticalSim = (function () {
  let simTimers = [];

  function clearSimTimers() {
    simTimers.forEach(id => {
      clearInterval(id);
      clearTimeout(id);
    });
    simTimers = [];
  }

  function addTimer(id) {
    simTimers.push(id);
    return id;
  }

  // 將壓力 / 真空度轉換成錶頭指針角度 (-125deg ~ +115deg)
  function calcLowNeedleAngle(mode, val) {
    // mode: "vac" (-76..0 cmHg) or "press" (0..12 kgf/cm2)
    if (mode === "vac") {
      // 0 cmHg -> -55deg, -76 cmHg -> -125deg
      const clamped = Math.max(-76, Math.min(0, val));
      return -55 + (clamped / 76) * 70;
    }
    const clamped = Math.max(-1, Math.min(12, val));
    return -55 + (clamped / 12) * 165;
  }

  function calcHighNeedleAngle(val) {
    // 0..30 kgf/cm2 -> -110deg .. +115deg
    const clamped = Math.max(0, Math.min(30, val));
    return -110 + (clamped / 30) * 225;
  }

  // =========================================================================
  // 【丙一站】電冰箱系統處理全真互動實驗台（6 大階段設備實操）
  // =========================================================================
  function renderStation1(container) {
    clearSimTimers();

    const PHASE_NAMES = [
      "1.擴口與斷熱",
      "2.充氮與銲接",
      "3.加壓8kg站壓",
      "4.抽真空站空",
      "5.充填起機-15°C",
      "6.停機單鉗封管"
    ];

    function createInitialState() {
      return {
        phase: 0,
        completedPhases: {},
        majors: 0,
        minors: 0,
        // PPE
        helmetSuit: true,
        goggles: "none", // "none" | "shade" (濾光) | "clear" (平光)
        gloves: "none",  // "none" | "leather" (棉/皮) | "cryo" (防凍)
        // Workbench physical state
        pipeFlared: false,
        wetCloth: false,
        valveBurned: false,
        n2Flow: 0,        // 0 | 4 (標準 3-5 L/min) | 30 (過大)
        c2h2Open: false,
        o2Open: false,
        lit: false,
        brazed: false,
        oxidizedInside: false,
        // Manifold & system pressures
        loValve: false,
        hiValve: false,
        gaugeMode: "press", // "press" | "vac"
        loVal: 0,
        hiVal: 0,
        soapChecked: false,
        reportedHoldStart: false,
        reportedHoldEnd: false,
        // Vacuum
        vacPumpOn: false,
        vacReached: false,
        reportedVac: false,
        // Charge & run
        hosePurged: false,
        compOn: false,
        chargePct: 0,
        freezerTemp: 26.0,
        reportedRun: false,
        // Pinch-off
        pinched: false,
        sealedWeld: false,
        finalLeakChecked: false,
        // Toast message
        toastType: "info",
        toastMsg: "歡迎來到【丙一站虛擬實驗台】！請先在上方穿戴「銲接護具（濾光護目鏡＋棉/皮手套）」，再開始銅管擴口與手控閥濕布斷熱。"
      };
    }

    let s = createInitialState();

    function setToast(type, msg) {
      s.toastType = type;
      s.toastMsg = msg;
    }

    function flagDefect(isMajor, msg) {
      if (isMajor) s.majors++;
      else s.minors++;
      setToast("err", `${isMajor ? "🚨【重大缺點｜考場直接不及格】" : "⚠️【一般缺點扣分】"}${msg}`);
    }

    function checkBasePPE() {
      if (!s.helmetSuit) {
        flagDefect(true, "進入考場全程必須戴安全帽、穿長袖長褲工作服與包鞋！");
        return false;
      }
      return true;
    }

    function checkWeldingPPE() {
      if (!checkBasePPE()) return false;
      if (s.goggles !== "shade" || s.gloves !== "leather") {
        flagDefect(true, "銅管加工與火炬銲接作業，必須配戴「🕶️ 濾光護目鏡」與「🧤 棉/皮手套」！（請點上方護具列穿戴）");
        return false;
      }
      return true;
    }

    function checkRefrigPPE() {
      if (!checkBasePPE()) return false;
      if (s.goggles !== "clear" || s.gloves !== "cryo") {
        flagDefect(true, "冷媒充填作業必須換戴「🥽 平光護目鏡」與「🧊 防凍手套」防止液態冷媒凍傷！（請在上方護具列切換）");
        return false;
      }
      return true;
    }

    function jumpToPhase(p) {
      clearSimTimers();
      s.phase = p;
      // 自動幫跳段練習者補齊前置物理狀態，方便單獨練習任一階段
      if (p >= 1) {
        s.pipeFlared = true;
        s.wetCloth = true;
      }
      if (p >= 2) {
        s.brazed = true;
        s.lit = false;
        s.c2h2Open = false;
        s.o2Open = false;
        s.n2Flow = 0;
      }
      if (p === 2) {
        s.gaugeMode = "press";
        s.loVal = 0;
        s.hiVal = 0;
        s.soapChecked = false;
        s.reportedHoldStart = false;
        s.reportedHoldEnd = false;
      }
      if (p === 3) {
        s.vacPumpOn = false;
        s.vacReached = false;
        s.reportedVac = false;
        s.loValve = false;
        s.hiValve = false;
        s.gaugeMode = "press";
        s.loVal = 0;
        s.hiVal = 0;
      }
      if (p === 4) {
        s.vacPumpOn = false;
        s.loValve = false;
        s.hiValve = false;
        s.gaugeMode = "vac";
        s.loVal = -75;
        s.hiVal = 0;
        s.compOn = false;
        s.hosePurged = false;
        s.chargePct = 0;
        s.freezerTemp = 26.0;
        s.reportedRun = false;
      }
      if (p === 5) {
        s.compOn = true;
        s.gaugeMode = "press";
        s.loVal = 0.5;
        s.hiVal = 11.2;
        s.freezerTemp = -16.5;
        s.chargePct = 100;
        s.pinched = false;
        s.sealedWeld = false;
        s.finalLeakChecked = false;
      }
      const tips = [
        "階段 1：請先穿戴「濾光護目鏡＋棉/皮手套」，完成 1/4\" 銅管擴喇叭口，並幫手控閥包上濕布斷熱。",
        "階段 2：先開氮氣微流（3~5 L/min），點火「先開乙炔→點火→開氧氣」調中性焰銲接，熄火「先關乙炔→再關氧氣」！",
        "階段 3：打開高低壓錶閥，以乾燥氮氣加壓至 8.0 kgf/cm²G，先舉手報備站壓→塗肥皂水檢漏 3 分鐘→再舉手報備並洩壓。",
        "階段 4：開高低壓錶閥啟動真空泵抽至 -75 cmHg；停機時務必「先關複合錶手閥、再關真空泵電源」，再報備站空 3 分鐘！",
        "階段 5：先將護具換成「平光護目鏡＋防凍手套」！黃色管排氣趕空氣→破空送電起機→補充 R-134a 讓冷凍室降至 -15°C 以下並報驗。",
        "階段 6：務必「先切斷電源停機」，換回「濾光護目鏡＋棉/皮手套」，用 1 支封管鉗夾扁工藝管後封口銲接並做肥皂水檢漏！"
      ];
      setToast("info", tips[p]);
      draw();
    }

    function draw() {
      const loAngle = calcLowNeedleAngle(s.gaugeMode, s.loVal);
      const hiAngle = calcHighNeedleAngle(s.hiVal);
      const loText = s.gaugeMode === "vac" ? `${s.loVal} cmHg` : `${s.loVal.toFixed(1)} kgf/cm²`;
      const hiText = `${s.hiVal.toFixed(1)} kgf/cm²`;
      const isNeutralFlame = s.lit && s.c2h2Open && s.o2Open;
      const isPureAcetyleneFlame = s.lit && s.c2h2Open && !s.o2Open;
      const allSixDone = Object.keys(s.completedPhases).length >= 6;

      // Active right-bay device label
      let activeDeviceTitle = "乾燥氮氣瓶 N₂ ＋ 氧乙炔銲炬";
      if (s.phase === 2) activeDeviceTitle = "乾燥氮氣鋼瓶 N₂ (氣密探漏 8 kgf/cm²G)";
      else if (s.phase === 3) activeDeviceTitle = "雙段式真空泵 (目標 ≥ 74 cmHg)";
      else if (s.phase === 4) activeDeviceTitle = "R-134a 環保冷媒鋼瓶 (淡藍色)";
      else if (s.phase === 5) activeDeviceTitle = "單支封管鉗 ＋ 氧乙炔封口銲炬";

      container.innerHTML = `
        <div class="sim-shell">
          <!-- Top Stepper & Score -->
          <div class="sim-topbar">
            <div class="sim-stepper">
              ${PHASE_NAMES.map((name, i) => `
                <button type="button" class="sim-step-pill ${s.phase === i ? "active" : ""} ${s.completedPhases[i] ? "done" : ""}" data-goto-phase="${i}">
                  ${s.completedPhases[i] ? "✓ " : ""}${name}
                </button>
              `).join("")}
            </div>
            <div style="display:flex;gap:10px;align-items:center;font-size:12px;">
              <span>重大缺點：<strong style="color:${s.majors ? "var(--danger)" : "var(--success)"};font-size:14px;">${s.majors}</strong></span>
              <span>一般缺點：<strong style="color:${s.minors ? "var(--warning)" : "var(--text)"};font-size:14px;">${s.minors}</strong></span>
              <button type="button" class="btn sm" id="s1ResetAll">↺ 重設全站</button>
            </div>
          </div>

          <!-- Interactive PPE Bar -->
          <div class="ppe-bar">
            <strong style="color:var(--primary);">👷 考生身上護具（點擊切換）：</strong>
            <button type="button" class="ppe-chip ${s.helmetSuit ? "ok" : ""}" id="ppeHelmet">
              ${s.helmetSuit ? "✓ ⛑️ 安全帽＋長袖包鞋" : "✗ 未戴安全帽/短袖"}
            </button>
            <span style="color:var(--muted);">｜護目鏡：</span>
            <div class="ppe-group">
              <button type="button" class="ppe-chip ${s.goggles === "shade" ? "active" : ""}" data-goggles="shade">🕶️ 濾光護目鏡 (銲接)</button>
              <button type="button" class="ppe-chip ${s.goggles === "clear" ? "active" : ""}" data-goggles="clear">🥽 平光護目鏡 (冷媒)</button>
            </div>
            <span style="color:var(--muted);">｜手套：</span>
            <div class="ppe-group">
              <button type="button" class="ppe-chip ${s.gloves === "leather" ? "active" : ""}" data-gloves="leather">🧤 棉/皮手套 (銲接)</button>
              <button type="button" class="ppe-chip ${s.gloves === "cryo" ? "active" : ""}" data-gloves="cryo">🧊 防凍手套 (冷媒)</button>
            </div>
          </div>

          <!-- Animated SVG Workbench -->
          <div class="bench-canvas">
            <svg viewBox="0 0 750 305" style="width:100%;min-width:560px;height:auto;display:block;user-select:none;">
              <!-- 1. Refrigerator & Freezer Unit (Left) -->
              <rect x="14" y="14" width="235" height="276" rx="12" fill="var(--surface-2)" stroke="var(--border)" stroke-width="2" />
              <text x="26" y="34" font-size="12" font-weight="800" fill="var(--muted)">電冰箱訓練機台（R-134a）</text>

              <!-- Freezer Evaporator Box -->
              <rect x="26" y="44" width="210" height="82" rx="8" fill="${s.freezerTemp <= 0 ? "rgba(56,189,248,0.14)" : "var(--surface)"}" stroke="${s.freezerTemp <= -15 ? "#38bdf8" : "var(--border)"}" stroke-width="2" />
              <text x="36" y="62" font-size="11" font-weight="700" fill="#38bdf8">❄️ 冷凍室蒸發器</text>
              <!-- Digital Temp Badge -->
              <rect x="146" y="49" width="82" height="24" rx="5" fill="#0b1320" stroke="#334155" />
              <text x="187" y="65" text-anchor="middle" font-size="12" font-weight="800" fill="${s.freezerTemp <= -15 ? "#22c55e" : "#38bdf8"}">${s.freezerTemp.toFixed(1)}°C</text>
              <!-- Evaporator Serpentine Coil -->
              <path d="M 40 82 L 215 82 Q 223 82 223 90 Q 223 98 215 98 L 45 98 Q 37 98 37 106 Q 37 114 45 114 L 215 114" fill="none" stroke="${s.compOn ? "#38bdf8" : "#64748b"}" stroke-width="3.5" class="${s.compOn ? "anim-flow" : ""}" />
              ${s.freezerTemp <= -5 ? `
                <text x="65" y="95" font-size="12" fill="#e0f2fe">✻ ❄ ✻</text>
                <text x="155" y="112" font-size="12" fill="#e0f2fe">❄ ✻ ❄</text>
              ` : ""}

              <!-- Condenser Coil -->
              <rect x="26" y="136" width="110" height="58" rx="8" fill="var(--surface)" stroke="var(--border)" />
              <text x="34" y="152" font-size="10" font-weight="700" fill="${s.compOn ? "#fb923c" : "var(--muted)"}">♨️ 冷凝器排熱</text>
              <path d="M 36 164 L 124 164 L 124 174 L 36 174 L 36 184 L 124 184" fill="none" stroke="${s.compOn ? "#f97316" : "#64748b"}" stroke-width="3" class="${s.compOn ? "anim-flow" : ""}" />

              <!-- Filter Drier & Capillary -->
              <rect x="152" y="148" width="76" height="22" rx="9" fill="#d97706" opacity="0.85" />
              <text x="190" y="163" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">乾燥過濾器</text>
              <path d="M 190 148 Q 198 136 190 126" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="2 2" />

              <!-- Compressor (CM) -->
              <g class="${s.compOn ? "anim-vib" : ""}">
                <rect x="34" y="212" width="88" height="64" rx="22" fill="#1e293b" stroke="${s.compOn ? "#22c55e" : "#64748b"}" stroke-width="2.5" />
                <text x="78" y="242" text-anchor="middle" font-size="12" font-weight="800" fill="#f1f5f9">壓縮機 CM</text>
                <text x="78" y="258" text-anchor="middle" font-size="10" font-weight="700" fill="${s.compOn ? "#22c55e" : "#94a3b8"}">${s.compOn ? "⚡ 運轉 1.1A" : "⏹ 停機狀態"}</text>
                <!-- Process Tube for Pinch-off (工藝封管端) -->
                <line x1="34" y1="232" x2="17" y2="232" stroke="#d97706" stroke-width="5" stroke-linecap="round" />
                ${s.pinched ? `<rect x="22" y="225" width="5" height="14" rx="1" fill="#94a3b8" stroke="#e2e8f0" stroke-width="1" />` : ""}
                ${s.sealedWeld ? `<circle cx="17" cy="232" r="4.5" fill="#cbd5e1" stroke="#38bdf8" stroke-width="1.2" />` : ""}
              </g>
              <text x="36" y="206" font-size="10" fill="var(--muted)">← 封管工藝管</text>

              <!-- 1/4" Copper Brazing Joint & Hand Valve (重點考區) -->
              <rect x="136" y="202" width="104" height="76" rx="8" fill="var(--surface)" stroke="${s.brazed ? "var(--success)" : "var(--primary)"}" stroke-dasharray="4 3" />
              <text x="188" y="216" text-anchor="middle" font-size="10" font-weight="700" fill="var(--primary)">1/4" 銲接與手控閥</text>
              <!-- Copper Pipe Segment -->
              <line x1="122" y1="244" x2="248" y2="244" stroke="${s.lit ? "#ef4444" : "#d97706"}" stroke-width="7" />
              <!-- Flowing Nitrogen inside pipe -->
              ${s.n2Flow > 0 ? `<line x1="124" y1="244" x2="246" y2="244" stroke="#38bdf8" stroke-width="3" class="anim-flow-fast" />` : ""}
              <!-- Flare Nut -->
              ${s.pipeFlared ? `<polygon points="154,237 164,235 164,253 154,251" fill="#fbbf24" stroke="#92400e" stroke-width="1" />` : ""}
              <!-- Braze Joint Fillet -->
              <circle cx="182" cy="244" r="6" fill="${s.brazed ? "#e2e8f0" : (s.lit ? "#ef4444" : "#b45309")}" stroke="${s.brazed ? "#22c55e" : "none"}" stroke-width="1.5" />
              <!-- Hand Valve -->
              <rect x="206" y="234" width="20" height="20" rx="3" fill="#b45309" />
              <line x1="216" y1="234" x2="216" y2="223" stroke="#cbd5e1" stroke-width="3" />
              <line x1="208" y1="223" x2="224" y2="223" stroke="#ef4444" stroke-width="3" stroke-linecap="round" />
              <!-- Wet Cloth Thermal Protection -->
              ${s.wetCloth ? `
                <rect x="202" y="231" width="28" height="25" rx="5" fill="rgba(56,189,248,0.42)" stroke="#38bdf8" stroke-width="1.5" />
                <text x="216" y="268" text-anchor="middle" font-size="9" font-weight="700" fill="#38bdf8">💧濕布斷熱</text>
              ` : `
                <text x="216" y="268" text-anchor="middle" font-size="9" fill="var(--warning)">未包濕布</text>
              `}

              <!-- Oxy-Acetylene Torch Flame Animation -->
              ${s.lit ? `
                <g transform="translate(152, 224)">
                  <rect x="-26" y="-5" width="22" height="8" rx="2" fill="#64748b" />
                  <polygon class="anim-flame" points="-4,-3 28,18 -4,8" fill="${isNeutralFlame ? "rgba(56,189,248,0.75)" : "rgba(249,115,22,0.85)"}" />
                  ${isNeutralFlame ? `<polygon class="anim-flame" points="-4,-1 14,10 -4,4" fill="#e0f2fe" />` : ""}
                </g>
                <text x="184" y="197" text-anchor="middle" font-size="10" font-weight="800" fill="${isNeutralFlame ? "#38bdf8" : "#f97316"}">
                  ${isNeutralFlame ? "🔥 標準中性焰 (3100°C)" : (isPureAcetyleneFlame ? "🔥 純乙炔紅黃焰 (請開氧氣)" : "🔥 火炬點燃")}
                </text>
              ` : ""}

              <!-- Soap Bubbles Leak Check Visual -->
              ${(s.soapChecked || s.finalLeakChecked) ? `
                <g fill="rgba(56,189,248,0.35)" stroke="#bae6fd" stroke-width="1">
                  <circle cx="178" cy="236" r="4" /><circle cx="186" cy="235" r="3.5" /><circle cx="160" cy="237" r="3" />
                  ${s.finalLeakChecked ? `<circle cx="18" cy="225" r="4" /><circle cx="24" cy="224" r="3" />` : ""}
                </g>
              ` : ""}

              <!-- 2. Center: Manifold Gauge Set (複合壓力錶組) -->
              <rect x="272" y="18" width="232" height="268" rx="12" fill="var(--surface-2)" stroke="var(--border)" stroke-width="2" />
              <text x="388" y="38" text-anchor="middle" font-size="12" font-weight="800" fill="var(--text)">複合壓力錶組（藍低紅高）</text>

              <!-- Blue Low-Pressure Gauge -->
              <g transform="translate(330, 102)">
                <circle cx="0" cy="0" r="46" fill="var(--surface)" stroke="#38bdf8" stroke-width="4" />
                <path d="M -32 24 A 38 38 0 1 1 32 24" fill="none" stroke="var(--border)" stroke-width="3" stroke-dasharray="3 4" />
                <text x="0" y="-18" text-anchor="middle" font-size="9" font-weight="700" fill="#38bdf8">低壓/真空錶</text>
                <text x="-26" y="30" font-size="8" fill="#22c55e">-76</text>
                <text x="18" y="30" font-size="8" fill="#38bdf8">12</text>
                <g style="transform:rotate(${loAngle}deg);transition:transform 0.45s cubic-bezier(.22,1,.36,1);">
                  <line x1="0" y1="6" x2="0" y2="-34" stroke="#38bdf8" stroke-width="3" stroke-linecap="round" />
                  <circle cx="0" cy="0" r="4.5" fill="var(--text)" />
                </g>
              </g>
              <text x="330" y="164" text-anchor="middle" font-size="11" font-weight="800" fill="#38bdf8">${loText}</text>

              <!-- Red High-Pressure Gauge -->
              <g transform="translate(446, 102)">
                <circle cx="0" cy="0" r="46" fill="var(--surface)" stroke="#ef4444" stroke-width="4" />
                <path d="M -32 24 A 38 38 0 1 1 32 24" fill="none" stroke="var(--border)" stroke-width="3" stroke-dasharray="3 4" />
                <text x="0" y="-18" text-anchor="middle" font-size="9" font-weight="700" fill="#ef4444">高壓錶</text>
                <text x="-24" y="30" font-size="8" fill="var(--muted)">0</text>
                <text x="18" y="30" font-size="8" fill="#ef4444">30</text>
                <g style="transform:rotate(${hiAngle}deg);transition:transform 0.45s cubic-bezier(.22,1,.36,1);">
                  <line x1="0" y1="6" x2="0" y2="-34" stroke="#ef4444" stroke-width="3" stroke-linecap="round" />
                  <circle cx="0" cy="0" r="4.5" fill="var(--text)" />
                </g>
              </g>
              <text x="446" y="164" text-anchor="middle" font-size="11" font-weight="800" fill="#ef4444">${hiText}</text>

              <!-- Manifold Body & Hand Valves -->
              <rect x="312" y="182" width="152" height="26" rx="6" fill="#334155" />
              <!-- Lo Valve Wheel -->
              <circle cx="304" cy="195" r="13" fill="${s.loValve ? "#0284c7" : "#1e293b"}" stroke="#38bdf8" stroke-width="2.5" />
              <text x="304" y="199" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">${s.loValve ? "開" : "關"}</text>
              <text x="304" y="222" text-anchor="middle" font-size="10" font-weight="700" fill="#38bdf8">藍閥${s.loValve ? "(開)" : "(關)"}</text>

              <!-- Hi Valve Wheel -->
              <circle cx="472" cy="195" r="13" fill="${s.hiValve ? "#dc2626" : "#1e293b"}" stroke="#ef4444" stroke-width="2.5" />
              <text x="472" y="199" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">${s.hiValve ? "開" : "關"}</text>
              <text x="472" y="222" text-anchor="middle" font-size="10" font-weight="700" fill="#ef4444">紅閥${s.hiValve ? "(開)" : "(關)"}</text>

              <!-- 3 Colored Hoses (Blue -> Refrigerator, Yellow -> Right Equipment, Red -> High Side) -->
              <path d="M 332 208 Q 300 244 248 244" fill="none" stroke="#38bdf8" stroke-width="4.5" class="${(s.loValve && (s.vacPumpOn || s.n2Flow || s.loVal > 0)) ? "anim-flow" : ""}" />
              <path d="M 388 208 Q 388 262 526 242" fill="none" stroke="#eab308" stroke-width="4.5" class="${(s.vacPumpOn || s.n2Flow > 0 || s.hosePurged) ? "anim-flow-fast" : ""}" />
              <path d="M 444 208 Q 444 250 485 250" fill="none" stroke="#ef4444" stroke-width="4" opacity="0.7" />
              <text x="388" y="272" text-anchor="middle" font-size="10" font-weight="700" fill="#eab308">▲ 黃色公共軟管（接氮氣／真空泵／冷媒）</text>

              <!-- 3. Right Equipment Bay -->
              <rect x="524" y="18" width="212" height="268" rx="12" fill="var(--surface-2)" stroke="var(--border)" stroke-width="2" />
              <text x="630" y="38" text-anchor="middle" font-size="11" font-weight="800" fill="var(--primary)">${activeDeviceTitle}</text>

              <!-- N2 Cylinder -->
              <g opacity="${s.phase <= 2 ? "1" : "0.35"}">
                <rect x="540" y="58" width="44" height="110" rx="14" fill="#475569" stroke="${s.n2Flow > 0 || (s.phase === 2 && s.loVal >= 7.5) ? "#38bdf8" : "#94a3b8"}" stroke-width="2" />
                <text x="562" y="108" text-anchor="middle" font-size="11" font-weight="800" fill="#f8fafc">N₂</text>
                <text x="562" y="124" text-anchor="middle" font-size="9" fill="#bae6fd">乾燥氮氣</text>
                <text x="562" y="154" text-anchor="middle" font-size="9" font-weight="700" fill="#38bdf8">${s.n2Flow > 0 ? `${s.n2Flow} L/m` : ""}</text>
              </g>

              <!-- Oxy-Acetylene Cylinders / Torch Status -->
              <g opacity="${(s.phase === 1 || s.phase === 5) ? "1" : "0.35"}">
                <rect x="598" y="68" width="28" height="100" rx="9" fill="#991b1b" stroke="${s.c2h2Open ? "#f87171" : "#64748b"}" stroke-width="2" />
                <text x="612" y="120" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">乙炔</text>
                <rect x="632" y="68" width="28" height="100" rx="9" fill="#065f46" stroke="${s.o2Open ? "#34d399" : "#64748b"}" stroke-width="2" />
                <text x="646" y="120" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">氧氣</text>
              </g>

              <!-- R-134a Cylinder -->
              <g opacity="${s.phase === 4 ? "1" : "0.35"}">
                <rect x="674" y="64" width="48" height="104" rx="14" fill="#0284c7" stroke="#bae6fd" stroke-width="2" />
                <text x="698" y="112" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">R-134a</text>
                <text x="698" y="128" text-anchor="middle" font-size="9" fill="#e0f2fe">冷媒瓶</text>
              </g>

              <!-- Vacuum Pump -->
              <g opacity="${s.phase === 3 ? "1" : "0.4"}">
                <rect x="544" y="192" width="174" height="72" rx="10" fill="var(--surface)" stroke="${s.vacPumpOn ? "#22c55e" : "var(--border)"}" stroke-width="2.5" />
                <text x="631" y="218" text-anchor="middle" font-size="12" font-weight="800" fill="var(--text)">雙段式真空泵</text>
                <text x="631" y="238" text-anchor="middle" font-size="11" font-weight="700" fill="${s.vacPumpOn ? "#22c55e" : "var(--muted)"}">
                  ${s.vacPumpOn ? "🟢 抽氣運轉中 (排氣噗噗聲...)" : "⚪ 電源已關閉"}
                </text>
              </g>
            </svg>
          </div>

          <!-- Interactive Action Console for Current Phase -->
          <div class="sim-console">
            <div class="sim-toast ${s.toastType === "ok" ? "ok" : s.toastType === "err" ? "err" : s.toastType === "warn" ? "warn" : ""}">
              ${s.toastMsg}
            </div>

            ${renderPhaseControls()}

            ${allSixDone ? `
              <div class="callout" style="margin:4px 0 0;border-left-color:var(--success);">
                <strong style="color:var(--success);">🏆 恭喜完成丙一站全套 6 大設備實作！</strong>
                本次紀錄：重大缺點 <strong>${s.majors}</strong> 項｜一般缺點 <strong>${s.minors}</strong> 項。
                ${s.majors === 0 ? "零重大缺點完美過關！考場只要照這套肌肉記憶操作就穩拿證照！" : "提醒：考場只要有 1 項重大缺點即不及格，可點右上角「重設全站」挑戰 0 失誤通關！"}
              </div>
            ` : ""}
          </div>
        </div>
      `;

      bindEvents();
    }

    function renderPhaseControls() {
      if (s.phase === 0) {
        const done1 = s.pipeFlared && s.wetCloth && s.goggles === "shade" && s.gloves === "leather";
        return `
          <div style="font-size:13px;font-weight:700;">🔧 階段 1 操作台：銅管擴喇叭口與手控閥斷熱保護</div>
          <div class="sim-actions">
            <button type="button" class="ctrl-btn ${s.pipeFlared ? "on" : ""}" id="actFlare">
              ${s.pipeFlared ? "✓ 已套螺帽並擴好 1/4\" 喇叭口" : "1. 切管去毛邊＋套螺帽擴喇叭口"}
            </button>
            <button type="button" class="ctrl-btn ${s.wetCloth ? "on" : ""}" id="actWetCloth">
              ${s.wetCloth ? "✓ 手控閥已包覆濕布斷熱" : "2. 幫手控閥包覆濕布斷熱"}
            </button>
            ${done1 ? `<button type="button" class="btn primary" id="nextPhaseBtn">進入階段 2：充氮與火炬銲接 →</button>` : ""}
          </div>
        `;
      }

      if (s.phase === 1) {
        const torchFullyOff = !s.lit && !s.c2h2Open && !s.o2Open;
        const readyNext = s.brazed && torchFullyOff;
        return `
          <div style="font-size:13px;font-weight:700;">🔥 階段 2 操作台：充氮防氧化（3~5 L/min）與氧乙炔標準點熄火</div>
          <div class="sim-actions">
            <button type="button" class="ctrl-btn ${s.n2Flow === 4 ? "on" : ""}" id="actN2Std">
              💨 ${s.n2Flow === 4 ? "氮氣微流中 (4 L/min)" : "開氮氣微流 (4 L/min)"}
            </button>
            <button type="button" class="ctrl-btn" id="actN2High">💨 開氮氣 30 L/min (測試過大流量)</button>
            <span style="color:var(--muted);">｜火炬控制：</span>
            <button type="button" class="ctrl-btn ${s.c2h2Open ? "hot" : ""}" id="actC2H2">
              🔴 乙炔閥：${s.c2h2Open ? "已開啟 (點此關閉)" : "關閉 (點此開啟)"}
            </button>
            <button type="button" class="ctrl-btn ${s.lit ? "hot" : ""}" id="actSpark" ${s.lit ? "disabled" : ""}>
              🔥 點火器點火
            </button>
            <button type="button" class="ctrl-btn ${s.o2Open ? "on" : ""}" id="actO2">
              🟢 氧氣閥：${s.o2Open ? "已開啟 (點此關閉)" : "關閉 (點此開啟)"}
            </button>
            <button type="button" class="ctrl-btn ${s.brazed ? "on" : ""}" id="actBraze">
              👨‍🏭 ${s.brazed ? "✓ 銲接填縫完成" : "施作銅管銲接"}
            </button>
            ${readyNext ? `<button type="button" class="btn primary" id="nextPhaseBtn">進入階段 3：氮氣加壓探漏 →</button>` : ""}
          </div>
        `;
      }

      if (s.phase === 2) {
        const readyNext = s.reportedHoldStart && s.soapChecked && s.reportedHoldEnd && s.loVal === 0;
        return `
          <div style="font-size:13px;font-weight:700;">🫧 階段 3 操作台：乾燥氮氣 8 kgf/cm²G 氣密站壓與雙次報備</div>
          <div class="sim-actions">
            <button type="button" class="ctrl-btn ${(s.loValve && s.hiValve) ? "on" : ""}" id="actToggleManifold">
              🔵🔴 ${(s.loValve && s.hiValve) ? "高低壓錶閥：已全開" : "1. 打開複合錶高低壓手閥"}
            </button>
            <button type="button" class="ctrl-btn ${s.loVal >= 8 ? "on" : ""}" id="actPressN2">
              ⬆️ 2. 乾燥氮氣加壓至 8.0 kgf/cm²G
            </button>
            <button type="button" class="ctrl-btn" id="actPressO2Trap">❌ 改用氧氣加壓 (考場紅線體驗)</button>
            <button type="button" class="ctrl-btn report ${s.reportedHoldStart ? "on" : ""}" id="actRepHold1">
              ✋ 3. 舉手報備：開始站壓 3 分鐘
            </button>
            <button type="button" class="ctrl-btn ${s.soapChecked ? "on" : ""}" id="actSoap">
              🫧 4. 塗肥皂水檢漏＆站壓 3 分鐘
            </button>
            <button type="button" class="ctrl-btn report ${s.reportedHoldEnd ? "on" : ""}" id="actRepHold2">
              ✋ 5. 舉手報備：確認無漏氣並洩壓歸零
            </button>
            ${readyNext ? `<button type="button" class="btn primary" id="nextPhaseBtn">進入階段 4：抽真空與站空 →</button>` : ""}
          </div>
        `;
      }

      if (s.phase === 3) {
        const readyNext = s.vacReached && !s.loValve && !s.hiValve && !s.vacPumpOn && s.reportedVac;
        return `
          <div style="font-size:13px;font-weight:700;">🌀 階段 4 操作台：高低壓抽真空（≥ 74 cmHg）與「防倒吸」關機順序</div>
          <div class="sim-actions">
            <button type="button" class="ctrl-btn ${(s.loValve && s.hiValve) ? "on" : ""}" id="actVacValves">
              🔵🔴 高低壓錶閥：${(s.loValve && s.hiValve) ? "開啟中 (點此關閉錶閥)" : "已關閉 (點此開啟錶閥)"}
            </button>
            <button type="button" class="ctrl-btn ${s.vacPumpOn ? "on" : ""}" id="actVacPump">
              🔌 真空泵電源：${s.vacPumpOn ? "運轉抽氣中 (點此關泵)" : "已關閉 (點此啟動抽真空)"}
            </button>
            <button type="button" class="ctrl-btn report ${s.reportedVac ? "on" : ""}" id="actRepVac">
              ✋ 舉手報備：站空 3 分鐘真空度未回升 (-75 cmHg)
            </button>
            ${readyNext ? `<button type="button" class="btn primary" id="nextPhaseBtn">進入階段 5：換護具充填冷媒起機 →</button>` : ""}
          </div>
        `;
      }

      if (s.phase === 4) {
        const readyNext = s.compOn && s.freezerTemp <= -15 && s.reportedRun;
        return `
          <div style="font-size:13px;font-weight:700;">❄️ 階段 5 操作台：換冷媒護具、趕空氣破空、40 分鐘內送電起機降至 -15°C</div>
          <div class="sim-actions">
            <button type="button" class="ctrl-btn ${s.hosePurged ? "on" : ""}" id="actPurgeHose">
              💨 1. 接 R-134a 瓶並微開排掉黃管空氣
            </button>
            <button type="button" class="ctrl-btn ${s.compOn ? "on" : ""}" id="actStartComp">
              ⚡ 2. 靜態破空＋報備送電啟動壓縮機
            </button>
            <button type="button" class="ctrl-btn ${s.freezerTemp <= -15 ? "on" : ""}" id="actChargeStep">
              ➕ 3. 低壓側補充氣態冷媒（目前冷凍室 ${s.freezerTemp.toFixed(1)}°C）
            </button>
            <button type="button" class="ctrl-btn report ${s.reportedRun ? "on" : ""}" id="actRepRun">
              ✋ 4. 達 -15°C 以下！舉手報驗並填寫運轉紀錄表
            </button>
            ${readyNext ? `<button type="button" class="btn primary" id="nextPhaseBtn">進入階段 6：停機單鉗封管 →</button>` : ""}
          </div>
        `;
      }

      // Phase 5 (Stage 6: Pinch-off sealing)
      return `
        <div style="font-size:13px;font-weight:700;">🗜️ 階段 6 操作台：停機斷電、單支封管鉗夾管、封口銲接與最終檢漏</div>
        <div class="sim-actions">
          <button type="button" class="ctrl-btn ${!s.compOn ? "on" : ""}" id="actStopComp">
            ⏹️ 1. ${!s.compOn ? "✓ 已停機拔電" : "切斷壓縮機電源停機"}
          </button>
          <button type="button" class="ctrl-btn ${s.pinched ? "on" : ""}" id="actPinch1">
            🗜️ 2. ${s.pinched ? "✓ 已用 1 支封管鉗夾扁工藝管" : "用 1 支封管鉗夾扁工藝管"}
          </button>
          <button type="button" class="ctrl-btn" id="actPinch2Trap">❌ 同時夾 2 支封管鉗 (考場紅線體驗)</button>
          <button type="button" class="ctrl-btn ${s.sealedWeld ? "on" : ""}" id="actSealWeld">
            🔥 3. ${s.sealedWeld ? "✓ 已剪管封口銲接" : "換銲接護具並封口銲接"}
          </button>
          <button type="button" class="ctrl-btn ${s.finalLeakChecked ? "on" : ""}" id="actFinalSoap">
            🫧 4. ${s.finalLeakChecked ? "✓ 肥皂水確認封口無漏氣！" : "肥皂水檢漏確認封口不漏"}
          </button>
        </div>
      `;
    }

    function bindEvents() {
      container.querySelector("#s1ResetAll").addEventListener("click", () => {
        clearSimTimers();
        s = createInitialState();
        draw();
      });

      container.querySelectorAll("[data-goto-phase]").forEach(b => {
        b.addEventListener("click", () => jumpToPhase(Number(b.dataset.gotoPhase)));
      });

      // PPE toggles
      container.querySelector("#ppeHelmet").addEventListener("click", () => {
        s.helmetSuit = !s.helmetSuit;
        setToast(s.helmetSuit ? "ok" : "warn", s.helmetSuit ? "✓ 已穿戴安全帽、長袖工作服與安全鞋。" : "⚠ 注意：卸下安全帽或穿短袖在考場屬於重大缺點！");
        draw();
      });
      container.querySelectorAll("[data-goggles]").forEach(b => {
        b.addEventListener("click", () => {
          s.goggles = b.dataset.goggles;
          setToast("info", `已切換護目鏡為：${s.goggles === "shade" ? "🕶️ 濾光護目鏡（適用銲接／封管）" : "🥽 平光護目鏡（適用冷媒作業）"}`);
          draw();
        });
      });
      container.querySelectorAll("[data-gloves]").forEach(b => {
        b.addEventListener("click", () => {
          s.gloves = b.dataset.gloves;
          setToast("info", `已切換手套為：${s.gloves === "leather" ? "🧤 棉/皮手套（適用銲接／銅管加工）" : "🧊 防凍手套（適用冷媒充填防凍傷）"}`);
          draw();
        });
      });

      const nextBtn = container.querySelector("#nextPhaseBtn");
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          s.completedPhases[s.phase] = true;
          jumpToPhase(s.phase + 1);
        });
      }

      // Phase 0 actions
      const actFlare = container.querySelector("#actFlare");
      if (actFlare) {
        actFlare.addEventListener("click", () => {
          if (!checkWeldingPPE()) { draw(); return; }
          s.pipeFlared = true;
          setToast("ok", "✓ 已完成 1/4\" 銅管裁切、管口朝下去毛邊，並先套入喇叭螺帽再擴出平整喇叭口！（請看左側銅管接頭已裝上金色螺帽）");
          draw();
        });
      }
      const actWetCloth = container.querySelector("#actWetCloth");
      if (actWetCloth) {
        actWetCloth.addEventListener("click", () => {
          if (!checkWeldingPPE()) { draw(); return; }
          s.wetCloth = true;
          s.valveBurned = false;
          if (s.pipeFlared) s.completedPhases[0] = true;
          setToast("ok", "✓ 手控閥已包覆濕布斷熱！這樣等一下火炬高溫銲接才不會燒壞閥芯內部橡膠墊圈。");
          draw();
        });
      }

      // Phase 1 actions (Nitrogen + Torch + Braze)
      const actN2Std = container.querySelector("#actN2Std");
      if (actN2Std) {
        actN2Std.addEventListener("click", () => {
          s.n2Flow = s.n2Flow === 4 ? 0 : 4;
          setToast(s.n2Flow === 4 ? "ok" : "info", s.n2Flow === 4 ? "✓ 已開啟乾燥氮氣微流（4 L/min，符合 3~5 L/min 標準）！請看銅管內部出現藍色氮氣保護流，銲接時不會產生黑色氧化銅皮！" : "已關閉氮氣微流。");
          draw();
        });
      }
      const actN2High = container.querySelector("#actN2High");
      if (actN2High) {
        actN2High.addEventListener("click", () => {
          s.n2Flow = 30;
          flagDefect(false, "氮氣開到 30 L/min 流量過大！銲接時管內氣壓會把銀銲熔池吹破產生砂孔漏氣，請點左側切回「4 L/min」標準微流。");
          draw();
        });
      }
      const actC2H2 = container.querySelector("#actC2H2");
      if (actC2H2) {
        actC2H2.addEventListener("click", () => {
          if (!s.c2h2Open) {
            if (!checkWeldingPPE()) { draw(); return; }
            s.c2h2Open = true;
            setToast("info", "已微開🔴乙炔閥！接著請按「🔥 點火器點火」（記住口訣：點火先開乙炔！）。");
          } else {
            s.c2h2Open = false;
            if (s.lit) {
              s.lit = false;
              setToast("ok", "✓ 正確熄火第 1 步：已先關閉🔴乙炔閥切斷火源！現在請接著關閉🟢氧氣閥完成收火。");
            } else {
              setToast("info", "已關閉乙炔閥。");
            }
          }
          draw();
        });
      }
      const actSpark = container.querySelector("#actSpark");
      if (actSpark) {
        actSpark.addEventListener("click", () => {
          if (!checkWeldingPPE()) { draw(); return; }
          if (!s.c2h2Open && s.o2Open) {
            flagDefect(false, "只開氧氣點不著火！點火順序必須「先開乙炔 → 點火 → 再慢慢開氧氣調成中性焰」。");
            draw();
            return;
          }
          if (!s.c2h2Open) {
            setToast("warn", "請先打開「🔴 乙炔閥」再按點火器！");
            draw();
            return;
          }
          s.lit = true;
          setToast("ok", "🔥 點火成功！目前是紅黃色純乙炔焰，請接著打開「🟢 氧氣閥」調成 3100°C 藍色標準中性焰！");
          draw();
        });
      }
      const actO2 = container.querySelector("#actO2");
      if (actO2) {
        actO2.addEventListener("click", () => {
          if (!s.o2Open) {
            s.o2Open = true;
            if (s.lit && s.c2h2Open) {
              setToast("ok", "🔥 已開啟氧氣調出「標準藍色中性焰」！確認氮氣有開（4 L/min）即可按「👨‍🏭 施作銅管銲接」。");
            } else {
              setToast("warn", "提醒：還沒點燃乙炔就先開氧氣不符合標準點火程序喔！請先開乙炔點火。");
            }
          } else {
            if (s.lit && s.c2h2Open) {
              // 熄火順序錯誤：先關氧氣會回火！
              s.o2Open = false;
              s.lit = false;
              s.c2h2Open = false;
              flagDefect(false, "💥 啪！（回火爆鳴聲）熄火時嚴禁先關氧氣！標準安全順序是「先關🔴乙炔熄火 → 再關🟢氧氣」避免回火燒損銲炬！");
            } else {
              s.o2Open = false;
              if (s.brazed && !s.c2h2Open) {
                s.n2Flow = 0;
                s.completedPhases[1] = true;
                setToast("ok", "✓ 標準收火完成（先關乙炔、再關氧氣）且已停止充氮！可進入階段 3 加壓探漏！");
              } else {
                setToast("info", "已關閉氧氣閥。");
              }
            }
          }
          draw();
        });
      }
      const actBraze = container.querySelector("#actBraze");
      if (actBraze) {
        actBraze.addEventListener("click", () => {
          if (!checkWeldingPPE()) { draw(); return; }
          if (!(s.lit && s.c2h2Open && s.o2Open)) {
            setToast("warn", "請先點燃火炬並開啟氧氣調整為「標準中性焰」後再施作銲接！");
            draw();
            return;
          }
          if (s.n2Flow === 0) {
            s.oxidizedInside = true;
            flagDefect(true, "未開啟氮氣就進行銲接！管內已產生黑色氧化銅皮（考場未充氮銲接直接判定不及格）！請開啟氮氣 4 L/min 重銲一次。");
            draw();
            return;
          }
          if (s.n2Flow > 10) {
            flagDefect(false, "氮氣流量 30 L/min 太大把銲料吹出氣孔了！請切回「4 L/min」再銲一次。");
            draw();
            return;
          }
          if (!s.wetCloth) {
            s.valveBurned = true;
            flagDefect(true, "手控閥未包濕布斷熱就直接燒銲，閥芯膠墊已被高溫燒毀！");
            draw();
            return;
          }
          s.brazed = true;
          s.oxidizedInside = false;
          setToast("ok", "✓ 漂亮！充氮保護下磷銅銲條均勻填滿接縫！現在請依安全順序熄火：「先關🔴乙炔閥 → 再關🟢氧氣閥」即可過關！");
          draw();
        });
      }

      // Phase 2 actions (8 kgf/cm2 Nitrogen pressure test)
      const actToggleManifold = container.querySelector("#actToggleManifold");
      if (actToggleManifold) {
        actToggleManifold.addEventListener("click", () => {
          const next = !(s.loValve && s.hiValve);
          s.loValve = next;
          s.hiValve = next;
          setToast("info", next ? "✓ 已開啟複合錶藍色低壓閥與紅色高壓閥，高低壓管路連通。" : "已關閉複合錶高低壓手閥。");
          draw();
        });
      }
      const actPressN2 = container.querySelector("#actPressN2");
      if (actPressN2) {
        actPressN2.addEventListener("click", () => {
          if (!checkBasePPE()) { draw(); return; }
          if (!s.loValve && !s.hiValve) {
            setToast("warn", "複合錶手閥還是關著的！請先打開「高低壓手閥」氮氣才能灌進冰箱系統。");
            draw();
            return;
          }
          s.gaugeMode = "press";
          s.loVal = 8.0;
          s.hiVal = 8.0;
          s.loValve = false;
          s.hiValve = false;
          setToast("ok", "✓ 已用乾燥氮氣加壓至 8.0 kgf/cm²G（符合 8 kgf/cm²G ±10% 規範）並關閉錶閥保壓！請立刻按「✋ 舉手報備：開始站壓 3 分鐘」！");
          draw();
        });
      }
      const actPressO2Trap = container.querySelector("#actPressO2Trap");
      if (actPressO2Trap) {
        actPressO2Trap.addEventListener("click", () => {
          flagDefect(true, "💥 極度危險！嚴禁使用「氧氣」加壓探漏！高壓氧氣遇到壓縮機冷凍油會發生劇烈自燃爆炸，考場永遠只能用「乾燥氮氣 N₂」！");
          draw();
        });
      }
      const actRepHold1 = container.querySelector("#actRepHold1");
      if (actRepHold1) {
        actRepHold1.addEventListener("click", () => {
          if (s.loVal < 7.2) {
            setToast("warn", "請先加壓至 8.0 kgf/cm²G 後再向監評報備站壓！");
            draw();
            return;
          }
          s.reportedHoldStart = true;
          setToast("ok", "🗣️「報告監評，系統加壓 8.0 kgf/cm²G 完成，開始站壓 3 分鐘！」接著請塗抹肥皂水檢漏。");
          draw();
        });
      }
      const actSoap = container.querySelector("#actSoap");
      if (actSoap) {
        actSoap.addEventListener("click", () => {
          if (s.loVal < 7.2) {
            setToast("warn", "系統尚未加壓，塗肥皂水看不出氣泡喔！請先加壓至 8.0 kgf/cm²G。");
            draw();
            return;
          }
          if (!s.reportedHoldStart) {
            flagDefect(true, "未向監評報備開始站壓就自行計時！記得先按「舉手報備：開始站壓」。");
            draw();
            return;
          }
          s.soapChecked = true;
          setToast("ok", "🫧 已在銲口與喇叭口塗抹肥皂水並站壓滿 3 分鐘：無任何氣泡產生，指針穩穩維持在 8.0 kgf/cm²G！請再次舉手向監評報備確認無漏！");
          draw();
        });
      }
      const actRepHold2 = container.querySelector("#actRepHold2");
      if (actRepHold2) {
        actRepHold2.addEventListener("click", () => {
          if (!s.soapChecked) {
            setToast("warn", "請先完成塗肥皂水檢漏與 3 分鐘站壓確認後再報備洩壓！");
            draw();
            return;
          }
          s.reportedHoldEnd = true;
          s.loVal = 0;
          s.hiVal = 0;
          s.completedPhases[2] = true;
          setToast("ok", "🗣️「報告監評，站壓 3 分鐘無掉壓無洩漏，現在洩放氮氣歸零！」（雙錶已洩壓歸零，可進入階段 4 抽真空！）");
          draw();
        });
      }

      // Phase 3 actions (Vacuum & anti-backflow order)
      const actVacValves = container.querySelector("#actVacValves");
      if (actVacValves) {
        actVacValves.addEventListener("click", () => {
          const next = !(s.loValve && s.hiValve);
          s.loValve = next;
          s.hiValve = next;
          if (!next && s.vacPumpOn && s.vacReached) {
            setToast("ok", "✓ 滿分標準動作第 1 步：在真空泵還在抽氣時「先關閉複合錶高低壓手閥」鎖住 -75 cmHg 真空！現在可以放心關閉真空泵電源了！");
          } else {
            setToast("info", next ? "已打開高低壓錶閥，可啟動真空泵抽真空。" : "已關閉複合錶高低壓手閥。");
          }
          draw();
        });
      }
      const actVacPump = container.querySelector("#actVacPump");
      if (actVacPump) {
        actVacPump.addEventListener("click", () => {
          if (!s.vacPumpOn) {
            if (!(s.loValve && s.hiValve)) {
              setToast("warn", "請先打開「🔵🔴 高低壓錶閥」，真空泵才抽得到系統裡面的空氣喔！");
              draw();
              return;
            }
            s.vacPumpOn = true;
            s.gaugeMode = "vac";
            s.loVal = -35;
            s.hiVal = 0;
            setToast("info", "🟢 真空泵啟動抽氣中... 低壓錶指針正在往 -75 cmHg 下降！");
            draw();
            addTimer(setTimeout(() => {
              s.loVal = -75;
              s.vacReached = true;
              setToast("ok", "✓ 抽真空滿 3 分鐘，真空度已達 -75 cmHg（超過標準 74 cmHg）！【關鍵考點】現在要停機站空，請注意「關錶閥」跟「關真空泵」誰先誰後！");
              draw();
            }, 650));
          } else {
            // Turning OFF vacuum pump! Check if valves are STILL OPEN!
            if (s.loValve || s.hiValve) {
              s.vacPumpOn = false;
              s.loVal = -10;
              s.vacReached = false;
              flagDefect(true, "未先關閉複合錶手閥就直接關掉真空泵電源！大氣與真空泵油瞬間倒吸回冰箱管路（指針掉回 -10 cmHg）！請重新啟動真空泵，抽好後「先關錶閥、再關真空泵」！");
            } else {
              s.vacPumpOn = false;
              setToast("ok", "✓ 完美！先關錶閥再關真空泵，零空氣倒吸，真空度牢牢鎖在 -75 cmHg！請按「✋ 舉手報備站空 3 分鐘」！");
            }
            draw();
          }
        });
      }
      const actRepVac = container.querySelector("#actRepVac");
      if (actRepVac) {
        actRepVac.addEventListener("click", () => {
          if (!s.vacReached || s.vacPumpOn || s.loValve || s.hiValve) {
            setToast("warn", "請先抽真空達 -75 cmHg，並依「先關錶閥 → 再關真空泵」完成停泵保真空後再報備站空！");
            draw();
            return;
          }
          s.reportedVac = true;
          s.completedPhases[3] = true;
          setToast("ok", "🗣️「報告監評，站空 3 分鐘完畢，真空度維持 -75 cmHg 無回升！」可進入階段 5 充填冷媒！");
          draw();
        });
      }

      // Phase 4 actions (PPE switch + Purge + R-134a Charge to -15°C)
      const actPurgeHose = container.querySelector("#actPurgeHose");
      if (actPurgeHose) {
        actPurgeHose.addEventListener("click", () => {
          if (!checkRefrigPPE()) { draw(); return; }
          s.hosePurged = true;
          setToast("ok", "✓ 護具正確（平光鏡＋防凍手套）！已將黃色管改接 R-134a 鋼瓶並微開排掉黃管內殘留空氣（避免不凝結氣體進入系統）！");
          draw();
        });
      }
      const actStartComp = container.querySelector("#actStartComp");
      if (actStartComp) {
        actStartComp.addEventListener("click", () => {
          if (!checkRefrigPPE()) { draw(); return; }
          if (!s.hosePurged) {
            flagDefect(false, "換接冷媒鋼瓶後忘記先「黃色管排氣趕空氣」，空氣跑進系統會導致高壓偏高抖動！請先點第 1 步排氣。");
            draw();
            return;
          }
          s.compOn = true;
          s.gaugeMode = "press";
          s.loValve = true;
          s.loVal = 0.2;
          s.hiVal = 8.5;
          s.freezerTemp = 12.0;
          setToast("ok", "⚡ 已先由低壓側破空至正壓，並向監評報備送電啟動壓縮機（趕在 40 分鐘紅線內成功起機）！請點第 3 步分次補充氣態冷媒把冷凍室降到 -15°C 以下！");
          draw();
        });
      }
      const actChargeStep = container.querySelector("#actChargeStep");
      if (actChargeStep) {
        actChargeStep.addEventListener("click", () => {
          if (!checkRefrigPPE()) { draw(); return; }
          if (!s.compOn) {
            setToast("warn", "請先完成第 2 步破空與啟動壓縮機，再從低壓側慢慢補充氣態冷媒！");
            draw();
            return;
          }
          if (s.freezerTemp > -2) {
            s.freezerTemp = -6.5;
            s.loVal = 0.4;
            s.hiVal = 10.2;
            setToast("info", "❄️ 持續由低壓側補充氣態 R-134a... 蒸發器開始結霜，冷凍室降至 -6.5°C（再補一次即可達 -15°C 以下）！");
          } else {
            s.freezerTemp = -16.8;
            s.loVal = 0.5;
            s.hiVal = 11.2;
            s.loValve = false;
            setToast("ok", "❄️ 達標！低壓 0.5 kgf/cm²G、高壓 11.2 kgf/cm²G、運轉電流 1.1A，冷凍室溫度降至 -16.8°C（低於 -15°C 標準）！請舉手報驗數據！");
          }
          draw();
        });
      }
      const actRepRun = container.querySelector("#actRepRun");
      if (actRepRun) {
        actRepRun.addEventListener("click", () => {
          if (s.freezerTemp > -15) {
            setToast("warn", "冷凍室溫度還沒有降到 -15°C 以下喔！請再點第 3 步補充冷媒降溫。");
            draw();
            return;
          }
          s.reportedRun = true;
          s.completedPhases[4] = true;
          setToast("ok", "🗣️「報告監評，冰箱運轉正常，冷凍室達 -16.8°C，運轉數據填寫完畢請查驗！」接著進入最後一關：停機封管！");
          draw();
        });
      }

      // Phase 5 actions (Stop comp + Single pinch-off pliers + Weld seal + Soap test)
      const actStopComp = container.querySelector("#actStopComp");
      if (actStopComp) {
        actStopComp.addEventListener("click", () => {
          s.compOn = false;
          setToast("ok", "✓ 已先切斷冰箱電源停機！接著記得把上方護具換回「🕶️ 濾光護目鏡＋🧤 棉/皮手套」，再用 1 支封管鉗夾扁工藝管。");
          draw();
        });
      }
      const actPinch1 = container.querySelector("#actPinch1");
      if (actPinch1) {
        actPinch1.addEventListener("click", () => {
          if (s.compOn) {
            flagDefect(true, "壓縮機還在運轉中就直接夾扁封管！考規明定必須在「停機狀態」下封管！");
            draw();
            return;
          }
          s.pinched = true;
          setToast("ok", "✓ 已在停機狀態下使用「單支（1 支）封管鉗」確實夾扁壓縮機工藝管！現在請換好銲接護具進行封口銲接。");
          draw();
        });
      }
      const actPinch2Trap = container.querySelector("#actPinch2Trap");
      if (actPinch2Trap) {
        actPinch2Trap.addEventListener("click", () => {
          flagDefect(true, "考場紅線規定：封管作業「嚴禁同時使用 2 支封管鉗」！只能用 1 支封管鉗夾住後直接剪端封銲！");
          draw();
        });
      }
      const actSealWeld = container.querySelector("#actSealWeld");
      if (actSealWeld) {
        actSealWeld.addEventListener("click", () => {
          if (s.compOn) {
            flagDefect(true, "尚未停機不可封管銲接！");
            draw();
            return;
          }
          if (!s.pinched) {
            setToast("warn", "請先用 1 支封管鉗夾扁工藝管後再剪管封銲！");
            draw();
            return;
          }
          if (!checkWeldingPPE()) { draw(); return; }
          s.sealedWeld = true;
          setToast("ok", "✓ 護具切換正確！已完成工藝管尾端封口銀銲／磷銅銲（請看左下角壓縮機工藝管端點已封死），最後一步請塗肥皂水確認不漏！");
          draw();
        });
      }
      const actFinalSoap = container.querySelector("#actFinalSoap");
      if (actFinalSoap) {
        actFinalSoap.addEventListener("click", () => {
          if (!s.sealedWeld) {
            setToast("warn", "請先完成第 3 步封口銲接後再用肥皂水檢漏！");
            draw();
            return;
          }
          s.finalLeakChecked = true;
          s.completedPhases[5] = true;
          setToast("ok", "🎉 肥皂水檢測完全無氣泡洩漏！拆除封管鉗、整理工具復原場地，丙一站全套系統處理圓滿通關！");
          draw();
        });
      }
    }

    draw();
  }

  // =========================================================================
  // 【丙二站】分離式空調機配管擴口・彩色配線・抽真空開閥試機模擬器
  // =========================================================================
  function renderStation2(container) {
    clearSimTimers();

    const TERMS = [
      { id: "1", label: "1 (L 火線)", color: "#ef4444", yIn: 82 },
      { id: "2", label: "2 (N 中性)", color: "#38bdf8", yIn: 132 },
      { id: "3", label: "3 (S 信號)", color: "#f59e0b", yIn: 182 },
      { id: "G", label: "⏚ (G 接地)", color: "#22c55e", yIn: 232 }
    ];
    // 室外機端子故意打亂排列，訓練看清標號
    const OUT_TERMS = [
      { id: "3", label: "室外 3 (S 信號)", yOut: 82 },
      { id: "1", label: "室外 1 (L 火線)", yOut: 132 },
      { id: "G", label: "室外 ⏚ (G 接地)", yOut: 182 },
      { id: "2", label: "室外 2 (N 中性)", yOut: 232 }
    ];

    let s = {
      tab: 0, // 0: 配管擴口保溫, 1: 彩色端子配線, 2: 三通閥抽真空與開閥試機
      // Tab 0 state
      cutDone: false,
      reamedDown: false,
      nutOn: false,
      flared: false,
      forgotNutTrap: false,
      torquedTwoWrenches: false,
      insulatedAndDrained: false,
      // Tab 1 state
      lugCrimped: false,
      selectedIn: null,
      wires: {}, // { "1": "1", ... }
      // Tab 2 state
      vacDone: false,
      vacLocked: false,
      valve2WayOpen: false, // 細管二通閥
      valve3WayOpen: false, // 粗管三通閥
      capsOn: false,
      acRunning: false,
      toastType: "info",
      toastMsg: "【丙二站模擬台】共分 3 大實作關卡：先體驗「銅管擴喇叭口防呆（小心別忘記先套螺帽！）與保溫排水」，再接彩色控制線與開二/三通閥試機！"
    };

    function setToast(type, msg) {
      s.toastType = type;
      s.toastMsg = msg;
    }

    function isPipeStageDone() {
      return s.cutDone && s.reamedDown && s.nutOn && s.flared && s.torquedTwoWrenches && s.insulatedAndDrained;
    }

    function isWireStageDone() {
      return Object.keys(s.wires).length === 4 && TERMS.every(t => s.wires[t.id] === t.id) && s.lugCrimped;
    }

    function draw() {
      container.innerHTML = `
        <div class="sim-shell">
          <div class="sim-topbar">
            <div class="sim-stepper">
              <button type="button" class="sim-step-pill ${s.tab === 0 ? "active" : ""} ${isPipeStageDone() ? "done" : ""}" data-s2tab="0">
                ${isPipeStageDone() ? "✓ " : ""}1️⃣ 被覆銅管擴口・對鎖與保溫排水
              </button>
              <button type="button" class="sim-step-pill ${s.tab === 1 ? "active" : ""} ${isWireStageDone() ? "done" : ""}" data-s2tab="1">
                ${isWireStageDone() ? "✓ " : ""}2️⃣ 室內外機彩色端子台配線
              </button>
              <button type="button" class="sim-step-pill ${s.tab === 2 ? "active" : ""} ${s.acRunning ? "done" : ""}" data-s2tab="2">
                ${s.acRunning ? "✓ " : ""}3️⃣ 三通閥抽真空・六角開閥與送電試機
              </button>
            </div>
            <button type="button" class="btn sm" id="s2ResetAll">↺ 重設丙二站</button>
          </div>

          ${s.tab === 0 ? renderPipeBench() : s.tab === 1 ? renderWireBench() : renderValveRunBench()}

          <div class="sim-console">
            <div class="sim-toast ${s.toastType === "ok" ? "ok" : s.toastType === "err" ? "err" : s.toastType === "warn" ? "warn" : ""}">
              ${s.toastMsg}
            </div>
            ${s.tab === 0 ? renderPipeControls() : s.tab === 1 ? renderWireControls() : renderValveControls()}
          </div>
        </div>
      `;

      bindS2Events();
    }

    function renderPipeBench() {
      return `
        <div class="bench-canvas">
          <svg viewBox="0 0 740 250" style="width:100%;min-width:520px;height:auto;display:block;user-select:none;">
            <text x="20" y="26" font-size="12" font-weight="800" fill="var(--primary)">分離式銅管喇叭口加工、雙扳手對鎖與排水坡度剖面動畫</text>

            <!-- EPDM White/Black Insulation Sleeve -->
            ${s.insulatedAndDrained ? `
              <rect x="65" y="74" width="380" height="52" rx="10" fill="#334155" stroke="#94a3b8" stroke-width="2" />
              <text x="255" y="66" text-anchor="middle" font-size="11" font-weight="700" fill="#22c55e">✓ 保溫管＋PVC膠帶由下往上完整包覆（零裸銅防結露滴水）</text>
            ` : ""}

            <!-- Copper Pipe -->
            <rect x="70" y="89" width="280" height="22" rx="2" fill="#d97706" stroke="#92400e" stroke-width="1.5" />
            <text x="180" y="104" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">被覆銅管 (液管 2分 / 氣管 3分)</text>

            <!-- Cut / Burr visual -->
            ${!s.cutDone ? `
              <line x1="350" y1="84" x2="350" y2="116" stroke="#ef4444" stroke-width="3" stroke-dasharray="3 2" />
              <text x="350" y="76" text-anchor="middle" font-size="10" fill="#ef4444">待切管裁切</text>
            ` : (!s.reamedDown ? `
              <circle cx="350" cy="91" r="2.5" fill="#fbbf24" /><circle cx="350" cy="109" r="2.5" fill="#fbbf24" />
              <text x="350" y="76" text-anchor="middle" font-size="10" fill="#f59e0b">管口有毛邊待修</text>
            ` : "")}

            <!-- Falling shavings when reamed downward -->
            ${s.reamedDown && !s.flared ? `
              <g fill="#f59e0b">
                <circle cx="354" cy="128" r="2" /><circle cx="348" cy="138" r="1.8" /><circle cx="357" cy="145" r="2" />
              </g>
              <text x="354" y="162" text-anchor="middle" font-size="10" fill="#22c55e">✓ 管口朝下銅屑落外</text>
            ` : ""}

            <!-- Flare Nut (喇叭螺帽) -->
            ${s.nutOn ? `
              <g transform="translate(${s.torquedTwoWrenches ? "334" : "275"}, 80)" style="transition:transform 0.4s ease;">
                <rect x="0" y="0" width="32" height="40" rx="4" fill="#fbbf24" stroke="#92400e" stroke-width="2" />
                <line x1="6" y1="10" x2="26" y2="10" stroke="#92400e" stroke-width="1.5" />
                <line x1="6" y1="30" x2="26" y2="30" stroke="#92400e" stroke-width="1.5" />
              </g>
              <text x="${s.torquedTwoWrenches ? "350" : "291"}" y="136" text-anchor="middle" font-size="10" font-weight="700" fill="#fbbf24">喇叭螺帽</text>
            ` : ""}

            <!-- Flared Bell Mouth (喇叭口) -->
            ${s.flared ? `
              <polygon points="350,89 370,77 370,123 350,111" fill="#f59e0b" stroke="#92400e" stroke-width="1.5" />
            ` : ""}

            <!-- Forgot Nut Trap Graphic! -->
            ${s.forgotNutTrap ? `
              <g transform="translate(392, 80)">
                <rect x="0" y="0" width="30" height="40" rx="4" fill="#ef4444" opacity="0.85" />
                <text x="15" y="24" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">卡!</text>
              </g>
              <text x="407" y="138" text-anchor="middle" font-size="11" font-weight="800" fill="#ef4444">😱 螺帽忘記先套，被喇叭口擋住套不進去！</text>
            ` : ""}

            <!-- Outdoor Valve Union Thread -->
            <g transform="translate(${s.torquedTwoWrenches ? "366" : "440"}, 82)">
              <polygon points="0,18 14,6 48,6 48,30 14,30" fill="#b45309" stroke="#78350f" stroke-width="1.5" />
              <text x="28" y="22" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">閥接頭</text>
            </g>

            ${s.torquedTwoWrenches ? `
              <text x="372" y="54" text-anchor="middle" font-size="11" font-weight="800" fill="#22c55e">🔧🔧 雙活動扳手對鎖完成（閥體零扭傷）</text>
            ` : ""}

            <!-- Drain Hose Slope Test (Bottom) -->
            <line x1="70" y1="192" x2="670" y2="218" stroke="#64748b" stroke-width="12" stroke-linecap="round" />
            <line x1="70" y1="192" x2="670" y2="218" stroke="${s.insulatedAndDrained ? "#38bdf8" : "#1e293b"}" stroke-width="6" stroke-linecap="round" class="${s.insulatedAndDrained ? "anim-flow-fast" : ""}" />
            <text x="370" y="238" text-anchor="middle" font-size="11" font-weight="700" fill="${s.insulatedAndDrained ? "#38bdf8" : "var(--muted)"}">
              💧 冷凝水排水管（保持 ≥ 1/100 向下斜度，嚴禁 U 型積水倒流）${s.insulatedAndDrained ? "— 排水順暢 ✓" : ""}
            </text>
          </svg>
        </div>
      `;
    }

    function renderPipeControls() {
      return `
        <div class="sim-actions">
          <button type="button" class="ctrl-btn ${s.cutDone ? "on" : ""}" id="p2Cut">✂️ 1. 切管器旋轉切管 (每次進刀1/4圈)</button>
          <button type="button" class="ctrl-btn ${s.reamedDown ? "on" : ""}" id="p2ReamDown">🔻 2. 管口朝下去毛邊</button>
          <button type="button" class="ctrl-btn" id="p2ReamUpTrap">❌ 管口朝上去毛邊</button>
          <button type="button" class="ctrl-btn ${s.nutOn ? "on" : ""}" id="p2PutNut">🔩 3. 先套入喇叭螺帽</button>
          <button type="button" class="ctrl-btn ${s.flared && s.nutOn ? "on" : ""}" id="p2Flare">🔔 4. 擴管器擴喇叭口</button>
          ${s.forgotNutTrap ? `<button type="button" class="btn sm danger" id="p2ReCut">✂️ 切掉喇叭口重來</button>` : ""}
          <button type="button" class="ctrl-btn ${s.torquedTwoWrenches ? "on" : ""}" id="p2Torque">🔧 5. 雙扳手對鎖接頭</button>
          <button type="button" class="ctrl-btn ${s.insulatedAndDrained ? "on" : ""}" id="p2Insulate">🧱 6. 保溫包覆＋排水坡度測試</button>
          ${isPipeStageDone() ? `<button type="button" class="btn primary" id="p2GoWire">下一關：彩色端子台配線 →</button>` : ""}
        </div>
      `;
    }

    function renderWireBench() {
      // Build SVG Bezier wires
      const wirePaths = Object.entries(s.wires).map(([inId, outId]) => {
        const inT = TERMS.find(t => t.id === inId);
        const outT = OUT_TERMS.find(t => t.id === outId);
        if (!inT || !outT) return "";
        const ok = inId === outId;
        return `
          <g>
            <path d="M 225 ${inT.yIn} C 350 ${inT.yIn}, 390 ${outT.yOut}, 515 ${outT.yOut}" fill="none" stroke="${inT.color}" stroke-width="5.5" stroke-linecap="round" opacity="0.92" />
            ${s.lugCrimped ? `
              <circle cx="225" cy="${inT.yIn}" r="6" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.5" />
              <circle cx="515" cy="${outT.yOut}" r="6" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.5" />
            ` : ""}
            <text x="370" y="${(inT.yIn + outT.yOut) / 2 - 6}" text-anchor="middle" font-size="11" font-weight="800" fill="${ok ? "#22c55e" : "#ef4444"}">
              ${ok ? `✓ ${inId}↔${outId}` : `✗ 接錯 (${inId}→${outId})`}
            </text>
          </g>
        `;
      }).join("");

      return `
        <div class="bench-canvas">
          <svg viewBox="0 0 740 275" style="width:100%;min-width:520px;height:auto;display:block;user-select:none;">
            <text x="20" y="26" font-size="12" font-weight="800" fill="var(--primary)">室內外機控制電纜配線台（先點左側室內端子，再點右側對應編號的室外端子！）</text>

            <!-- Indoor Terminal Block -->
            <rect x="34" y="44" width="196" height="214" rx="10" fill="var(--surface-2)" stroke="var(--primary)" stroke-width="2" />
            <text x="132" y="63" text-anchor="middle" font-size="12" font-weight="800" fill="var(--primary)">室內機端子台</text>
            ${TERMS.map(t => {
              const isSel = s.selectedIn === t.id;
              const isWired = Boolean(s.wires[t.id]);
              return `
                <g class="svg-in-term" data-id="${t.id}" style="cursor:pointer;">
                  <rect x="48" y="${t.yIn - 16}" width="168" height="32" rx="7" fill="${isSel ? "rgba(56,189,248,0.25)" : "var(--surface)"}" stroke="${isSel ? "#38bdf8" : (isWired ? t.color : "var(--border)")}" stroke-width="2" />
                  <circle cx="64" cy="${t.yIn}" r="5" fill="${t.color}" />
                  <text x="78" y="${t.yIn + 4}" font-size="12" font-weight="700" fill="var(--text)">室內 ${t.label}</text>
                  <circle cx="202" cy="${t.yIn}" r="6" fill="#94a3b8" stroke="#1e293b" stroke-width="1.5" />
                </g>
              `;
            }).join("")}

            <!-- Outdoor Terminal Block (Shuffled!) -->
            <rect x="510" y="44" width="196" height="214" rx="10" fill="var(--surface-2)" stroke="#f59e0b" stroke-width="2" />
            <text x="608" y="63" text-anchor="middle" font-size="12" font-weight="800" fill="#f59e0b">室外機端子台（注意看標號！）</text>
            ${OUT_TERMS.map(t => `
              <g class="svg-out-term" data-id="${t.id}" style="cursor:pointer;">
                <rect x="524" y="${t.yOut - 16}" width="168" height="32" rx="7" fill="var(--surface)" stroke="var(--border)" stroke-width="2" />
                <circle cx="538" cy="${t.yOut}" r="6" fill="#94a3b8" stroke="#1e293b" stroke-width="1.5" />
                <text x="556" y="${t.yOut + 4}" font-size="12" font-weight="700" fill="var(--text)">${t.label}</text>
              </g>
            `).join("")}

            <!-- Rendered Colored Cables -->
            ${wirePaths}
          </svg>
        </div>
      `;
    }

    function renderWireControls() {
      return `
        <div class="sim-actions">
          <button type="button" class="ctrl-btn ${s.lugCrimped ? "on" : ""}" id="w2Crimp">
            🔌 ${s.lugCrimped ? "✓ 已壓接 Y/O 型絕緣端子頭" : "先幫電線壓接 Y/O 型端子頭（防露銅扣分）"}
          </button>
          <button type="button" class="ctrl-btn" id="w2Clear">🗑️ 拆線重接</button>
          ${isWireStageDone() ? `<button type="button" class="btn primary" id="w2GoValve">下一關：三通閥抽真空與開閥試機 →</button>` : ""}
        </div>
      `;
    }

    function renderValveRunBench() {
      return `
        <div class="bench-canvas">
          <svg viewBox="0 0 740 265" style="width:100%;min-width:540px;height:auto;display:block;user-select:none;">
            <!-- Indoor Wall Split Unit -->
            <rect x="24" y="26" width="230" height="84" rx="14" fill="var(--surface-2)" stroke="${s.acRunning ? "#38bdf8" : "var(--border)"}" stroke-width="2.5" />
            <text x="42" y="52" font-size="13" font-weight="800" fill="var(--text)">壁掛式室內機</text>
            <text x="42" y="72" font-size="11" font-weight="700" fill="${s.acRunning ? "#22c55e" : "var(--muted)"}">
              ${s.acRunning ? "🟢 冷氣運轉｜回風 28.5°C → 出風 18.0°C (溫差 10.5°C ✓)" : "⚪ 待機中"}
            </text>
            <line x1="40" y1="96" x2="236" y2="96" stroke="#64748b" stroke-width="3" />
            ${s.acRunning ? `
              <g stroke="#38bdf8" stroke-width="2.5" fill="none" class="cool-arrow">
                <path d="M 70 116 L 60 144 M 120 116 L 110 144 M 170 116 L 160 144 M 215 116 L 205 144" />
              </g>
              <text x="138" y="162" text-anchor="middle" font-size="12" font-weight="800" fill="#38bdf8">❄️ 強勁冷風吹出（出風溫差 8~12°C 合格！）</text>
            ` : ""}

            <!-- Piping connecting Indoor & Outdoor -->
            <!-- 2-way Liquid Fine Pipe -->
            <path d="M 254 55 L 430 55 L 430 112" fill="none" stroke="#f59e0b" stroke-width="4" class="${s.acRunning ? "anim-flow-fast" : ""}" />
            <text x="342" y="47" text-anchor="middle" font-size="10" font-weight="700" fill="#f59e0b">細管（液管）→ 接二通閥</text>
            <!-- 3-way Gas Coarse Pipe -->
            <path d="M 254 84 L 400 84 L 400 172" fill="none" stroke="#38bdf8" stroke-width="6.5" class="${(s.acRunning || (s.vacDone && !s.vacLocked)) ? "anim-flow" : ""}" />
            <text x="332" y="100" text-anchor="middle" font-size="10" font-weight="700" fill="#38bdf8">粗管（氣管）→ 接三通閥</text>

            <!-- Outdoor Unit -->
            <rect x="470" y="34" width="246" height="206" rx="12" fill="var(--surface-2)" stroke="var(--border)" stroke-width="2.5" />
            <text x="593" y="56" text-anchor="middle" font-size="13" font-weight="800" fill="var(--text)">室外機（內預存冷媒）</text>
            <!-- Outdoor Fan -->
            <circle cx="626" cy="142" r="54" fill="var(--surface)" stroke="#475569" stroke-width="2" />
            <g style="transform-origin:626px 142px;" class="${s.acRunning ? "rotor-spin" : ""}">
              <ellipse cx="626" cy="112" rx="12" ry="26" fill="#38bdf8" opacity="0.55" />
              <ellipse cx="626" cy="172" rx="12" ry="26" fill="#38bdf8" opacity="0.55" />
              <ellipse cx="596" cy="142" rx="26" ry="12" fill="#38bdf8" opacity="0.55" />
              <ellipse cx="656" cy="142" rx="26" ry="12" fill="#38bdf8" opacity="0.55" />
              <circle cx="626" cy="142" r="9" fill="#94a3b8" />
            </g>
            ${s.acRunning ? `<text x="626" y="218" text-anchor="middle" font-size="11" font-weight="800" fill="#22c55e">⚡ 運轉電流 3.9 A 正常</text>` : ""}

            <!-- 2-Way Valve (二通閥 - 細管) -->
            <rect x="422" y="102" width="48" height="28" rx="5" fill="${s.valve2WayOpen ? "#16a34a" : "#b91c1c"}" />
            <text x="446" y="120" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">二通閥:${s.valve2WayOpen ? "開" : "關"}</text>

            <!-- 3-Way Valve (三通閥 - 粗管 + 維修口) -->
            <rect x="392" y="162" width="78" height="32" rx="5" fill="${s.valve3WayOpen ? "#16a34a" : "#b91c1c"}" />
            <text x="431" y="182" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">三通閥:${s.valve3WayOpen ? "開" : "關"}</text>

            <!-- Service Port & Vacuum Gauge Hose -->
            <line x1="416" y1="194" x2="416" y2="232" stroke="#eab308" stroke-width="4" />
            <rect x="276" y="206" width="136" height="40" rx="8" fill="var(--surface)" stroke="#38bdf8" stroke-width="1.8" />
            <text x="344" y="224" text-anchor="middle" font-size="10" font-weight="700" fill="#38bdf8">
              三通閥維修口錶讀值
            </text>
            <text x="344" y="239" text-anchor="middle" font-size="11" font-weight="800" fill="#22c55e">
              ${s.acRunning ? "運轉低壓正常 ✓" : (s.valve2WayOpen ? "已破空正壓 ✓" : (s.vacDone ? "-76 cmHg (真空)" : "0 kgf/cm² (大氣)"))}
            </text>
          </svg>
        </div>
      `;
    }

    function renderValveControls() {
      return `
        <div class="sim-actions">
          <button type="button" class="ctrl-btn ${s.vacDone ? "on" : ""}" id="v2PullVac">
            🌀 1. 接三通閥維修口抽真空 (-76 cmHg)
          </button>
          <button type="button" class="ctrl-btn ${s.vacLocked ? "on" : ""}" id="v2StopVac">
            🔒 2. 先關錶閥 → 再關真空泵並站空確認
          </button>
          <button type="button" class="ctrl-btn ${s.valve2WayOpen ? "on" : ""}" id="v2Open2Way">
            ⬡ 3. 六角扳手：先微開破空→全開「二通閥(細管)」
          </button>
          <button type="button" class="ctrl-btn ${s.valve3WayOpen ? "on" : ""}" id="v2Open3Way">
            ⬡ 4. 六角扳手：全開「三通閥(粗管)」並鎖回閥帽
          </button>
          <button type="button" class="ctrl-btn ${s.acRunning ? "on" : ""}" id="v2RunAC">
            ⚡ 5. 送電啟動分離式冷氣試運轉！
          </button>
        </div>
      `;
    }

    function bindS2Events() {
      container.querySelectorAll("[data-s2tab]").forEach(b => {
        b.addEventListener("click", () => {
          s.tab = Number(b.dataset.s2tab);
          draw();
        });
      });

      container.querySelector("#s2ResetAll").addEventListener("click", () => {
        renderStation2(container);
      });

      // Tab 0 events
      const bind = (id, fn) => {
        const el = container.querySelector(id);
        if (el) el.addEventListener("click", fn);
      };

      bind("#p2Cut", () => {
        s.cutDone = true;
        setToast("ok", "✓ 已用切管器每次進刀 1/4 圈平整切斷銅管（進刀太猛會讓管口內縮變形喔）！接著請去毛邊。");
        draw();
      });
      bind("#p2ReamDown", () => {
        if (!s.cutDone) { setToast("warn", "請先用切管器切斷銅管！"); draw(); return; }
        s.reamedDown = true;
        setToast("ok", "✓ 標準動作！管口朝下使用絞刀去毛邊，銅屑全部掉在外面不會阻塞毛細管或膨脹閥！下一步千萬別忘記「先套入喇叭螺帽」！");
        draw();
      });
      bind("#p2ReamUpTrap", () => {
        setToast("err", "⚠️ 扣分地雷！管口朝上去毛邊會讓銅屑掉進銅管內部，運轉後會卡死膨脹閥或損傷壓縮機！請點「管口朝下去毛邊」。");
        draw();
      });
      bind("#p2PutNut", () => {
        if (!s.reamedDown) { setToast("warn", "請先完成切管與管口朝下去毛邊！"); draw(); return; }
        if (s.flared) {
          s.forgotNutTrap = true;
          setToast("err", "😱 來不及了！喇叭口已經擴開，喇叭螺帽從管口套不進去了（新手考場頭號慘劇）！請點「✂️ 切掉喇叭口重來」！");
          draw();
          return;
        }
        s.nutOn = true;
        s.forgotNutTrap = false;
        setToast("ok", "✓ 聰明！在擴口前已經先把「喇叭螺帽」方向對準套進銅管了！現在可以夾上擴管器擴喇叭口！");
        draw();
      });
      bind("#p2Flare", () => {
        if (!s.reamedDown) { setToast("warn", "請先完成切管與去毛邊！"); draw(); return; }
        s.flared = true;
        if (!s.nutOn) {
          s.forgotNutTrap = true;
          setToast("err", "😱 糟糕！你還沒套入「喇叭螺帽」就直接擴好喇叭口了！現在螺帽被喇叭口擋住完全套不進去（請看上方紅框卡住動畫），快點「✂️ 切掉喇叭口重來」體驗一次！");
        } else {
          setToast("ok", "✓ 喇叭口擴製圓整無裂痕、無偏心，而且螺帽已經在管上了！接著請用「雙活動扳手對鎖接頭」。");
        }
        draw();
      });
      bind("#p2ReCut", () => {
        s.flared = false;
        s.nutOn = false;
        s.forgotNutTrap = false;
        setToast("info", "已切掉重來！這次記得：先按「3. 先套入喇叭螺帽」→ 再按「4. 擴管器擴喇叭口」！");
        draw();
      });
      bind("#p2Torque", () => {
        if (!(s.nutOn && s.flared)) {
          setToast("warn", "請先「套入喇叭螺帽」並「擴好喇叭口」後再對鎖接頭！");
          draw();
          return;
        }
        s.torquedTwoWrenches = true;
        setToast("ok", "✓ 使用兩支扳手（一支固定閥體、一支順時針鎖緊喇叭螺帽）對鎖完成，完全不會扭斷銅管！");
        draw();
      });
      bind("#p2Insulate", () => {
        if (!s.torquedTwoWrenches) { setToast("warn", "請先完成喇叭口雙扳手對鎖！"); draw(); return; }
        s.insulatedAndDrained = true;
        setToast("ok", "✓ 完美！裸露銅管接頭已確實包覆保溫材（由下往上纏繞防水），且排水管維持 1/100 向下坡度順暢排水！可進入第 2 關配線！");
        draw();
      });
      bind("#p2GoWire", () => { s.tab = 1; setToast("info", "請先點下方「壓接 Y/O 型端子頭」，再依序將左側室內機 1、2、3、⏚ 接到右側對應標號的室外機端子！"); draw(); });

      // Tab 1 events (SVG terminal clicks)
      bind("#w2Crimp", () => {
        s.lugCrimped = !s.lugCrimped;
        setToast(s.lugCrimped ? "ok" : "warn", s.lugCrimped ? "✓ 導線末端已壓接合格 Y/O 型端子頭，不會露銅過長！" : "提醒：考場規定控制線須壓接端子，不可裸線直鎖喔！");
        draw();
      });
      bind("#w2Clear", () => {
        s.wires = {};
        s.selectedIn = null;
        setToast("info", "已拆除所有接線，請重新配接。");
        draw();
      });
      container.querySelectorAll(".svg-in-term").forEach(el => {
        el.addEventListener("click", () => {
          s.selectedIn = el.dataset.id;
          setToast("info", `已選取「室內機端子 ${s.selectedIn}」，請點選右側「室外機端子台」對應編號的端子！`);
          draw();
        });
      });
      container.querySelectorAll(".svg-out-term").forEach(el => {
        el.addEventListener("click", () => {
          if (!s.selectedIn) {
            setToast("warn", "請先點選左側「室內機端子台」的其中一個端子！");
            draw();
            return;
          }
          const outId = el.dataset.id;
          s.wires[s.selectedIn] = outId;
          const ok = s.selectedIn === outId;
          const prevIn = s.selectedIn;
          s.selectedIn = null;
          if (!ok) {
            setToast("err", `✗ 接反警告！你把「室內 ${prevIn}」接到了「室外 ${outId}」！必須 1對1、2對2、3對3、G對G，請重新點選室內 ${prevIn} 修正。`);
          } else if (Object.keys(s.wires).length === 4 && TERMS.every(t => s.wires[t.id] === t.id)) {
            setToast(s.lugCrimped ? "ok" : "warn", s.lugCrimped
              ? "🎉 4 條彩色控制線與接地線 100% 對號接妥且已壓接端子！請點「下一關」進行抽真空與開閥試機！"
              : "接線編號全對！但別忘了點一下左下角「壓接 Y/O 型端子頭」才符合滿分規範喔！");
          } else {
            setToast("ok", `✓ 室內 ${prevIn} ━━━ 室外 ${outId} 連接正確！`);
          }
          draw();
        });
      });
      bind("#w2GoValve", () => { s.tab = 2; setToast("info", "室外機已預存冷媒！請先從「三通閥維修口」抽室內機銅管的真空，站空後用六角扳手先開二通閥、再開三通閥！"); draw(); });

      // Tab 2 events
      bind("#v2PullVac", () => {
        if (s.valve2WayOpen || s.valve3WayOpen) {
          setToast("err", "⚠️ 室外機二/三通閥已經打開有冷媒正壓了，不能開真空泵抽冷媒！");
          draw();
          return;
        }
        s.vacDone = true;
        s.vacLocked = false;
        setToast("ok", "🌀 已將複合錶接在「三通閥（粗管）維修口」抽真空達 -76 cmHg，把室內機與連接銅管內的空氣與水氣抽乾了！");
        draw();
      });
      bind("#v2StopVac", () => {
        if (!s.vacDone) { setToast("warn", "請先執行第 1 步抽真空！"); draw(); return; }
        s.vacLocked = true;
        setToast("ok", "🔒 標準動作：先關複合錶手閥、再關真空泵電源！站空確認真空度維持 -76 cmHg 無洩漏！");
        draw();
      });
      bind("#v2Open2Way", () => {
        if (!s.vacLocked) {
          setToast("err", "🚨 還沒抽完真空並鎖閥站空就打開室外機閥門，管內空氣會混進冷媒系統（重大缺點）！請先完成 1、2 步抽真空。");
          draw();
          return;
        }
        s.valve2WayOpen = true;
        setToast("ok", "⬡ 已用內六角扳手先微開「二通閥（細管）」破空檢漏無誤後全開！接著請全開「三通閥（粗管）」。");
        draw();
      });
      bind("#v2Open3Way", () => {
        if (!s.valve2WayOpen) {
          setToast("warn", "標準開閥順序：請先用六角扳手開啟「二通閥（細管）」破空，再全開「三通閥（粗管）」！");
          draw();
          return;
        }
        s.valve3WayOpen = true;
        s.capsOn = true;
        setToast("ok", "⬡ 已全開「三通閥（粗管）」、拆錶並鎖緊所有閥帽與維修口護蓋防微漏！現在可以按「⚡ 送電試運轉」驗收冷氣了！");
        draw();
      });
      bind("#v2RunAC", () => {
        const wiresAllOk = Object.keys(s.wires).length === 4 && TERMS.every(t => s.wires[t.id] === t.id);
        if (Object.keys(s.wires).length > 0 && !wiresAllOk) {
          setToast("err", "⚡ 送電失敗！第 2 關的室內外機端子台有接錯線，通訊異常無法啟動壓縮機！請點上方「2️⃣ 端子台配線」修正！");
          draw();
          return;
        }
        if (!s.valve2WayOpen || !s.valve3WayOpen) {
          setToast("err", "🚨 慘了！室外機二通閥／三通閥還沒全開就送電開冷氣！低壓瞬間抽成負壓且完全不冷，快先打開二通閥與三通閥！");
          draw();
          return;
        }
        s.acRunning = true;
        setToast("ok", "🎉 丙二站試運轉大成功！室外機風扇與壓縮機平穩運轉（3.9A），室內機吹出 18.0°C 強勁冷風（進出風溫差 10.5°C 完美達標）！");
        draw();
      });
    }

    draw();
  }

  // =========================================================================
  // 【丙三站】電冰箱與窗型空調機「真・三用電錶／高阻計／鉤錶」探棒量測診斷台
  // =========================================================================
  function renderStation3(container) {
    clearSimTimers();

    const MACHINES = [
      {
        title: "第 1 台：單門電冰箱（插電箱內燈有亮，但壓縮機完全安靜不啟動）",
        type: "fridge",
        symptom: "插上 AC 110V 電源後，冷藏室照明燈有亮，溫控器已轉到「強冷」，但壓縮機完全沒聲音、電流為 0 A。",
        elbTrips: false,
        liveStatus: "箱內燈亮，壓縮機無聲不轉｜運轉電流：0.00 A｜高低壓平衡：5.2 / 5.2 kgf/cm²G",
        liveAmp: "0.00 A（無電流通過壓縮機迴路）",
        readings: {
          TH: { lcd: "OL (∞ Ω 開路!)", note: "溫控器 (TH) 轉強冷仍為 ∞ Ω 斷路！" },
          OLP: { lcd: "0.2 Ω (導通正常)", note: "過載保護器 (OLP) 0.2 Ω 導通正常" },
          CR: { lcd: "5.0 Ω (正常)", note: "壓縮機 C-R 運轉繞組 = 5.0 Ω" },
          CS: { lcd: "11.0 Ω (正常)", note: "壓縮機 C-S 啟動繞組 = 11.0 Ω" },
          SR: { lcd: "16.0 Ω (5+11 正常)", note: "壓縮機 S-R = 16.0 Ω (= C-R + C-S)" },
          START: { lcd: "22.5 Ω (PTC 正常)", note: "PTC 起動器常溫電阻 22.5 Ω 正常" },
          MEG: { lcd: "> 100 MΩ (絕緣良好)", note: "C 腳對金屬外殼絕緣 > 100 MΩ 無漏電" }
        },
        opts: ["壓縮機線圈燒毀斷路", "過載保護器 (OLP) 跳脫開路", "溫度開關（溫控器 TH）內部開路故障", "冷媒完全洩漏"],
        ans: 2,
        exp: "由三用電錶斷電歐姆量測可見：C-R(5Ω)、C-S(11Ω)、OLP(0.2Ω) 皆正常，唯獨「溫控器 TH」在強冷位置仍為 OL (∞ Ω 開路)，電源過不去壓縮機！"
      },
      {
        title: "第 2 台：單門電冰箱（插電嗡嗡響 5 秒，「咔嗒」一聲跳脫停機）",
        type: "fridge",
        symptom: "插電後壓縮機發出沉悶「嗡嗡」堵轉聲，約 5 秒聽到 OLP「咔嗒」一聲斷開，過幾分鐘冷卻後又重複嗡嗡→咔嗒。",
        elbTrips: false,
        liveStatus: "⚡ 壓縮機嗡嗡響 5 秒 → 瞬間電流飆至 7.5 A → 咔嗒跳脫變 0.0 A！",
        liveAmp: "7.50 A (堵轉大電流!) → 5 秒後 OLP 跳脫變 0.00 A",
        readings: {
          TH: { lcd: "0.1 Ω (導通正常)", note: "溫控器 (TH) 0.1 Ω 導通正常" },
          OLP: { lcd: "0.3 Ω (冷卻後導通)", note: "過載保護器 (OLP) 常溫導通（因過電流才保護跳脫）" },
          CR: { lcd: "5.2 Ω (正常)", note: "壓縮機 C-R = 5.2 Ω 正常" },
          CS: { lcd: "11.4 Ω (正常)", note: "壓縮機 C-S = 11.4 Ω 正常" },
          SR: { lcd: "16.6 Ω (正常)", note: "壓縮機 S-R = 16.6 Ω 正常" },
          START: { lcd: "OL (∞ Ω 碎裂斷路!)", note: "PTC 起動器兩端 ∞ Ω 開路（搖晃有陶瓷碎裂聲）！" },
          MEG: { lcd: "> 100 MΩ (絕緣良好)", note: "壓縮機對地絕緣 > 100 MΩ 正常" }
        },
        opts: ["溫控器故障", "PTC 起動繼電器斷路損壞（啟動繞組無法通電）", "毛細管冰塞", "電源插頭斷線"],
        ans: 1,
        exp: "壓縮機三腳電阻正常，但「PTC 起動器」量出 ∞ Ω 斷路，導致啟動繞組 (S) 無電流無法建立旋轉磁場，壓縮機卡住飆出 7.5A 大電流使 OLP 咔嗒跳脫！"
      },
      {
        title: "第 3 台：窗型空調機（送風正常，切「強冷」風扇有轉但壓縮機不啟動）",
        type: "windowAC",
        symptom: "開關切「送風」正常吹風；切到「強冷」時只有風扇吹室溫風，壓縮機低鳴不啟動、室外側無熱風。",
        elbTrips: false,
        liveStatus: "室內外風扇正常轉，壓縮機無法啟動｜鉤錶總電流瞬間偏高後壓縮機保護停機",
        liveAmp: "風扇 0.65 A 正常；壓縮機迴路啟動失敗跳脫",
        needCapDischarge: true,
        readings: {
          TH: { lcd: "0.1 Ω (溫控導通)", note: "溫控器與選擇開關強冷檔導通正常" },
          OLP: { lcd: "0.2 Ω (導通正常)", note: "壓縮機過載保護器 OLP 導通正常" },
          CR: { lcd: "2.4 Ω (正常)", note: "窗型壓縮機 C-R = 2.4 Ω 正常" },
          CS: { lcd: "5.6 Ω (正常)", note: "窗型壓縮機 C-S = 5.6 Ω 正常" },
          SR: { lcd: "8.0 Ω (正常)", note: "窗型壓縮機 S-R = 8.0 Ω 正常" },
          START: { lcd: "OL (∞ Ω 指針完全不擺動!)", note: "運轉電容器 (CAP) 放電後以歐姆檔量測完全無充放電反應（內部開路失效）！" },
          MEG: { lcd: "> 100 MΩ (絕緣良好)", note: "壓縮機對地絕緣 > 100 MΩ 正常" }
        },
        opts: ["風扇馬達燒毀", "壓縮機運轉電容器 (CAP) 開路失效", "選擇開關接觸不良", "空氣濾網太髒"],
        ans: 1,
        exp: "正常電容器放電後用歐姆檔量測，數值應先跳動充放電再回到 ∞；若完全不動維持 OL (∞ Ω) 代表電容器內部斷路失效，壓縮機失去啟動轉矩！"
      },
      {
        title: "第 4 台：窗型空調機（壓縮機與風扇都有運轉，但出風完全不冷！）",
        type: "windowAC",
        symptom: "送電切強冷後，聽得到壓縮機與風扇都在運轉，但進風 29°C、出風 28.5°C 完全不冷！",
        elbTrips: false,
        liveStatus: "壓縮機有運轉聲，但高壓錶 5.6 kgf/cm²G、低壓錶 5.1 kgf/cm²G（高低壓幾乎無壓差！）",
        liveAmp: "1.35 A（遠低於額定 4.2 A，呈現空轉輕載電流！）｜高壓 5.6 / 低壓 5.1 kgf/cm²G 無壓差",
        needCapDischarge: true,
        readings: {
          TH: { lcd: "0.1 Ω (正常)", note: "溫控器導通正常" },
          OLP: { lcd: "0.2 Ω (正常)", note: "OLP 導通正常" },
          CR: { lcd: "2.5 Ω (正常)", note: "壓縮機 C-R = 2.5 Ω 正常" },
          CS: { lcd: "5.5 Ω (正常)", note: "壓縮機 C-S = 5.5 Ω 正常" },
          SR: { lcd: "8.0 Ω (正常)", note: "壓縮機 S-R = 8.0 Ω 正常" },
          START: { lcd: "充放電正常 (35 μF)", note: "運轉電容器充放電與容量皆正常" },
          MEG: { lcd: "> 100 MΩ (絕緣良好)", note: "對地絕緣正常" }
        },
        opts: ["冷凝器散熱片太髒", "冷媒充填過多", "壓縮機內部閥片損壞（失壓／壓縮不良）", "溫控器斷路"],
        ans: 2,
        exp: "電氣迴路全數正常且壓縮機有轉，但送電量得「電流明顯偏低接近空載＋高低壓錶幾乎無壓差（高壓上不去、低壓下不來）」，正是典型的「壓縮機閥片破損失壓」！"
      },
      {
        title: "第 5 台：單門電冰箱（一插上電源，配電盤漏電斷路器 ELB 立刻跳脫！）",
        type: "fridge",
        symptom: "只要一插電送電，牆壁分電盤上的「漏電斷路器 (ELB)」就立刻啪一聲跳脫斷電！",
        elbTrips: true,
        liveStatus: "💥 啪！漏電斷路器 (ELB 30mA) 瞬間跳脫保護斷電！請拔插頭改用高阻計查漏電！",
        liveAmp: "ELB 已跳脫斷電 (0.00 A)，無法持續送電！",
        readings: {
          TH: { lcd: "0.1 Ω (正常)", note: "溫控器導通正常" },
          OLP: { lcd: "0.2 Ω (正常)", note: "OLP 導通正常" },
          CR: { lcd: "5.1 Ω (正常)", note: "C-R 繞組阻值 5.1 Ω" },
          CS: { lcd: "11.2 Ω (正常)", note: "C-S 繞組阻值 11.2 Ω" },
          SR: { lcd: "16.3 Ω (正常)", note: "S-R 繞組阻值 16.3 Ω" },
          START: { lcd: "21.0 Ω (正常)", note: "PTC 起動器正常" },
          MEG: { lcd: "0.00 MΩ (對地短路漏電!)", note: "⚡ 抓到了！壓縮機 C 腳與金屬外殼間絕緣電阻 = 0.00 MΩ（線圈破皮碰殼漏電）！" }
        },
        opts: ["壓縮機馬達線圈對地絕緣破壞（碰殼漏電）", "冷媒不足", "毛細管阻塞", "冰箱門磁條老化"],
        ans: 0,
        exp: "正常壓縮機端子對金屬機殼的高阻計絕緣電阻須 > 1 MΩ（通常 > 100 MΩ）；量出 0.00 MΩ 代表漆包線圈對外殼短路漏電，難怪一送電 ELB 就跳脫！"
      }
    ];

    // Probe coordinates on the 740x255 SVG schematic for animated Red & Black probes!
    const PROBE_COORDS = {
      IDLE: { rx: 640, ry: 55, bx: 675, by: 55, label: "探棒待機中（請點下方元件進行量測）" },
      TH: { rx: 148, ry: 74, bx: 232, by: 74, label: "溫控器 (TH) 兩端" },
      OLP: { rx: 274, ry: 74, bx: 356, by: 74, label: "過載保護器 (OLP) 兩端" },
      CR: { rx: 418, ry: 74, bx: 486, by: 108, label: "壓縮機 C 腳 ↔ R 腳" },
      CS: { rx: 418, ry: 74, bx: 486, by: 162, label: "壓縮機 C 腳 ↔ S 腳" },
      SR: { rx: 486, ry: 108, bx: 486, by: 162, label: "壓縮機 R 腳 ↔ S 腳" },
      START: { rx: 358, ry: 162, bx: 432, by: 162, label: "起動器 (PTC) ／ 運轉電容 (CAP) 兩端" },
      MEG: { rx: 418, ry: 74, bx: 534, by: 204, label: "壓縮機 C 腳 ↔ 金屬機殼接地 ⏚" },
      AMP: { rx: 112, ry: 74, bx: 112, by: 92, label: "鉤錶單獨夾 L 火線導線" }
    };

    let s = {
      idx: 0,
      pluggedIn: false, // 預設先拔插頭或讓使用者練習切斷電源！設 true 更能訓練「量歐姆前先拔插頭」！
      elbTripped: false,
      tool: "ohm", // "ohm" | "megger" | "clamp"
      capDischarged: false,
      probeKey: "IDLE",
      lcdMain: "---",
      lcdSub: "請先確認電源狀態，再點選電路元件量測",
      logs: [],
      pickedAns: null,
      solved: {},
      toastType: "info",
      toastMsg: "【丙三站實戰口訣】1. 先插電看現象與鉤錶電流 → 2. 務必「拔除電源插頭斷電」再用歐姆檔/高阻計量元件（帶電量電阻會燒錶！）"
    };

    function loadCase(i) {
      s.idx = i;
      s.pluggedIn = false;
      s.elbTripped = false;
      s.tool = "ohm";
      s.capDischarged = false;
      s.probeKey = "IDLE";
      s.lcdMain = "--- Ω";
      s.lcdSub = "目前已拔除插頭（斷電安全），可直接點元件量電阻，或插電觀察運轉現象";
      s.logs = [];
      s.pickedAns = null;
      setToast("info", `已載入【${MACHINES[i].title}】— 故障現象：${MACHINES[i].symptom}`);
    }

    function setToast(type, msg) {
      s.toastType = type;
      s.toastMsg = msg;
    }

    function probeComponent(key) {
      const m = MACHINES[s.idx];
      s.probeKey = key;

      if (key === "AMP") {
        s.tool = "clamp";
        if (!s.pluggedIn) {
          s.lcdMain = "0.00 A";
          s.lcdSub = "目前插頭未插電，請先點「🔌 插上電源送電」才能量運轉電流與高低壓！";
          setToast("warn", "量運轉電流與觀察高低壓必須在「🔌 插上電源送電」狀態下進行喔！");
          draw();
          return;
        }
        s.lcdMain = m.elbTrips ? "0.00 A (ELB跳脫)" : m.liveAmp.split("（")[0].split("｜")[0];
        s.lcdSub = m.liveStatus;
        s.logs.unshift(`🗜️ [送電鉤錶/壓力] ${m.liveAmp}`);
        setToast("ok", `送電觀察結果：${m.liveStatus}`);
        draw();
        return;
      }

      // Resistance (ohm) or Megger (MEG) MUST HAVE POWER UNPLUGGED!
      if (s.pluggedIn && !s.elbTripped) {
        s.lcdMain = "💥 ERR! 帶電禁量Ω!";
        s.lcdSub = "危險！請先點左上角「⚡ 拔除電源插頭」斷電！";
        setToast("err", "💥【考場重大缺點警告】電源還沒拔掉就拿三用電錶量電阻，110V/220V 電壓會直接把電錶燒毀！請先點「⚡ 拔除電源插頭（斷電）」！");
        draw();
        return;
      }

      if (key === "MEG") {
        s.tool = "megger";
      } else if (s.tool === "clamp" || s.tool === "megger") {
        s.tool = "ohm";
      }

      if (key === "START" && m.needCapDischarge && !s.capDischarged) {
        s.lcdMain = "⚡ 請先將電容放電!";
        s.lcdSub = "量測電容器前須先短路放電防殘餘高壓損壞電錶";
        setToast("warn", "⚠️ 考場細節提醒：窗型冷氣含有大容量運轉電容器，量測前請先按一下「⚡ 電容器兩腳短路放電」再量！");
        draw();
        return;
      }

      const res = m.readings[key];
      s.lcdMain = res.lcd;
      s.lcdSub = PROBE_COORDS[key].label;
      s.logs.unshift(`${key === "MEG" ? "⚡ [高阻計 500V]" : "📟 [斷電歐姆檔]"} ${res.note}`);
      const isAbnormal = res.lcd.includes("OL") || res.lcd.includes("0.00 MΩ");
      setToast(isAbnormal ? "warn" : "ok", `${isAbnormal ? "🎯 發現異常數據：" : "量測結果："}${res.note}`);
      draw();
    }

    function draw() {
      const m = MACHINES[s.idx];
      const pc = PROBE_COORDS[s.probeKey] || PROBE_COORDS.IDLE;
      const solvedCount = Object.keys(s.solved).length;

      container.innerHTML = `
        <div class="sim-shell">
          <!-- Machine Selector -->
          <div class="sim-topbar">
            <div class="sim-stepper">
              ${MACHINES.map((mc, i) => `
                <button type="button" class="sim-step-pill ${s.idx === i ? "active" : ""} ${s.solved[i] ? "done" : ""}" data-mcase="${i}">
                  ${s.solved[i] ? "✓ " : ""}機台 ${i + 1}（${mc.type === "fridge" ? "電冰箱" : "窗型冷氣"}）
                </button>
              `).join("")}
            </div>
            <span class="badge ${solvedCount === 5 ? "success" : "primary"}">已排故：${solvedCount} / 5 台</span>
          </div>

          <!-- Power Safety & Instrument Bar -->
          <div class="ppe-bar" style="justify-content:space-between;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong>電源開關：</strong>
              <button type="button" class="ctrl-btn ${s.pluggedIn && !s.elbTripped ? "hot" : "on"}" id="s3TogglePlug" style="padding:5px 11px;">
                ${s.pluggedIn
                  ? (s.elbTripped ? "💥 ELB 漏電跳脫已斷電（點此拔掉插頭）" : "🔌 已插電送電中（點此拔插頭斷電）")
                  : "⚡ 已拔除插頭・安全斷電中（點此插電送電測試）"}
              </button>
              ${m.needCapDischarge ? `
                <button type="button" class="ppe-chip ${s.capDischarged ? "ok" : ""}" id="s3DischargeCap">
                  ${s.capDischarged ? "✓ ⚡ 電容已放電" : "⚡ 電容器短路放電"}
                </button>
              ` : ""}
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <span style="color:var(--muted);">儀錶檔位：</span>
              <button type="button" class="ppe-chip ${s.tool === "ohm" ? "active" : ""}" data-s3tool="ohm">📟 三用電錶 (Ω)</button>
              <button type="button" class="ppe-chip ${s.tool === "megger" ? "active" : ""}" data-s3tool="megger">⚡ 高阻計 (500V MΩ)</button>
              <button type="button" class="ppe-chip ${s.tool === "clamp" ? "active" : ""}" data-s3tool="clamp">🗜️ 鉤錶 (A)＋高低壓</button>
            </div>
          </div>

          <!-- Symptom Banner & Digital Meter LCD -->
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;align-items:stretch;">
            <div class="sim-toast" style="margin:0;display:flex;flex-direction:column;justify-content:center;">
              <div style="font-weight:800;margin-bottom:2px;">🔍 ${m.title}</div>
              <div style="font-size:12px;color:var(--muted);"><strong>顧客報修現象：</strong>${m.symptom}</div>
            </div>
            <div class="meter-lcd">
              <div>
                <div style="font-size:10px;color:#94a3b8;font-weight:700;">
                  ${s.tool === "megger" ? "MEGGER 500V 絕緣高阻計" : s.tool === "clamp" ? "CLAMP 鉤錶電流 / 系統狀態" : "MULTIMETER 歐姆電阻檔"}
                </div>
                <div style="color:${s.lcdMain.includes("ERR") || s.lcdMain.includes("0.00 MΩ") || s.lcdMain.includes("OL") ? "#f87171" : "#38bdf8"};">${s.lcdMain}</div>
                <div style="font-size:10px;color:#cbd5e1;font-weight:500;">${s.lcdSub}</div>
              </div>
            </div>
          </div>

          <!-- Interactive Circuit Schematic SVG with Moving Test Probes -->
          <div class="bench-canvas">
            <svg viewBox="0 0 740 245" style="width:100%;min-width:540px;height:auto;display:block;user-select:none;">
              <text x="16" y="22" font-size="11" font-weight="800" fill="var(--primary)">
                點擊下方電路元件或按鈕，紅／黑測試探棒會自動移至接點量測：
              </text>

              <!-- Power Plug & ELB Breaker -->
              <rect x="18" y="54" width="76" height="44" rx="8" fill="var(--surface-2)" stroke="${s.elbTripped ? "#ef4444" : (s.pluggedIn ? "#f97316" : "#22c55e")}" stroke-width="2" />
              <text x="56" y="73" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)">AC 電源/ELB</text>
              <text x="56" y="89" text-anchor="middle" font-size="10" font-weight="800" fill="${s.elbTripped ? "#ef4444" : (s.pluggedIn ? "#fb923c" : "#22c55e")}">
                ${s.elbTripped ? "💥 漏電跳脫!" : (s.pluggedIn ? "⚡ 送電中" : "已拔插頭")}
              </text>

              <!-- Main L Line -->
              <line x1="94" y1="74" x2="148" y2="74" stroke="${s.pluggedIn && !s.elbTripped ? "#ef4444" : "#64748b"}" stroke-width="3" />

              <!-- Clamp Meter Ring on L wire -->
              <g class="svg-probe-hit" data-pkey="AMP" style="cursor:pointer;">
                <ellipse cx="116" cy="74" rx="9" ry="18" fill="none" stroke="${s.probeKey === "AMP" ? "#f59e0b" : "#475569"}" stroke-width="3" stroke-dasharray="3 2" />
                <text x="116" y="108" text-anchor="middle" font-size="9" font-weight="700" fill="#f59e0b">夾鉤錶(A)</text>
              </g>

              <!-- Thermostat (TH) -->
              <g class="svg-probe-hit" data-pkey="TH" style="cursor:pointer;">
                <rect x="148" y="50" width="84" height="48" rx="8" fill="var(--surface-2)" stroke="${s.probeKey === "TH" ? "#38bdf8" : "var(--border)"}" stroke-width="2" />
                <circle cx="158" cy="74" r="4" fill="#fbbf24" />
                <circle cx="222" cy="74" r="4" fill="#fbbf24" />
                <line x1="158" y1="74" x2="218" y2="62" stroke="#f59e0b" stroke-width="2.5" />
                <text x="190" y="91" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)">溫控器 TH</text>
              </g>

              <line x1="232" y1="74" x2="274" y2="74" stroke="#64748b" stroke-width="3" />

              <!-- Overload Protector (OLP) -->
              <g class="svg-probe-hit" data-pkey="OLP" style="cursor:pointer;">
                <rect x="274" y="50" width="82" height="48" rx="8" fill="var(--surface-2)" stroke="${s.probeKey === "OLP" ? "#38bdf8" : "var(--border)"}" stroke-width="2" />
                <circle cx="284" cy="74" r="4" fill="#fbbf24" />
                <circle cx="346" cy="74" r="4" fill="#fbbf24" />
                <path d="M 284 74 Q 300 60 315 74 Q 330 88 346 74" fill="none" stroke="#ef4444" stroke-width="2.2" />
                <text x="315" y="91" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)">過載 OLP</text>
              </g>

              <line x1="356" y1="74" x2="418" y2="74" stroke="#64748b" stroke-width="3" />

              <!-- Compressor (CM) with C, R, S pins -->
              <circle cx="468" cy="122" r="56" fill="var(--surface-2)" stroke="#38bdf8" stroke-width="2.5" />
              <text x="462" y="125" text-anchor="middle" font-size="12" font-weight="800" fill="var(--text)">壓縮機</text>
              <text x="462" y="140" text-anchor="middle" font-size="10" fill="var(--muted)">CM</text>

              <!-- Pin C -->
              <circle cx="418" cy="74" r="7" fill="#ef4444" stroke="#fff" stroke-width="1.5" />
              <text x="405" y="62" font-size="11" font-weight="800" fill="#ef4444">C (共同)</text>
              <!-- Pin R -->
              <circle cx="486" cy="108" r="7" fill="#38bdf8" stroke="#fff" stroke-width="1.5" />
              <text x="502" y="112" font-size="11" font-weight="800" fill="#38bdf8">R (運轉)</text>
              <!-- Pin S -->
              <circle cx="486" cy="162" r="7" fill="#f59e0b" stroke="#fff" stroke-width="1.5" />
              <text x="502" y="166" font-size="11" font-weight="800" fill="#f59e0b">S (啟動)</text>

              <!-- PTC Starter / Run Capacitor (START) -->
              <g class="svg-probe-hit" data-pkey="START" style="cursor:pointer;">
                <rect x="348" y="140" width="94" height="44" rx="8" fill="var(--surface-2)" stroke="${s.probeKey === "START" ? "#38bdf8" : "var(--border)"}" stroke-width="2" />
                <circle cx="358" cy="162" r="4" fill="#fbbf24" />
                <circle cx="432" cy="162" r="4" fill="#fbbf24" />
                <line x1="391" y1="150" x2="391" y2="174" stroke="#38bdf8" stroke-width="3" />
                <line x1="399" y1="150" x2="399" y2="174" stroke="#38bdf8" stroke-width="3" />
                <text x="395" y="198" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)">
                  ${m.type === "fridge" ? "PTC 起動器" : "運轉電容 CAP"}
                </text>
              </g>
              <line x1="432" y1="162" x2="479" y2="162" stroke="#64748b" stroke-width="2.5" />
              <line x1="486" y1="108" x2="570" y2="108" stroke="#38bdf8" stroke-width="2.5" />
              <line x1="348" y1="162" x2="310" y2="162" stroke="#38bdf8" stroke-width="2.5" />
              <path d="M 570 108 L 570 218 L 56 218 L 56 98" fill="none" stroke="#38bdf8" stroke-width="2.5" />
              <line x1="310" y1="162" x2="310" y2="218" stroke="#38bdf8" stroke-width="2.5" />
              <text x="200" y="212" font-size="10" fill="#38bdf8">N 中性線迴路</text>

              <!-- Chassis Ground (金屬外殼接地) -->
              <g class="svg-probe-hit" data-pkey="MEG" style="cursor:pointer;">
                <rect x="498" y="186" width="90" height="36" rx="7" fill="var(--surface-2)" stroke="${s.probeKey === "MEG" ? "#22c55e" : "#22c55e"}" stroke-dasharray="3 2" />
                <circle cx="534" cy="204" r="5" fill="#22c55e" />
                <text x="546" y="208" font-size="10" font-weight="800" fill="#22c55e">⏚ 機殼接地</text>
              </g>

              <!-- Animated Red & Black Test Probes! -->
              <g style="transform:translate(${pc.rx}px, ${pc.ry}px);transition:transform 0.35s cubic-bezier(.22,1,.36,1);pointer-events:none;">
                <line x1="0" y1="0" x2="-16" y2="-32" stroke="#ef4444" stroke-width="5" stroke-linecap="round" />
                <polygon points="0,0 -3,-10 -9,-7" fill="#cbd5e1" />
                <text x="-18" y="-36" text-anchor="middle" font-size="10" font-weight="900" fill="#ef4444">紅棒+</text>
              </g>
              <g style="transform:translate(${pc.bx}px, ${pc.by}px);transition:transform 0.35s cubic-bezier(.22,1,.36,1);pointer-events:none;">
                <line x1="0" y1="0" x2="16" y2="-32" stroke="#94a3b8" stroke-width="5" stroke-linecap="round" />
                <polygon points="0,0 9,-7 3,-10" fill="#cbd5e1" />
                <text x="18" y="-36" text-anchor="middle" font-size="10" font-weight="900" fill="#cbd5e1">黑棒-</text>
              </g>
            </svg>
          </div>

          <!-- Quick Probe Buttons & Feedback -->
          <div class="sim-console">
            <div class="sim-toast ${s.toastType === "ok" ? "ok" : s.toastType === "err" ? "err" : s.toastType === "warn" ? "warn" : ""}">
              ${s.toastMsg}
            </div>

            <div style="font-size:12px;font-weight:700;color:var(--muted);">👇 點擊要把探棒放到哪個位置量測：</div>
            <div class="sim-actions">
              <button type="button" class="ctrl-btn ${s.probeKey === "TH" ? "on" : ""}" data-probe="TH">📟 量溫控器 (TH)</button>
              <button type="button" class="ctrl-btn ${s.probeKey === "OLP" ? "on" : ""}" data-probe="OLP">📟 量過載保護 (OLP)</button>
              <button type="button" class="ctrl-btn ${s.probeKey === "CR" ? "on" : ""}" data-probe="CR">📟 量壓縮機 C–R</button>
              <button type="button" class="ctrl-btn ${s.probeKey === "CS" ? "on" : ""}" data-probe="CS">📟 量壓縮機 C–S</button>
              <button type="button" class="ctrl-btn ${s.probeKey === "SR" ? "on" : ""}" data-probe="SR">📟 量壓縮機 S–R</button>
              <button type="button" class="ctrl-btn ${s.probeKey === "START" ? "on" : ""}" data-probe="START">
                📟 量${m.type === "fridge" ? "PTC 起動器" : "運轉電容 CAP"}
              </button>
              <button type="button" class="ctrl-btn ${s.probeKey === "MEG" ? "on" : ""}" data-probe="MEG">⚡ 高阻計量 C↔機殼漏電</button>
              <button type="button" class="ctrl-btn ${s.probeKey === "AMP" ? "on" : ""}" data-probe="AMP">🗜️ 送電夾單線電流＆看高低壓</button>
              <button type="button" class="ctrl-btn" id="s3ClampBothTrap">❌ 鉤錶同時夾 L+N 兩條線</button>
            </div>

            ${s.logs.length ? `
              <div class="probe-log">
                ${s.logs.map(l => `<div>• ${l}</div>`).join("")}
              </div>
            ` : ""}

            <div style="border-top:1px solid var(--border);padding-top:10px;margin-top:4px;">
              <div style="font-size:13px;font-weight:800;margin-bottom:8px;">📝 根據上方探棒實測數據，請判定本機台的真正故障原因：</div>
              <div class="q-options">
                ${m.opts.map((opt, oi) => {
                  let cls = "q-opt s3-ans";
                  if (s.pickedAns !== null) {
                    if (oi === m.ans) cls += " correct";
                    else if (oi === s.pickedAns) cls += " wrong";
                  }
                  return `<button type="button" class="${cls}" data-ans="${oi}" ${s.pickedAns !== null ? "disabled" : ""}>${String.fromCharCode(65 + oi)}. ${opt}</button>`;
                }).join("")}
              </div>
              ${s.pickedAns !== null ? `
                <div class="callout ${s.pickedAns === m.ans ? "" : "warn"}" style="margin-top:10px;margin-bottom:0;">
                  <strong>${s.pickedAns === m.ans ? "🎉 診斷完全正確！" : "✗ 診斷有誤，請看解析："}</strong> ${m.exp}
                  ${s.idx < MACHINES.length - 1 ? `<div style="margin-top:8px;"><button type="button" class="btn sm primary" id="s3NextMachine">挑戰下一台故障機（機台 ${s.idx + 2}）→</button></div>` : ""}
                </div>
              ` : ""}
            </div>
          </div>
        </div>
      `;

      bindS3Events();
    }

    function bindS3Events() {
      const m = MACHINES[s.idx];

      container.querySelectorAll("[data-mcase]").forEach(b => {
        b.addEventListener("click", () => {
          loadCase(Number(b.dataset.mcase));
          draw();
        });
      });

      container.querySelector("#s3TogglePlug").addEventListener("click", () => {
        if (!s.pluggedIn) {
          s.pluggedIn = true;
          if (m.elbTrips) {
            s.elbTripped = true;
            s.lcdMain = "ELB 跳脫斷電!";
            s.lcdSub = "一送電漏電斷路器立刻跳開！代表有嚴重對地漏電";
            s.logs.unshift("💥 [送電測試] 一插電漏電斷路器 (ELB) 瞬間跳脫！");
            setToast("err", "💥 啪！一插上電源，配電盤的「漏電斷路器 (ELB)」立刻跳脫！這正是「對地短路漏電」的鐵證，請拔掉插頭，用「⚡ 高阻計量 C↔機殼漏電」驗證！");
          } else {
            s.elbTripped = false;
            setToast("warn", `🔌 已插電送電！現場觀察：${m.liveStatus}（提醒：現在帶電中，可點「夾單線電流＆看高低壓」，但千萬不可帶電量歐姆電阻！）`);
          }
        } else {
          s.pluggedIn = false;
          s.elbTripped = false;
          setToast("ok", "⚡ 已拔除電源插頭（斷電安全狀態）！現在可以安全使用「三用電錶歐姆檔 (Ω)」與「高阻計 (MΩ)」量測各元件了！");
        }
        draw();
      });

      const capBtn = container.querySelector("#s3DischargeCap");
      if (capBtn) {
        capBtn.addEventListener("click", () => {
          if (s.pluggedIn && !s.elbTripped) {
            setToast("err", "請先拔除電源插頭斷電後，再對電容器進行短路放電！");
            draw();
            return;
          }
          s.capDischarged = true;
          setToast("ok", "✓ 啪！（微火花）已將運轉電容器兩端短路放電完畢，現在用三用電錶量電容安全無虞！");
          draw();
        });
      }

      container.querySelectorAll("[data-s3tool]").forEach(b => {
        b.addEventListener("click", () => {
          s.tool = b.dataset.s3tool;
          if (s.tool === "clamp") {
            setToast("info", "已切換為「🗜️ 鉤錶＋高低壓觀察」，請確認插上電源後點選「送電夾單線電流＆看高低壓」。");
          } else if (s.tool === "megger") {
            setToast("info", "已切換為「⚡ 500V 高阻計 (Megger)」，請在斷電下點選「高阻計量 C↔機殼漏電」（大於 1 MΩ 為正常，0 MΩ 為漏電）。");
          } else {
            setToast("info", "已切換為「📟 三用電錶歐姆檔 (Ω)」，請務必在「已拔插頭斷電」狀態下點擊各元件量測電阻！");
          }
          draw();
        });
      });

      container.querySelectorAll("[data-probe]").forEach(b => {
        b.addEventListener("click", () => probeComponent(b.dataset.probe));
      });
      container.querySelectorAll(".svg-probe-hit").forEach(el => {
        el.addEventListener("click", () => probeComponent(el.dataset.pkey));
      });

      container.querySelector("#s3ClampBothTrap").addEventListener("click", () => {
        s.tool = "clamp";
        s.lcdMain = "0.00 A (雙線抵銷!)";
        s.lcdSub = "同時夾住 L 與 N 兩條線，來回電流磁場互相抵銷必為 0 A！";
        setToast("warn", "💡 經典必考題體驗：鉤錶如果同時夾住「電源線整條（內含 L+N 兩線）」，一進一出電流磁場抵銷永遠顯示 0.00 A！一定要「只夾單獨一條線」才量得到電流！");
        draw();
      });

      container.querySelectorAll(".s3-ans").forEach(b => {
        b.addEventListener("click", () => {
          const picked = Number(b.dataset.ans);
          s.pickedAns = picked;
          if (picked === m.ans) {
            s.solved[s.idx] = true;
          }
          draw();
        });
      });

      const nextM = container.querySelector("#s3NextMachine");
      if (nextM) {
        nextM.addEventListener("click", () => {
          loadCase(s.idx + 1);
          draw();
        });
      }
    }

    loadCase(0);
    draw();
  }

  return {
    renderStation1,
    renderStation2,
    renderStation3,
    clearSimTimers
  };
})();
