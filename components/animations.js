// 互動動畫模組與術科三站（丙一／丙二／丙三）實戰模擬器
window.HVACVisuals = (function () {
  let activeAnimFrame = null;

  function stopAnimations() {
    if (activeAnimFrame) {
      cancelAnimationFrame(activeAnimFrame);
      activeAnimFrame = null;
    }
    if (window.HVACPracticalSim && window.HVACPracticalSim.clearSimTimers) {
      window.HVACPracticalSim.clearSimTimers();
    }
  }

  // =========================================================================
  // 1. 冷凍循環四大元件互動動畫
  // =========================================================================
  function renderCycle(container) {
    stopAnimations();
    const STEPS = {
      all: { title: "冷凍循環全覽", badge: "點擊元件看詳細考點", desc: "冷媒依序流經「壓縮機 → 冷凝器 → 膨脹裝置 → 蒸發器」，在蒸發器吸熱降溫，在冷凝器向室外排熱。", tip: "上壓下膨分高低，冷排變液、蒸吸變氣。" },
      comp: { title: "1. 壓縮機（系統心臟）", badge: "低壓氣 → 高壓高溫氣", desc: "將低壓氣態冷媒壓縮成高壓高溫氣體，推動冷媒循環。", tip: "壓縮機只能吸氣體！吸進液態冷媒會發生「液壓縮」打壞閥片。" },
      cond: { title: "2. 冷凝器（室外機散熱）", badge: "高壓氣 → 高壓液（排熱）", desc: "將高壓高溫氣態冷媒的熱排至室外，凝結成高壓液態冷媒。", tip: "冷凝器太髒或室外風扇壞掉，會造成「高壓過高」跳機。" },
      exp: { title: "3. 膨脹裝置（毛細管／膨脹閥）", badge: "高壓液 → 低壓低溫霧狀液", desc: "利用細管節流降壓降溫，是系統高低壓的分界點。", tip: "電冰箱多用毛細管；系統有水分容易在這裡結冰造成「冰塞」。" },
      evap: { title: "4. 蒸發器（室內機製冷）", badge: "低壓液 → 低壓氣（吸熱）", desc: "低壓低溫液態冷媒吸收室內熱量蒸發成氣體，讓空間變冷。", tip: "蒸發器出口須保有適當「過熱度」，確保流回壓縮機的是純氣態。" }
    };

    container.innerHTML = `
      <div id="cycleWrap" class="svg-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn sm primary" data-step="all">全部循環</button>
            <button class="btn sm" data-step="comp">1.壓縮機</button>
            <button class="btn sm" data-step="cond">2.冷凝器</button>
            <button class="btn sm" data-step="exp">3.膨脹裝置</button>
            <button class="btn sm" data-step="evap">4.蒸發器</button>
          </div>
          <button id="cycleToggle" class="btn sm">暫停動畫</button>
        </div>

        <svg viewBox="0 0 640 255" style="width:100%;min-width:460px;height:auto;display:block;user-select:none;">
          <defs>
            <path id="cp-1" d="M 90 102 L 90 52 Q 90 42 100 42 L 220 42" fill="none" />
            <path id="cp-2" d="M 420 42 L 540 42 Q 550 42 550 52 L 550 105" fill="none" />
            <path id="cp-3" d="M 550 165 L 550 203 Q 550 213 540 213 L 420 213" fill="none" />
            <path id="cp-4" d="M 220 213 L 100 213 Q 90 213 90 203 L 90 168" fill="none" />
          </defs>
          <line x1="20" y1="135" x2="620" y2="135" stroke="var(--border)" stroke-width="1.5" stroke-dasharray="6 5" />
          <text x="155" y="126" font-size="12" font-weight="700" fill="#ef4444">▲ 高壓側（散熱區）</text>
          <text x="155" y="152" font-size="12" font-weight="700" fill="#38bdf8">▼ 低壓側（吸熱區）</text>

          <g stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.25">
            <use href="#cp-1" stroke="#ef4444" />
            <use href="#cp-2" stroke="#f59e0b" />
            <use href="#cp-3" stroke="#06b6d4" />
            <use href="#cp-4" stroke="#3b82f6" />
          </g>
          <g stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
            <use href="#cp-1" stroke="#ef4444" />
            <use href="#cp-2" stroke="#f59e0b" />
            <use href="#cp-3" stroke="#06b6d4" />
            <use href="#cp-4" stroke="#3b82f6" />
          </g>

          <text x="102" y="32" font-size="12" font-weight="700" fill="#ef4444">高壓高溫氣態</text>
          <text x="435" y="32" font-size="12" font-weight="700" fill="#f59e0b">高壓液態</text>
          <text x="430" y="234" font-size="12" font-weight="700" fill="#06b6d4">低壓低溫霧狀液</text>
          <text x="102" y="234" font-size="12" font-weight="700" fill="#3b82f6">低壓低溫氣態</text>

          <g id="cycleParticles"></g>

          <g class="cnode" data-step="comp" style="cursor:pointer">
            <circle cx="90" cy="135" r="34" fill="var(--surface)" stroke="#ef4444" stroke-width="2.5" />
            <g class="rotor-spin">
              <circle cx="90" cy="135" r="14" fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="6 4" />
              <line x1="90" y1="115" x2="90" y2="155" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round" />
              <line x1="70" y1="135" x2="110" y2="135" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" />
            </g>
            <circle cx="90" cy="135" r="4" fill="var(--text)" />
            <text x="90" y="186" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">1. 壓縮機</text>
          </g>

          <g class="cnode" data-step="cond" style="cursor:pointer">
            <rect x="220" y="18" width="200" height="48" rx="10" fill="var(--surface)" stroke="#f97316" stroke-width="2.5" />
            <path d="M 225 42 L 245 42 L 255 28 L 270 56 L 285 28 L 300 56 L 315 28 L 330 56 L 345 28 L 360 56 L 375 28 L 390 42 L 415 42" fill="none" stroke="#f97316" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
            <g class="heat-arrow" stroke="#ef4444" stroke-width="2" fill="none" stroke-linecap="round">
              <path d="M 265 14 L 265 3 M 261 7 L 265 3 L 269 7" />
              <path d="M 320 14 L 320 3 M 316 7 L 320 3 L 324 7" />
              <path d="M 375 14 L 375 3 M 371 7 L 375 3 L 379 7" />
            </g>
            <text x="320" y="83" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">2. 冷凝器（室外排熱）</text>
          </g>

          <g class="cnode" data-step="exp" style="cursor:pointer">
            <rect x="518" y="105" width="64" height="60" rx="10" fill="var(--surface)" stroke="#f59e0b" stroke-width="2.5" />
            <polygon points="538,116 562,116 550,135" fill="#f59e0b" opacity="0.85" />
            <polygon points="538,154 562,154 550,135" fill="#06b6d4" opacity="0.85" />
            <text x="550" y="183" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">3. 膨脹裝置</text>
          </g>

          <g class="cnode" data-step="evap" style="cursor:pointer">
            <rect x="220" y="189" width="200" height="48" rx="10" fill="var(--surface)" stroke="#06b6d4" stroke-width="2.5" />
            <path d="M 415 213 L 395 213 L 385 199 L 370 227 L 355 199 L 340 227 L 325 199 L 310 227 L 295 199 L 280 227 L 265 199 L 250 213 L 225 213" fill="none" stroke="#06b6d4" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
            <g class="cool-arrow" stroke="#38bdf8" stroke-width="2" fill="none" stroke-linecap="round">
              <path d="M 265 251 L 265 240 M 261 244 L 265 240 L 269 244" />
              <path d="M 320 251 L 320 240 M 316 244 L 320 240 L 324 244" />
              <path d="M 375 251 L 375 240 M 371 244 L 375 240 L 379 244" />
            </g>
            <text x="320" y="181" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">4. 蒸發器（室內吸熱）</text>
          </g>
        </svg>

        <div id="cycleInfo" class="callout" style="margin-top:10px;margin-bottom:0;">
          <strong>冷凍循環全覽</strong> <span class="badge primary">點擊元件看詳細考點</span><br/>
          <span>冷媒依序流經「壓縮機 → 冷凝器 → 膨脹裝置 → 蒸發器」，在蒸發器吸熱降溫，在冷凝器向室外排熱。</span><br/>
          <span style="color:var(--primary);font-weight:700;">丙級考點：</span>上壓下膨分高低，冷排變液、蒸吸變氣。
        </div>
      </div>
    `;

    const wrap = container.querySelector("#cycleWrap");
    const info = container.querySelector("#cycleInfo");
    const btns = container.querySelectorAll("[data-step]");
    const nodes = container.querySelectorAll(".cnode");
    const toggleBtn = container.querySelector("#cycleToggle");

    function selectStep(step) {
      const d = STEPS[step] || STEPS.all;
      info.innerHTML = `<strong>${d.title}</strong> <span class="badge primary">${d.badge}</span><br/><span>${d.desc}</span><br/><span style="color:var(--primary);font-weight:700;">丙級考點：</span>${d.tip}`;
      container.querySelectorAll("button[data-step]").forEach(b => {
        b.classList.toggle("primary", b.dataset.step === step);
      });
      nodes.forEach(n => {
        n.style.opacity = (step === "all" || n.dataset.step === step) ? "1" : "0.28";
      });
    }

    btns.forEach(el => el.addEventListener("click", () => selectStep(el.dataset.step)));

    const segs = [
      { id: "cp-1", color: "#ef4444", count: 4 },
      { id: "cp-2", color: "#f59e0b", count: 4 },
      { id: "cp-3", color: "#06b6d4", count: 4 },
      { id: "cp-4", color: "#3b82f6", count: 4 }
    ];
    const pGroup = container.querySelector("#cycleParticles");
    const particles = [];
    segs.forEach(seg => {
      const pEl = container.querySelector("#" + seg.id);
      const len = pEl.getTotalLength();
      for (let i = 0; i < seg.count; i++) {
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.setAttribute("r", "4.2");
        dot.setAttribute("fill", seg.color);
        pGroup.appendChild(dot);
        particles.push({ el: dot, path: pEl, len, offset: i / seg.count });
      }
    });

    let playing = true;
    let progress = 0;
    let last = performance.now();
    function tick(now) {
      const dt = (now - last) / 1000;
      last = now;
      if (playing) {
        progress = (progress + dt * 0.35) % 1;
        for (const p of particles) {
          const t = (p.offset + progress) % 1;
          const pt = p.path.getPointAtLength(t * p.len);
          p.el.setAttribute("cx", pt.x.toFixed(1));
          p.el.setAttribute("cy", pt.y.toFixed(1));
        }
      }
      activeAnimFrame = requestAnimationFrame(tick);
    }
    activeAnimFrame = requestAnimationFrame(tick);

    toggleBtn.addEventListener("click", () => {
      playing = !playing;
      toggleBtn.textContent = playing ? "暫停動畫" : "播放動畫";
      wrap.classList.toggle("paused", !playing);
    });
  }

  // =========================================================================
  // 2. 電氣與冷凍符號互動圖卡 ＋ C/S/R 繞組判別練習
  // =========================================================================
  function renderSymbols(container) {
    stopAnimations();
    const symbols = [
      { name: "壓縮機 (CM)", desc: "系統心臟，單相有 C/R/S 三接腳", svg: `<circle cx="30" cy="30" r="20" fill="none" stroke="var(--primary)" stroke-width="2.5"/><text x="30" y="35" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">CM</text>` },
      { name: "常開接點 (a / NO)", desc: "平時斷開，動作時閉合", svg: `<line x1="6" y1="32" x2="22" y2="32" stroke="var(--text)" stroke-width="2.5"/><line x1="22" y1="32" x2="40" y2="18" stroke="var(--primary)" stroke-width="2.5"/><line x1="38" y1="32" x2="54" y2="32" stroke="var(--text)" stroke-width="2.5"/>` },
      { name: "常閉接點 (b / NC)", desc: "平時導通，如過載保護器 OLP", svg: `<line x1="6" y1="32" x2="22" y2="32" stroke="var(--text)" stroke-width="2.5"/><line x1="22" y1="36" x2="40" y2="24" stroke="#ef4444" stroke-width="2.5"/><line x1="38" y1="22" x2="38" y2="32" stroke="var(--text)" stroke-width="2.5"/><line x1="38" y1="32" x2="54" y2="32" stroke="var(--text)" stroke-width="2.5"/>` },
      { name: "電容器 (CAP)", desc: "提供啟動相位差，量測前須放電", svg: `<line x1="6" y1="30" x2="25" y2="30" stroke="var(--text)" stroke-width="2.5"/><line x1="25" y1="14" x2="25" y2="46" stroke="var(--primary)" stroke-width="3"/><line x1="35" y1="14" x2="35" y2="46" stroke="var(--primary)" stroke-width="3"/><line x1="35" y1="30" x2="54" y2="30" stroke="var(--text)" stroke-width="2.5"/>` },
      { name: "溫控器 (TH)", desc: "達設定低溫時斷開壓縮機電源", svg: `<line x1="6" y1="32" x2="22" y2="32" stroke="var(--text)" stroke-width="2.5"/><line x1="22" y1="32" x2="42" y2="20" stroke="#f59e0b" stroke-width="2.5"/><line x1="38" y1="32" x2="54" y2="32" stroke="var(--text)" stroke-width="2.5"/><text x="30" y="52" text-anchor="middle" font-size="11" fill="var(--muted)">°C</text>` },
      { name: "膨脹閥 / 節流", desc: "高低壓分界點，降壓降溫", svg: `<polygon points="10,18 30,30 10,42" fill="none" stroke="#f59e0b" stroke-width="2.5"/><polygon points="50,18 30,30 50,42" fill="none" stroke="#06b6d4" stroke-width="2.5"/>` }
    ];

    container.innerHTML = `
      <div class="svg-box">
        <div style="font-weight:700;margin-bottom:10px;">常用冷凍與電氣符號互動卡</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;margin-bottom:14px;">
          ${symbols.map(s => `
            <div style="background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px;text-align:center;">
              <svg viewBox="0 0 60 60" style="width:54px;height:54px;margin:0 auto 4px;display:block;">${s.svg}</svg>
              <div style="font-size:13px;font-weight:700;">${s.name}</div>
              <div style="font-size:11px;color:var(--muted);margin-top:2px;">${s.desc}</div>
            </div>
          `).join("")}
        </div>
        <div class="callout" style="margin:0;">
          <strong>互動練習：單相壓縮機 C / R / S 判別</strong><br/>
          假設用三用電錶量得三接腳電阻：<strong>A-B = 5 Ω</strong>、<strong>A-C = 11 Ω</strong>、<strong>B-C = 16 Ω</strong>。<br/>
          <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span>請問哪一腳是共同端 (C)？</span>
            <button class="btn sm csr-btn" data-ans="A">A 腳</button>
            <button class="btn sm csr-btn" data-ans="B">B 腳</button>
            <button class="btn sm csr-btn" data-ans="C">C 腳</button>
            <span id="csrRes" style="font-weight:700;"></span>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll(".csr-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const res = container.querySelector("#csrRes");
        if (btn.dataset.ans === "A") {
          res.style.color = "var(--success)";
          res.textContent = "✓ 正確！B-C 最大 (16Ω = 5+11)，所以剩下的 A 就是共同端 C（B=R、C=S）！";
        } else {
          res.style.color = "var(--danger)";
          res.textContent = "✗ 再想一下：電阻最大的兩腳是 R 與 S，剩下的那腳才是共同端 C！";
        }
      });
    });
  }

  // =========================================================================
  // 3. 複合壓力錶（紅高藍低）互動模擬器
  // =========================================================================
  function renderGauges(container) {
    stopAnimations();
    const MODES = {
      normal: { label: "正常運轉 (R-134a 冰箱)", lowAngle: -25, highAngle: 15, lowText: "0.5 kgf/cm²G", highText: "11 kgf/cm²G", desc: "高低壓皆在正常範圍，蒸發器結霜均勻、冷凝器微溫排熱正常。" },
      vacuum: { label: "抽真空達標 (丙一站)", lowAngle: -115, highAngle: -90, lowText: "-75 cmHg (真空)", highText: "0 kgf/cm²G", desc: "丙一站抽真空須達 74 cmHg 以上，站空 3 分鐘指針不可回升！" },
      pressurize: { label: "氮氣加壓探漏 (丙一站)", lowAngle: 55, highAngle: -15, lowText: "8.0 kgf/cm²G", highText: "8.0 kgf/cm²G", desc: "使用乾燥氮氣加壓至 8 kgf/cm²G ±10%，站壓 3 分鐘並前後向監評報備。" },
      lowRef: { label: "冷媒不足 / 毛細管阻塞", lowAngle: -85, highAngle: -40, lowText: "負壓 / 偏低", highText: "偏低 (6 kgf/cm²G)", desc: "低壓掉到負壓或過低、運轉電流偏低、冰箱不冷。若阻塞點後方會結霜。" },
      highPress: { label: "高壓過高 (散熱不良/有空氣)", lowAngle: 10, highAngle: 85, lowText: "偏高", highText: "過高 (22 kgf/cm²G)", desc: "冷凝器太髒、室外風扇故障、冷媒過多或混入空氣（指針會劇烈抖動）。" }
    };

    container.innerHTML = `
      <div class="svg-box">
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
          ${Object.entries(MODES).map(([k, v], i) => `<button class="btn sm ${i === 0 ? "primary" : ""}" data-gmode="${k}">${v.label}</button>`).join("")}
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-width:480px;margin:0 auto;">
          <div style="text-align:center;">
            <svg viewBox="0 0 160 150" style="width:150px;height:140px;margin:0 auto;display:block;">
              <circle cx="80" cy="80" r="62" fill="var(--surface)" stroke="#38bdf8" stroke-width="5"/>
              <path d="M 35 110 A 52 52 0 1 1 125 110" fill="none" stroke="var(--border)" stroke-width="4" stroke-dasharray="4 6"/>
              <text x="80" y="54" text-anchor="middle" font-size="11" font-weight="700" fill="#38bdf8">低壓錶 (藍)</text>
              <g id="lowNeedle" style="transform-origin:80px 80px;transition:transform 0.5s ease;">
                <line x1="80" y1="80" x2="80" y2="30" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
                <circle cx="80" cy="80" r="6" fill="var(--text)"/>
              </g>
            </svg>
            <div id="lowVal" style="font-weight:700;font-size:13px;color:#38bdf8;">0.5 kgf/cm²G</div>
          </div>
          <div style="text-align:center;">
            <svg viewBox="0 0 160 150" style="width:150px;height:140px;margin:0 auto;display:block;">
              <circle cx="80" cy="80" r="62" fill="var(--surface)" stroke="#ef4444" stroke-width="5"/>
              <path d="M 35 110 A 52 52 0 1 1 125 110" fill="none" stroke="var(--border)" stroke-width="4" stroke-dasharray="4 6"/>
              <text x="80" y="54" text-anchor="middle" font-size="11" font-weight="700" fill="#ef4444">高壓錶 (紅)</text>
              <g id="highNeedle" style="transform-origin:80px 80px;transition:transform 0.5s ease;">
                <line x1="80" y1="80" x2="80" y2="30" stroke="#ef4444" stroke-width="3.5" stroke-linecap="round"/>
                <circle cx="80" cy="80" r="6" fill="var(--text)"/>
              </g>
            </svg>
            <div id="highVal" style="font-weight:700;font-size:13px;color:#ef4444;">11 kgf/cm²G</div>
          </div>
        </div>
        <div id="gaugeDesc" class="callout" style="margin-top:10px;margin-bottom:0;"></div>
      </div>
    `;

    function setMode(k) {
      const m = MODES[k];
      container.querySelectorAll("[data-gmode]").forEach(b => b.classList.toggle("primary", b.dataset.gmode === k));
      container.querySelector("#lowNeedle").style.transform = `rotate(${m.lowAngle}deg)`;
      container.querySelector("#highNeedle").style.transform = `rotate(${m.highAngle}deg)`;
      container.querySelector("#lowVal").textContent = m.lowText;
      container.querySelector("#highVal").textContent = m.highText;
      container.querySelector("#gaugeDesc").innerHTML = `<strong>${m.label}：</strong>${m.desc}`;
    }

    container.querySelectorAll("[data-gmode]").forEach(b => b.addEventListener("click", () => setMode(b.dataset.gmode)));
    setMode("normal");
  }

  // =========================================================================
  // 4~6. 術科三站（丙一／丙二／丙三）全真設備動畫互動模擬器（由 practical_sim.js 提供）
  // =========================================================================
  function renderStation1(container) {
    stopAnimations();
    return window.HVACPracticalSim.renderStation1(container);
  }

  function renderStation2(container) {
    stopAnimations();
    return window.HVACPracticalSim.renderStation2(container);
  }

  function renderStation3(container) {
    stopAnimations();
    return window.HVACPracticalSim.renderStation3(container);
  }

  function renderByKey(key, container) {
    if (key === "cycle") return renderCycle(container);
    if (key === "symbols") return renderSymbols(container);
    if (key === "gauges") return renderGauges(container);
    if (key === "station1") return renderStation1(container);
    if (key === "station2") return renderStation2(container);
    if (key === "station3") return renderStation3(container);
    return renderCycle(container);
  }

  return { renderByKey, renderCycle, renderSymbols, renderGauges, renderStation1, renderStation2, renderStation3, stopAnimations };
})();
