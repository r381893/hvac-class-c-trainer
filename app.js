(function () {
  const STORAGE_KEY = "hvac_class_c_trainer_v1";

  const defaultState = {
    completedDays: {},   // { "1": { score: 100, date: "..." } }
    mistakes: [],        // ["q01", ...]
    mockHistory: [],     // [{ mode, score, total, pct, date }]
    selectedDay: 1,
    theme: "dark"
  };

  let state = loadState();
  let currentView = "dashboard";

  // 30-min study timer state
  let timerSeconds = 30 * 60;
  let timerInterval = null;

  // Mock exam timer state
  let mockInterval = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      return { ...defaultState, ...JSON.parse(raw) };
    } catch {
      return { ...defaultState };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
    updateBadges();
  }

  function getQuestionById(id) {
    return window.EXAM_BANK.find(q => q.id === id);
  }

  function addMistake(qId) {
    if (!state.mistakes.includes(qId)) {
      state.mistakes.push(qId);
      saveState();
    }
  }

  function removeMistake(qId) {
    state.mistakes = state.mistakes.filter(id => id !== qId);
    saveState();
  }

  function getNextUncompletedDay() {
    for (let d = 1; d <= 56; d++) {
      if (!state.completedDays[String(d)]) return d;
    }
    return 56;
  }

  function updateBadges() {
    const doneCount = Object.keys(state.completedDays).length;
    document.getElementById("navProgBadge").textContent = `${doneCount}/56`;
    document.getElementById("navDayBadge").textContent = `Day ${state.selectedDay}`;
    const mBadge = document.getElementById("navMistakeBadge");
    mBadge.textContent = String(state.mistakes.length);
    mBadge.className = state.mistakes.length > 0 ? "badge danger" : "badge success";
  }

  // Theme
  function applyTheme() {
    document.body.classList.toggle("light", state.theme === "light");
    document.getElementById("themeToggle").textContent = state.theme === "light" ? "🌙 深色模式" : "☀️ 淺色模式";
  }

  document.getElementById("themeToggle").addEventListener("click", () => {
    state.theme = state.theme === "light" ? "dark" : "light";
    saveState();
    applyTheme();
  });

  // Export / Import Progress (JSON backup for cross-device sync)
  document.getElementById("exportProgressBtn").addEventListener("click", () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hvac-class-c-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  const importInput = document.getElementById("importFileInput");
  document.getElementById("importProgressBtn").addEventListener("click", () => {
    importInput.value = "";
    importInput.click();
  });

  importInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const imported = parsed.data ? parsed.data : parsed;
        if (!imported || typeof imported !== "object") throw new Error("格式錯誤");
        state = { ...defaultState, ...imported };
        saveState();
        applyTheme();
        navigate(currentView);
        alert("✓ 學習進度匯入成功！");
      } catch {
        alert("✗ 匯入失敗：請確認檔案為正確的 JSON 進度備份檔。");
      }
    };
    reader.readAsText(file);
  });

  // 30-min Timer
  function renderTimer() {
    const m = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
    const s = String(timerSeconds % 60).padStart(2, "0");
    document.getElementById("timerDisplay").textContent = `${m}:${s}`;
  }

  document.getElementById("timerToggle").addEventListener("click", () => {
    const btn = document.getElementById("timerToggle");
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
      btn.textContent = "繼續";
    } else {
      btn.textContent = "暫停";
      timerInterval = setInterval(() => {
        if (timerSeconds > 0) {
          timerSeconds--;
          renderTimer();
        } else {
          clearInterval(timerInterval);
          timerInterval = null;
          btn.textContent = "完成！";
          alert("🎉 今日 30 分鐘專注學習達標！記得完成隨堂小考打卡喔！");
        }
      }, 1000);
    }
  });

  document.getElementById("timerReset").addEventListener("click", () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    timerSeconds = 30 * 60;
    document.getElementById("timerToggle").textContent = "開始";
    renderTimer();
  });

  // Navigation
  function navigate(view, opts = {}) {
    if (mockInterval) {
      clearInterval(mockInterval);
      mockInterval = null;
    }
    window.HVACVisuals.stopAnimations();

    if (opts.day) {
      state.selectedDay = opts.day;
      saveState();
    }

    currentView = view;
    document.querySelectorAll("#sidebarNav .nav-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.view === view);
    });

    const titles = {
      dashboard: "📊 學習總覽與進度儀表板",
      lesson: `📖 Day ${state.selectedDay} 課程與隨堂小考`,
      schedule: "📅 56 天每日學習課表",
      animations: "🎬 冷凍空調互動動畫館",
      practical: "🔧 術科三站（丙一／丙二／丙三）實戰模擬器",
      mistakes: "📝 自動錯題本（考前歸零專區）",
      mock: "🏆 考前模擬總考試（學科 80 題）"
    };
    document.getElementById("viewTitle").textContent = titles[view] || "";

    const root = document.getElementById("viewRoot");
    if (view === "dashboard") renderDashboard(root);
    else if (view === "lesson") renderLesson(root, state.selectedDay);
    else if (view === "schedule") renderSchedule(root);
    else if (view === "animations") renderAnimationsHub(root);
    else if (view === "practical") renderPracticalHub(root, opts.station || "station1");
    else if (view === "mistakes") renderMistakes(root);
    else if (view === "mock") renderMockHub(root);
  }

  document.querySelectorAll("#sidebarNav .nav-btn").forEach(b => {
    b.addEventListener("click", () => navigate(b.dataset.view));
  });

  // =========================================================================
  // VIEW 1: Dashboard
  // =========================================================================
  function renderDashboard(root) {
    const doneCount = Object.keys(state.completedDays).length;
    const pct = Math.round((doneCount / 56) * 100);
    const nextDay = getNextUncompletedDay();
    const nextObj = window.CURRICULUM_DAYS.find(d => d.day === nextDay);
    const bestMock = state.mockHistory.length
      ? Math.max(...state.mockHistory.map(h => h.pct)) + "%"
      : "尚未作答";

    root.innerHTML = `
      <div class="grid-4">
        <div class="card">
          <div style="font-size:12px;color:var(--muted);">56 天完成進度</div>
          <div class="stat-value" style="color:var(--primary);">${doneCount} / 56</div>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div class="stat-sub">已完成 ${pct}%</div>
        </div>
        <div class="card">
          <div style="font-size:12px;color:var(--muted);">待清除錯題數</div>
          <div class="stat-value" style="color:${state.mistakes.length ? "var(--danger)" : "var(--success)"};">${state.mistakes.length}</div>
          <div class="stat-sub">${state.mistakes.length ? "建議週末前歸零" : "目前無錯題，很棒！"}</div>
        </div>
        <div class="card">
          <div style="font-size:12px;color:var(--muted);">模擬總考最高分</div>
          <div class="stat-value" style="color:var(--success);">${bestMock}</div>
          <div class="stat-sub">正式考試 60 分及格（目標 ≥ 85%）</div>
        </div>
        <div class="card">
          <div style="font-size:12px;color:var(--muted);">目前進度建議</div>
          <div class="stat-value">Day ${nextDay}</div>
          <div class="stat-sub">每日 30 分鐘：18 分學習＋8 分小考</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>🚀 繼續今日進度：Day ${nextDay}</h3>
          <p style="font-weight:700;margin:4px 0;">${nextObj.title}</p>
          <p style="font-size:13px;color:var(--muted);margin-top:4px;">${nextObj.summary}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
            <button class="btn primary" id="goToday">開始 Day ${nextDay} 課程與小考 →</button>
            <button class="btn" id="goMock">直接體驗模擬總考試</button>
          </div>
        </div>

        <div class="card">
          <h3>🔧 術科三站實戰快速入口</h3>
          <p style="font-size:13px;color:var(--muted);margin-top:0;">還沒去實體場地前，先用網頁模擬器把 SOP、報備點、接線與故障判讀練到 0 失誤！</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
            <button class="btn sm" data-st="station1">丙一站・電冰箱 SOP</button>
            <button class="btn sm" data-st="station2">丙二站・分離式配線</button>
            <button class="btn sm" data-st="station3">丙三站・故障診斷</button>
          </div>
        </div>
      </div>

      <div class="card" style="margin-top:16px;">
        <h3>📅 8 週學習藍圖</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;margin-top:10px;">
          ${window.CURRICULUM_WEEKS.map(w => {
            const wDays = window.CURRICULUM_DAYS.filter(d => d.week === w.week);
            const wDone = wDays.filter(d => state.completedDays[String(d.day)]).length;
            return `
              <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:12px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;">
                  <span style="color:var(--primary);font-weight:700;">${w.range}</span>
                  <span class="badge ${wDone === 7 ? "success" : ""}">${wDone}/7 天</span>
                </div>
                <div style="font-weight:700;font-size:13px;margin:4px 0;">${w.title}</div>
                <div style="font-size:12px;color:var(--muted);">${w.focus}</div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;

    root.querySelector("#goToday").addEventListener("click", () => navigate("lesson", { day: nextDay }));
    root.querySelector("#goMock").addEventListener("click", () => navigate("mock"));
    root.querySelectorAll("[data-st]").forEach(b => {
      b.addEventListener("click", () => navigate("practical", { station: b.dataset.st }));
    });
  }

  // =========================================================================
  // VIEW 2: Daily Lesson + Animation + Daily Quiz
  // =========================================================================
  function renderLesson(root, dayNum) {
    const day = window.CURRICULUM_DAYS.find(d => d.day === dayNum) || window.CURRICULUM_DAYS[0];
    const doneInfo = state.completedDays[String(day.day)];
    const questions = (day.quizIds || []).map(getQuestionById).filter(Boolean);

    root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="btn sm" id="prevDay" ${day.day <= 1 ? "disabled" : ""}>← 上一天</button>
          <span class="badge primary">第 ${day.week} 週</span>
          <span class="badge ${day.type === "總考" ? "danger" : day.type === "週考" ? "warning" : "success"}">${day.type}</span>
          ${doneInfo ? `<span class="badge success">✓ 已完成（${doneInfo.score} 分）</span>` : ""}
          <button class="btn sm" id="nextDay" ${day.day >= 56 ? "disabled" : ""}>下一天 →</button>
        </div>
        <button class="btn sm" id="backSched">回到 56 天課表</button>
      </div>

      <div class="lesson-layout">
        <!-- Left: Content + Interactive Animation -->
        <div class="card lesson-content">
          <h3 style="font-size:18px;margin-bottom:6px;">Day ${day.day}：${day.title}</h3>
          <p style="font-size:13px;color:var(--muted);margin-top:0;">${day.summary}</p>

          <div id="lessonAnimMount" style="margin:12px 0;"></div>

          <h4 style="margin:14px 0 6px;font-size:14px;">📌 今日必背重點（18 分鐘）</h4>
          <ul>
            ${day.keyPoints.map(p => `<li>${p}</li>`).join("")}
          </ul>
          <div class="callout">
            <strong>💡 考照口訣／提醒：</strong>${day.tip}
          </div>
        </div>

        <!-- Right: Daily Quiz -->
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 style="margin:0;">✍️ 今日隨堂小考（${questions.length} 題）</h3>
            <span class="badge">80 分過關打卡</span>
          </div>
          <div id="dailyQuizMount"></div>
        </div>
      </div>
    `;

    window.HVACVisuals.renderByKey(day.animation, root.querySelector("#lessonAnimMount"));

    root.querySelector("#prevDay").addEventListener("click", () => navigate("lesson", { day: Math.max(1, day.day - 1) }));
    root.querySelector("#nextDay").addEventListener("click", () => navigate("lesson", { day: Math.min(56, day.day + 1) }));
    root.querySelector("#backSched").addEventListener("click", () => navigate("schedule"));

    mountQuiz(root.querySelector("#dailyQuizMount"), questions, {
      onSubmit(scorePct) {
        const prev = state.completedDays[String(day.day)];
        state.completedDays[String(day.day)] = {
          score: prev ? Math.max(prev.score, scorePct) : scorePct,
          date: new Date().toLocaleDateString("zh-TW")
        };
        saveState();
      },
      footerExtra: day.day < 56 ? `<button class="btn primary" id="unlockNextBtn">前往 Day ${day.day + 1} →</button>` : ""
    });

    root.addEventListener("click", e => {
      if (e.target && e.target.id === "unlockNextBtn") {
        navigate("lesson", { day: day.day + 1 });
      }
    });
  }

  // Reusable Quiz Engine
  function mountQuiz(container, questions, options = {}) {
    const answers = {};
    let submitted = false;

    function draw() {
      let correctCount = 0;
      if (submitted) {
        questions.forEach((q, idx) => {
          if (answers[idx] === q.ans) correctCount++;
        });
      }
      const pct = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;

      container.innerHTML = `
        ${submitted ? `
          <div class="callout ${pct >= 80 ? "" : "warn"}" style="margin-top:0;">
            <strong>本次成績：${correctCount} / ${questions.length} 題（${pct} 分）</strong>
            ${pct >= 80 ? "🎉 恭喜過關！已自動記錄進度！" : "⚠ 錯題已自動收入「自動錯題本」，建議看詳解後再考一次！"}
          </div>
        ` : ""}

        ${questions.map((q, idx) => `
          <div class="q-item">
            <div class="q-stem">${idx + 1}. [${q.cat}] ${q.q}</div>
            <div class="q-options">
              ${q.opts.map((opt, oi) => {
                let cls = "q-opt";
                if (!submitted && answers[idx] === oi) cls += " selected";
                if (submitted) {
                  if (oi === q.ans) cls += " correct";
                  else if (answers[idx] === oi) cls += " wrong";
                }
                return `<button class="${cls}" data-qi="${idx}" data-oi="${oi}" ${submitted ? "disabled" : ""}>${String.fromCharCode(65 + oi)}. ${opt}</button>`;
              }).join("")}
            </div>
            ${submitted ? `<div class="q-exp"><strong>解析：</strong>${q.exp}</div>` : ""}
          </div>
        `).join("")}

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
          ${!submitted
            ? `<button class="btn primary" id="qSubmitBtn">交卷批改</button>`
            : `<button class="btn" id="qRetryBtn">重新作答</button>${options.footerExtra || ""}`}
        </div>
      `;

      container.querySelectorAll(".q-opt").forEach(btn => {
        btn.addEventListener("click", () => {
          answers[Number(btn.dataset.qi)] = Number(btn.dataset.oi);
          draw();
        });
      });

      const subBtn = container.querySelector("#qSubmitBtn");
      if (subBtn) {
        subBtn.addEventListener("click", () => {
          const answeredCount = Object.keys(answers).length;
          if (answeredCount < questions.length) {
            if (!confirm(`你還有 ${questions.length - answeredCount} 題未作答，確定要交卷嗎？`)) return;
          }
          submitted = true;
          let right = 0;
          questions.forEach((q, idx) => {
            if (answers[idx] === q.ans) {
              right++;
              if (options.clearMistakeOnCorrect) removeMistake(q.id);
            } else {
              addMistake(q.id);
            }
          });
          const finalPct = questions.length ? Math.round((right / questions.length) * 100) : 0;
          if (options.onSubmit) options.onSubmit(finalPct, right, questions.length);
          draw();
        });
      }

      const retryBtn = container.querySelector("#qRetryBtn");
      if (retryBtn) {
        retryBtn.addEventListener("click", () => {
          Object.keys(answers).forEach(k => delete answers[k]);
          submitted = false;
          draw();
        });
      }
    }
    draw();
  }

  // =========================================================================
  // VIEW 3: 56-Day Schedule
  // =========================================================================
  function renderSchedule(root) {
    root.innerHTML = window.CURRICULUM_WEEKS.map(w => {
      const days = window.CURRICULUM_DAYS.filter(d => d.week === w.week);
      const done = days.filter(d => state.completedDays[String(d.day)]).length;
      return `
        <div class="week-block">
          <div class="week-header">
            <div>
              <strong>${w.title}</strong>
              <span style="font-size:12px;color:var(--muted);margin-left:8px;">${w.focus}</span>
            </div>
            <span class="badge ${done === 7 ? "success" : "primary"}">${done} / 7 天完成</span>
          </div>
          <div class="day-grid">
            ${days.map(d => {
              const info = state.completedDays[String(d.day)];
              const isCur = d.day === state.selectedDay;
              return `
                <div class="day-card ${info ? "done" : ""} ${isCur ? "current" : ""}" data-day="${d.day}">
                  <div class="day-top">
                    <strong>Day ${d.day}</strong>
                    <span class="badge ${d.type === "總考" ? "danger" : d.type === "週考" ? "warning" : ""}">${d.type}</span>
                  </div>
                  <div class="day-title">${d.title}</div>
                  <div class="day-meta">${info ? `✓ 已過關（${info.score} 分）` : "點擊開始 30 分鐘學習與小考"}</div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }).join("");

    root.querySelectorAll(".day-card").forEach(card => {
      card.addEventListener("click", () => navigate("lesson", { day: Number(card.dataset.day) }));
    });
  }

  // =========================================================================
  // VIEW 4: Animations Hub
  // =========================================================================
  function renderAnimationsHub(root) {
    let active = "cycle";
    root.innerHTML = `
      <div class="tabs">
        <button class="tab-btn active" data-anim="cycle">❄️ 冷凍循環四大元件動畫</button>
        <button class="tab-btn" data-anim="symbols">⚡ 冷凍與電氣符號＋C/S/R 練習</button>
        <button class="tab-btn" data-anim="gauges">🎛️ 複合壓力錶（紅高藍低）互動模擬</button>
      </div>
      <div class="card" id="animHubMount"></div>
    `;

    function load(key) {
      active = key;
      root.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.anim === key));
      window.HVACVisuals.renderByKey(key, root.querySelector("#animHubMount"));
    }

    root.querySelectorAll(".tab-btn").forEach(b => b.addEventListener("click", () => load(b.dataset.anim)));
    load(active);
  }

  // =========================================================================
  // VIEW 5: Practical 3-Station Simulator
  // =========================================================================
  function renderPracticalHub(root, initialStation = "station1") {
    root.innerHTML = `
      <div class="tabs">
        <button class="tab-btn" data-st="station1">丙一站：電冰箱系統處理 SOP</button>
        <button class="tab-btn" data-st="station2">丙二站：分離式空調配線模擬</button>
        <button class="tab-btn" data-st="station3">丙三站：電冰箱/窗型故障診斷</button>
      </div>
      <div class="card" id="practicalMount"></div>
      <div class="card" style="margin-top:16px;">
        <h3>🚨 考場「重大缺點（直接不及格）」紅線總檢核表</h3>
        <ul style="font-size:13px;padding-left:20px;margin:6px 0 0;">
          <li><strong>服裝護具：</strong>全程安全帽、長袖長褲包鞋；銲接戴「濾光鏡＋棉/皮手套」，冷媒作業戴「平光鏡＋防凍手套」。</li>
          <li><strong>充氮銲接：</strong>丙一站必須開氮氣（3～5 L/min）並對手控閥濕布斷熱；點火先乙炔、熄火先關乙炔再關氧氣。</li>
          <li><strong>報備動作：</strong>加壓站壓前/後、抽真空站空前/後、送電起機前、運轉數據報驗前，皆須舉手向監評報備。</li>
          <li><strong>40 分鐘紅線：</strong>丙一站 40 分鐘內主機未正常啟動運轉，直接不及格。</li>
          <li><strong>封管規定：</strong>停機狀態下封管，不可同時使用 2 支封管鉗，且封後不可洩漏。</li>
        </ul>
      </div>
    `;

    function loadSt(st) {
      root.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.st === st));
      window.HVACVisuals.renderByKey(st, root.querySelector("#practicalMount"));
    }

    root.querySelectorAll(".tab-btn").forEach(b => b.addEventListener("click", () => loadSt(b.dataset.st)));
    loadSt(initialStation);
  }

  // =========================================================================
  // VIEW 6: Automatic Mistake Book
  // =========================================================================
  function renderMistakes(root) {
    const qs = state.mistakes.map(getQuestionById).filter(Boolean);
    if (qs.length === 0) {
      root.innerHTML = `
        <div class="card" style="text-align:center;padding:36px;">
          <h3>🎉 目前錯題本已完全歸零！</h3>
          <p style="color:var(--muted);font-size:14px;">你在每日小考或模擬總考答錯的題目，都會自動收錄在這裡方便考前重刷。</p>
          <button class="btn primary" id="goDailyFromMistake">繼續今日學習 →</button>
        </div>
      `;
      root.querySelector("#goDailyFromMistake").addEventListener("click", () => navigate("lesson", { day: getNextUncompletedDay() }));
      return;
    }

    root.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
          <div>
            <h3 style="margin:0;">待消除錯題（共 ${qs.length} 題）</h3>
            <span style="font-size:12px;color:var(--muted);">在這裡重做並答對的題目，會自動從錯題本移除！</span>
          </div>
          <button class="btn sm danger" id="clearAllMistakes">手動清空錯題本</button>
        </div>
        <div id="mistakeQuizMount"></div>
      </div>
    `;

    root.querySelector("#clearAllMistakes").addEventListener("click", () => {
      if (confirm("確定要清空所有錯題紀錄嗎？")) {
        state.mistakes = [];
        saveState();
        renderMistakes(root);
      }
    });

    mountQuiz(root.querySelector("#mistakeQuizMount"), qs, {
      clearMistakeOnCorrect: true,
      onSubmit() {
        updateBadges();
      }
    });
  }

  // =========================================================================
  // VIEW 7: Full Mock Exam (80 Questions / 100 Min + Modes)
  // =========================================================================
  function renderMockHub(root) {
    root.innerHTML = `
      <div class="grid-2" style="margin-bottom:16px;">
        <div class="card">
          <h3>🏆 選擇模擬總考試模式</h3>
          <p style="font-size:13px;color:var(--muted);margin-top:0;">比照勞動部「冷凍空調裝修丙級（00100）」學科單選題規格（60 分及格，建議考到 85 分以上最穩）。</p>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
            <button class="btn primary mock-start" data-mode="full80">🔥 全真模擬總考：80 題（限時 100 分鐘・全範圍）</button>
            <button class="btn mock-start" data-mode="half1">📘 上半場總考：第 1–40 題（限時 45 分鐘・項目 01–03）</button>
            <button class="btn mock-start" data-mode="half2">📗 下半場總考：第 41–80 題（限時 45 分鐘・項目 04–08＋共同）</button>
            <button class="btn mock-start" data-mode="sprint20">⚡ 每日隨機 20 題快考（限時 15 分鐘）</button>
          </div>
        </div>

        <div class="card">
          <h3>📈 歷次模擬總考成績紀錄</h3>
          ${state.mockHistory.length === 0
            ? `<p style="font-size:13px;color:var(--muted);">尚無總考紀錄，建議第 3 週結束與第 8 週總考週各考一次！</p>`
            : `<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
                ${state.mockHistory.slice(0, 8).map(h => `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:var(--surface-2);border-radius:8px;font-size:13px;">
                    <span><strong>${h.mode}</strong> <span style="color:var(--muted);font-size:11px;">(${h.date})</span></span>
                    <span class="badge ${h.pct >= 85 ? "success" : h.pct >= 60 ? "warning" : "danger"}">${h.score}/${h.total}（${h.pct} 分）</span>
                  </div>
                `).join("")}
              </div>`}
        </div>
      </div>
      <div id="mockExamMount"></div>
    `;

    root.querySelectorAll(".mock-start").forEach(btn => {
      btn.addEventListener("click", () => startMockExam(root.querySelector("#mockExamMount"), btn.dataset.mode));
    });
  }

  function startMockExam(container, mode) {
    if (mockInterval) {
      clearInterval(mockInterval);
      mockInterval = null;
    }

    let qs = [];
    let label = "";
    let limitSec = 0;

    if (mode === "full80") {
      qs = [...window.EXAM_BANK];
      label = "全真 80 題模擬總考";
      limitSec = 100 * 60;
    } else if (mode === "half1") {
      qs = window.EXAM_BANK.slice(0, 40);
      label = "上半場 40 題總考";
      limitSec = 45 * 60;
    } else if (mode === "half2") {
      qs = window.EXAM_BANK.slice(40, 80);
      label = "下半場 40 題總考";
      limitSec = 45 * 60;
    } else {
      qs = [...window.EXAM_BANK].sort(() => Math.random() - 0.5).slice(0, 20);
      label = "隨機 20 題快考";
      limitSec = 15 * 60;
    }

    container.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;position:sticky;top:0;background:var(--surface);padding:8px 0;border-bottom:1px solid var(--border);z-index:5;">
          <strong>${label}（共 ${qs.length} 題）</strong>
          <span class="badge warning" id="mockClock">剩餘時間：--:--</span>
        </div>
        <div id="mockQuizInner"></div>
      </div>
    `;

    const clockEl = container.querySelector("#mockClock");
    function drawClock() {
      const m = String(Math.floor(limitSec / 60)).padStart(2, "0");
      const s = String(limitSec % 60).padStart(2, "0");
      clockEl.textContent = `剩餘時間：${m}:${s}`;
    }
    drawClock();
    mockInterval = setInterval(() => {
      if (limitSec > 0) {
        limitSec--;
        drawClock();
      } else {
        clearInterval(mockInterval);
        mockInterval = null;
        clockEl.textContent = "時間到！請交卷";
      }
    }, 1000);

    mountQuiz(container.querySelector("#mockQuizInner"), qs, {
      onSubmit(pct, right, total) {
        if (mockInterval) {
          clearInterval(mockInterval);
          mockInterval = null;
        }
        state.mockHistory.unshift({
          mode: label,
          score: right,
          total,
          pct,
          date: new Date().toLocaleDateString("zh-TW")
        });
        saveState();
      }
    });

    container.scrollIntoView({ behavior: "smooth" });
  }

  // Init
  applyTheme();
  updateBadges();
  renderTimer();
  navigate("dashboard");
})();
