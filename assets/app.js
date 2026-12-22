(function () {
  const D = window.FOREST_DATA;
  if (!D) return;

  const SITES = D.meta.sites;
  const COLORS = {
    avail: "#2d6a4f",
    wait: "#d97706",
    total: "#64748b",
    weekend: "#1d4ed8",
    weekday: "#2d6a4f",
    sat: "#2563eb",
    sun: "#dc2626",
  };

  function fmt(n) {
    return Number(n).toLocaleString("ko-KR");
  }

  function pct(part, total) {
    if (!total) return "0.0%";
    return ((part / total) * 100).toFixed(1) + "%";
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderTriple(triple, highlightAvail) {
    if (!triple) return '<span class="cell-muted">—</span>';
    const [t, w, a] = triple;
    const availHtml =
      highlightAvail && a > 0
        ? `<span class="triple-avail">${fmt(a)}</span>`
        : `${fmt(a)}`;
    const waitHtml = w > 0 ? `<span class="triple-wait">${fmt(w)}</span>` : `${fmt(w)}`;
    return `${fmt(t)} / ${waitHtml} / ${availHtml}`;
  }

  function dowClass(dow) {
    if (dow === "토") return "dow-sat";
    if (dow === "일") return "dow-sun";
    return "";
  }

  function sumDaily(rows, key) {
    return rows.reduce(
      (acc, r) => {
        const v = r[key];
        if (v) {
          acc[0] += v[0];
          acc[1] += v[1];
          acc[2] += v[2];
        }
        return acc;
      },
      [0, 0, 0]
    );
  }

  function renderHeader(activePage) {
    const el = document.getElementById("site-header");
    if (!el) return;
    const items = [
      { id: "home", href: "index.html", label: "홈" },
      { id: "weekend", href: "weekend.html", label: "주말 리포트" },
      { id: "all", href: "all-dates.html", label: "평일 포함 리포트" },
      { id: "christmas", href: "christmas.html", label: "크리스마스(12/25·26)" },
      { id: "logs", href: "log_viewer.html", label: "실시간 로그" },
    ];
    el.className = "site-header";
    el.innerHTML = `
      <div class="header-inner">
        <a class="brand" href="index.html">
          <span class="brand-mark" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2L5 12h4l-3 7h12l-3-7h4L12 2z"></path>
              <line x1="12" y1="19" x2="12" y2="22"></line>
            </svg>
          </span>
          <span>휴양림 예약 분석</span>
        </a>
        <nav class="nav" aria-label="주요 메뉴">
          ${items
            .map(
              (it) =>
                `<a href="${it.href}" class="${activePage === it.id ? "active" : ""}">${it.label}</a>`
            )
            .join("")}
        </nav>
      </div>
    `;
  }

  function renderFooter() {
    const el = document.getElementById("site-footer");
    if (!el) return;
    el.className = "site-footer";
    el.innerHTML = `
      <div class="footer-inner">
        <div>
          <strong>휴양림 3곳 예약 변경 분석</strong> · ${D.meta.asOf} 집계 · ${D.meta.timezone} · ${D.meta.period}
        </div>
        <div class="footer-links">
          <a href="reports/2026-12-22-all-dates.md" target="_blank" rel="noopener">전체 마크다운 원본</a>
          <a href="reports/2026-12-22-christmas.md" target="_blank" rel="noopener">크리스마스 마크다운 원본</a>
          <a href="${D.meta.repoUrl}" target="_blank" rel="noopener">GitHub 저장소</a>
        </div>
      </div>
    `;
  }

  function renderGroupedBarSVG(categories, series, opts = {}) {
    const height = opts.height || 260;
    const padL = 44;
    const padR = 16;
    const padT = 22;
    const padB = 38;
    const width = opts.width || Math.max(520, categories.length * 76 + padL + padR);
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;

    let maxVal = 1;
    series.forEach((s) => s.values.forEach((v) => { if (v > maxVal) maxVal = v; }));
    const niceMax = Math.ceil(maxVal / Math.pow(10, Math.floor(Math.log10(maxVal || 1)))) * Math.pow(10, Math.floor(Math.log10(maxVal || 1)));
    const yMax = niceMax < maxVal ? niceMax * 2 : niceMax;
    const ticks = 4;

    const grid = [];
    for (let i = 0; i <= ticks; i++) {
      const val = Math.round((yMax * i) / ticks);
      const y = padT + chartH - (chartH * i) / ticks;
      grid.push(
        `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#e5eae5" stroke-width="1" />` +
          `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#6e7d74">${fmt(val)}</text>`
      );
    }

    const groupW = chartW / categories.length;
    const barGap = 4;
    const innerW = groupW * 0.68;
    const barW = Math.max(8, (innerW - barGap * (series.length - 1)) / series.length);

    const bars = categories
      .map((cat, ci) => {
        const cx = padL + ci * groupW + groupW / 2;
        const startX = cx - (barW * series.length + barGap * (series.length - 1)) / 2;
        const rects = series
          .map((s, si) => {
            const v = s.values[ci] || 0;
            const h = yMax ? (v / yMax) * chartH : 0;
            const x = startX + si * (barW + barGap);
            const y = padT + chartH - h;
            const label =
              v > 0
                ? `<text x="${x + barW / 2}" y="${y - 5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#334139">${fmt(v)}</text>`
                : "";
            return `<rect x="${x}" y="${y}" width="${barW}" height="${Math.max(0, h)}" rx="4" fill="${s.color}"><title>${esc(cat)} · ${esc(s.label)}: ${fmt(v)}건</title></rect>${label}`;
          })
          .join("");
        const catColor = cat === "토" ? COLORS.sat : cat === "일" ? COLORS.sun : "#334139";
        return `${rects}<text x="${cx}" y="${height - 14}" text-anchor="middle" font-size="12" font-weight="700" fill="${catColor}">${esc(cat)}</text>`;
      })
      .join("");

    return `
      <svg viewBox="0 0 ${width} ${height}" width="100%" style="max-width:${width}px;display:block;margin:0 auto;" role="img" aria-label="${esc(opts.ariaLabel || "차트")}">
        ${grid.join("")}
        ${bars}
        <line x1="${padL}" y1="${padT + chartH}" x2="${width - padR}" y2="${padT + chartH}" stroke="#c7d1c7" stroke-width="1" />
      </svg>
    `;
  }

  function renderProportionBars(items, containerEl) {
    if (!containerEl) return;
    const maxVal = Math.max(1, ...items.map((x) => x.value));
    containerEl.innerHTML = `<div class="bar-list">${items
      .map((it) => {
        const w = Math.max(it.value > 0 ? 2 : 0, (it.value / maxVal) * 100);
        return `
          <div class="bar-row">
            <div class="bar-label">${esc(it.label)}</div>
            <div class="bar-track" title="${esc(it.label)}: ${fmt(it.value)}건">
              <div class="bar-fill" style="width:${w}%;background:${it.color};"></div>
            </div>
            <div class="bar-value">${esc(it.valueText || fmt(it.value) + "건")}</div>
          </div>
        `;
      })
      .join("")}</div>`;
  }

  function initSiteFilter(containerId, onChange) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const opts = ["전체", ...SITES];
    el.innerHTML = opts
      .map(
        (o, idx) =>
          `<button type="button" class="chip ${idx === 0 ? "active" : ""}" data-site="${esc(o)}">${esc(o)}</button>`
      )
      .join("");
    el.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-site]");
      if (!btn) return;
      el.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      onChange(btn.dataset.site);
    });
  }

  function initHomePage() {
    renderHeader("home");
    renderFooter();

    const availCmp = document.getElementById("home-avail-bars");
    if (availCmp) {
      renderProportionBars(
        [
          { label: "평일 (월~금)", value: 220, color: COLORS.weekday, valueText: "220건 (89.8%)" },
          { label: "주말 (토·일)", value: 25, color: COLORS.weekend, valueText: "25건 (10.2%)" },
        ],
        availCmp
      );
    }

    const waitCmp = document.getElementById("home-wait-bars");
    if (waitCmp) {
      renderProportionBars(
        [
          { label: "평일 (월~금)", value: 747, color: COLORS.wait, valueText: "747건 (71.9%)" },
          { label: "주말 (토·일)", value: 292, color: "#f59e0b", valueText: "292건 (28.1%)" },
        ],
        waitCmp
      );
    }

    const dowChart = document.getElementById("home-dow-chart");
    if (dowChart) {
      dowChart.innerHTML = renderGroupedBarSVG(
        D.stayDow.map((r) => r.dow),
        [
          { label: "예약가능 전환", color: COLORS.avail, values: D.stayDow.map((r) => r["합계"][2]) },
          { label: "대기 전환", color: COLORS.wait, values: D.stayDow.map((r) => r["합계"][1]) },
        ],
        { height: 245, ariaLabel: "숙박 요일별 예약가능 전환 및 대기 전환" }
      );
    }
  }

  function initWeekendPage() {
    renderHeader("weekend");
    renderFooter();

    const weekendRows = D.daily.filter((r) => r.isWeekend);
    let selectedSite = "전체";
    let selectedDow = "전체";
    let selectedMonth = "전체";

    const keyForSite = (s) => (s === "전체" ? "합계" : s);

    function render() {
      const k = keyForSite(selectedSite);
      const satRows = weekendRows.filter((r) => r.dow === "토");
      const sunRows = weekendRows.filter((r) => r.dow === "일");
      const wkndSum = sumDaily(weekendRows, k);
      const satSum = sumDaily(satRows, k);
      const sunSum = sumDaily(sunRows, k);
      const allSum = sumDaily(D.daily, k);

      // KPIs
      document.getElementById("wk-kpi-total").textContent = fmt(wkndSum[0]) + "건";
      document.getElementById("wk-kpi-total-sub").textContent =
        `전체(${fmt(allSum[0])}건) 중 ${pct(wkndSum[0], allSum[0])}`;

      document.getElementById("wk-kpi-wait").textContent = fmt(wkndSum[1]) + "건";
      document.getElementById("wk-kpi-wait-sub").textContent =
        `토 ${fmt(satSum[1])}건 · 일 ${fmt(sunSum[1])}건`;

      document.getElementById("wk-kpi-avail").textContent = fmt(wkndSum[2]) + "건";
      document.getElementById("wk-kpi-avail-sub").textContent =
        `전체 예약가능(${fmt(allSum[2])}건) 중 ${pct(wkndSum[2], allSum[2])}`;

      document.getElementById("wk-kpi-sat").textContent = fmt(satSum[2]) + "건";
      document.getElementById("wk-kpi-sat-sub").textContent =
        selectedSite === "무의도" || selectedSite === "전체"
          ? "12/12 소야도에서 관측 (일요일 " + fmt(sunSum[2]) + "건)"
          : `일요일 예약가능 전환 ${fmt(sunSum[2])}건`;

      // Chart: Sat vs Sun by forest
      const satSunChart = document.getElementById("wk-satsun-chart");
      satSunChart.innerHTML = renderGroupedBarSVG(
        ["토요일", "일요일"],
        [
          { label: "전체 변경", color: COLORS.total, values: [satSum[0], sunSum[0]] },
          { label: "대기 전환", color: COLORS.wait, values: [satSum[1], sunSum[1]] },
          { label: "예약가능 전환", color: COLORS.avail, values: [satSum[2], sunSum[2]] },
        ],
        { width: 520, height: 245, ariaLabel: "토요일과 일요일 예약 변경 비교" }
      );

      // Forest comparison bars (weekend only)
      const siteBars = document.getElementById("wk-site-bars");
      renderProportionBars(
        SITES.map((s) => {
          const vals = sumDaily(weekendRows, s);
          return {
            label: s,
            value: vals[0],
            color: s === "무의도" ? "#1d4ed8" : s === "수락휴" ? "#2d6a4f" : "#d97706",
            valueText: `${fmt(vals[0])}건 (가능 ${vals[2]})`,
          };
        }),
        siteBars
      );

      // Daily chart for weekend dates
      const filteredRows = weekendRows.filter((r) => {
        if (selectedDow !== "전체" && r.dow !== selectedDow) return false;
        if (selectedMonth !== "전체" && String(r.month) !== selectedMonth) return false;
        return true;
      });

      const wkTimeline = document.getElementById("wk-daily-chart");
      wkTimeline.innerHTML = renderGroupedBarSVG(
        filteredRows.map((r) => `${r.label.slice(0, 5)}(${r.dow})`),
        [
          {
            label: "대기 전환",
            color: COLORS.wait,
            values: filteredRows.map((r) => (r[k] ? r[k][1] : 0)),
          },
          {
            label: "예약가능 전환",
            color: COLORS.avail,
            values: filteredRows.map((r) => (r[k] ? r[k][2] : 0)),
          },
        ],
        {
          width: Math.max(600, filteredRows.length * 56 + 60),
          height: 250,
          ariaLabel: "주말 숙박일별 대기 전환 및 예약가능 전환",
        }
      );

      // Daily table
      const tbody = document.getElementById("wk-daily-tbody");
      tbody.innerHTML = filteredRows
        .map(
          (r) => `
          <tr class="row-weekend">
            <td><strong>${esc(r.label.slice(0, 5))}</strong> <span class="pill ${r.dow === "토" ? "pill-sat" : "pill-sun"}">${r.dow}</span></td>
            <td class="num">${renderTriple(r["무의도"], true)}</td>
            <td class="num">${renderTriple(r["수락휴"], true)}</td>
            <td class="num">${renderTriple(r["용인자연휴양림"], true)}</td>
            <td class="num"><strong>${renderTriple(r["합계"], true)}</strong></td>
          </tr>
        `
        )
        .join("");

      const filteredTotal = ["무의도", "수락휴", "용인자연휴양림", "합계"].map((sk) =>
        sumDaily(filteredRows, sk)
      );
      tbody.innerHTML += `
        <tr class="row-total">
          <td>선택 합계 (${filteredRows.length}일)</td>
          <td class="num">${renderTriple(filteredTotal[0], true)}</td>
          <td class="num">${renderTriple(filteredTotal[1], true)}</td>
          <td class="num">${renderTriple(filteredTotal[2], true)}</td>
          <td class="num">${renderTriple(filteredTotal[3], true)}</td>
        </tr>
      `;
    }

    initSiteFilter("wk-site-filter", (s) => {
      selectedSite = s;
      render();
    });

    document.getElementById("wk-dow-filter").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-dow]");
      if (!btn) return;
      e.currentTarget.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedDow = btn.dataset.dow;
      render();
    });

    document.getElementById("wk-month-filter").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-month]");
      if (!btn) return;
      e.currentTarget.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedMonth = btn.dataset.month;
      render();
    });

    // Weekend comparison table (static exact summary)
    const cmpTbody = document.getElementById("wk-compare-tbody");
    cmpTbody.innerHTML = ["무의도", "수락휴", "용인자연휴양림", "합계"]
      .map((s) => {
        const sat = sumDaily(weekendRows.filter((r) => r.dow === "토"), s);
        const sun = sumDaily(weekendRows.filter((r) => r.dow === "일"), s);
        const tot = sumDaily(weekendRows, s);
        return `
          <tr class="${s === "합계" ? "row-total" : ""}">
            <td><strong>${s}</strong></td>
            <td class="num">${renderTriple(sat, true)}</td>
            <td class="num">${renderTriple(sun, true)}</td>
            <td class="num"><strong>${renderTriple(tot, true)}</strong></td>
          </tr>
        `;
      })
      .join("");

    render();
  }

  function initAllDatesPage() {
    renderHeader("all");
    renderFooter();

    let selectedSite = "전체";
    let selectedMetric = 2; // 0 total, 1 wait, 2 avail
    let selectedMonth = "12";
    let selectedType = "전체"; // 전체 / 평일 / 주말

    const keyForSite = (s) => (s === "전체" ? "합계" : s);
    const metricInfo = [
      { label: "전체 변경", color: COLORS.total },
      { label: "대기 전환", color: COLORS.wait },
      { label: "예약가능 전환", color: COLORS.avail },
    ];

    function renderOverview() {
      const k = keyForSite(selectedSite);
      const wkdy = sumDaily(D.daily.filter((r) => !r.isWeekend), k);
      const wknd = sumDaily(D.daily.filter((r) => r.isWeekend), k);
      const tot = sumDaily(D.daily, k);

      document.getElementById("all-kpi-total").textContent = fmt(tot[0]) + "건";
      document.getElementById("all-kpi-total-sub").textContent =
        `평일 ${fmt(wkdy[0])}건 · 주말 ${fmt(wknd[0])}건`;

      document.getElementById("all-kpi-wait").textContent = fmt(tot[1]) + "건";
      document.getElementById("all-kpi-wait-sub").textContent =
        `평일 ${fmt(wkdy[1])}건 · 주말 ${fmt(wknd[1])}건`;

      document.getElementById("all-kpi-avail").textContent = fmt(tot[2]) + "건";
      document.getElementById("all-kpi-avail-sub").textContent =
        `평일 ${fmt(wkdy[2])}건 (${pct(wkdy[2], tot[2])}) · 주말 ${fmt(wknd[2])}건`;

      const timingRows =
        selectedSite === "전체"
          ? { hour23: D.availTiming.reduce((a, r) => a + r.hour23, 0), count: tot[2] }
          : D.availTiming.find((r) => r.site === selectedSite);
      document.getElementById("all-kpi-h23").textContent = fmt(timingRows.hour23) + "건";
      document.getElementById("all-kpi-h23-sub").textContent =
        `예약가능 전환의 ${pct(timingRows.hour23, timingRows.count)}`;

      // Weekday vs weekend chart
      document.getElementById("all-wk-chart").innerHTML = renderGroupedBarSVG(
        ["평일 (월~금)", "주말 (토·일)"],
        [
          { label: "전체 변경", color: COLORS.total, values: [wkdy[0], wknd[0]] },
          { label: "대기 전환", color: COLORS.wait, values: [wkdy[1], wknd[1]] },
          { label: "예약가능 전환", color: COLORS.avail, values: [wkdy[2], wknd[2]] },
        ],
        { width: 520, height: 245, ariaLabel: "평일과 주말 비교" }
      );

      // Stay DOW chart
      document.getElementById("all-dow-chart").innerHTML = renderGroupedBarSVG(
        D.stayDow.map((r) => r.dow),
        [
          {
            label: metricInfo[selectedMetric].label,
            color: metricInfo[selectedMetric].color,
            values: D.stayDow.map((r) => r[k][selectedMetric]),
          },
        ],
        { height: 245, ariaLabel: "숙박 요일별 지표 차트" }
      );
    }

    function renderDailyTable() {
      const rows = D.daily.filter((r) => {
        if (selectedMonth !== "전체" && String(r.month) !== selectedMonth) return false;
        if (selectedType === "평일" && r.isWeekend) return false;
        if (selectedType === "주말" && !r.isWeekend) return false;
        return true;
      });
      const tbody = document.getElementById("all-daily-tbody");
      tbody.innerHTML = rows
        .map(
          (r) => `
          <tr class="${r.isWeekend ? "row-weekend" : ""}">
            <td><strong>${esc(r.label.slice(0, 5))}</strong> <span class="${dowClass(r.dow)}">(${r.dow})</span></td>
            <td class="num">${renderTriple(r["무의도"], true)}</td>
            <td class="num">${renderTriple(r["수락휴"], true)}</td>
            <td class="num">${renderTriple(r["용인자연휴양림"], true)}</td>
            <td class="num"><strong>${renderTriple(r["합계"], true)}</strong></td>
          </tr>
        `
        )
        .join("");

      const sums = ["무의도", "수락휴", "용인자연휴양림", "합계"].map((sk) =>
        sumDaily(rows, sk)
      );
      tbody.innerHTML += `
        <tr class="row-total">
          <td>합계 (${rows.length}일)</td>
          <td class="num">${renderTriple(sums[0], true)}</td>
          <td class="num">${renderTriple(sums[1], true)}</td>
          <td class="num">${renderTriple(sums[2], true)}</td>
          <td class="num">${renderTriple(sums[3], true)}</td>
        </tr>
      `;
    }

    // Static tables
    document.getElementById("all-cmp-tbody").innerHTML = D.weekdayWeekend
      .map(
        (r) => `
        <tr class="${r.site === "합계" ? "row-total" : r.group === "주말" ? "row-weekend" : ""}">
          <td><strong>${esc(r.site)}</strong></td>
          <td><span class="pill ${r.group === "주말" ? "pill-wknd" : "pill-wkdy"}">${esc(r.group)}</span></td>
          <td class="num">${fmt(r.total)}</td>
          <td class="num">${fmt(r.wait)}</td>
          <td class="num"><strong class="triple-avail">${fmt(r.avail)}</strong></td>
        </tr>
      `
      )
      .join("");

    document.getElementById("all-dow-tbody").innerHTML = D.stayDow
      .map(
        (r) => `
        <tr class="${r.dow === "토" || r.dow === "일" ? "row-weekend" : ""}">
          <td class="${dowClass(r.dow)}"><strong>${esc(r.dow)}</strong></td>
          <td class="num">${renderTriple(r["무의도"], true)}</td>
          <td class="num">${renderTriple(r["수락휴"], true)}</td>
          <td class="num">${renderTriple(r["용인자연휴양림"], true)}</td>
          <td class="num"><strong>${renderTriple(r["합계"], true)}</strong></td>
        </tr>
      `
      )
      .join("");

    document.getElementById("all-timing-tbody").innerHTML = D.availTiming
      .map(
        (r) => `
        <tr>
          <td><strong>${esc(r.site)}</strong></td>
          <td class="num">${fmt(r.count)}</td>
          <td class="num">${fmt(r.timestamps)}</td>
          <td class="num">${fmt(r.sameDay)}</td>
          <td class="num">${fmt(r.prevDay)}</td>
          <td class="num">${fmt(r.twoDaysBefore)}</td>
          <td class="num">${fmt(r.threePlusBefore)}</td>
          <td class="num"><strong class="triple-avail">${fmt(r.hour23)}</strong></td>
        </tr>
      `
      )
      .join("");

    document.getElementById("all-obs-tbody").innerHTML = D.obsDow
      .map(
        (r) => `
        <tr class="${r.dow === "토" || r.dow === "일" ? "row-weekend" : ""}">
          <td class="${dowClass(r.dow)}"><strong>${esc(r.dow)}</strong></td>
          <td class="num">${renderTriple(r["무의도"], true)}</td>
          <td class="num">${renderTriple(r["수락휴"], true)}</td>
          <td class="num">${renderTriple(r["용인자연휴양림"], true)}</td>
          <td class="num"><strong>${renderTriple(r["합계"], true)}</strong></td>
        </tr>
      `
      )
      .join("");

    document.getElementById("all-trans-tbody").innerHTML = D.transitions
      .map(
        (r) => `
        <tr>
          <td>${esc(r.from)}</td>
          <td>${esc(r.to)}</td>
          <td class="num">${fmt(r["무의도"])}</td>
          <td class="num">${fmt(r["수락휴"])}</td>
          <td class="num">${fmt(r["용인자연휴양림"])}</td>
          <td class="num"><strong>${fmt(r["합계"])}</strong></td>
        </tr>
      `
      )
      .join("");

    document.getElementById("all-scope-tbody").innerHTML = D.scope
      .map(
        (r) => `
        <tr>
          <td><strong>${esc(r.site)}</strong></td>
          <td>${esc(r.first)}</td>
          <td>${esc(r.last)}</td>
          <td class="num">${fmt(r.raw)}</td>
          <td class="num">${fmt(r.excluded)}</td>
          <td class="num"><strong>${fmt(r.included)}</strong></td>
        </tr>
      `
      )
      .join("");

    document.getElementById("all-highlights").innerHTML = SITES.map(
      (s) => `<div class="mini-card"><h3>${esc(s)}</h3><p>${esc(D.highlights[s])}</p></div>`
    ).join("");

    document.getElementById("all-method-notes").innerHTML = D.methodNotes
      .map((n) => `<li>${esc(n)}</li>`)
      .join("");

    initSiteFilter("all-site-filter", (s) => {
      selectedSite = s;
      renderOverview();
    });

    document.getElementById("all-metric-filter").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-metric]");
      if (!btn) return;
      e.currentTarget.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedMetric = Number(btn.dataset.metric);
      renderOverview();
    });

    document.getElementById("all-month-filter").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-month]");
      if (!btn) return;
      e.currentTarget.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedMonth = btn.dataset.month;
      renderDailyTable();
    });

    document.getElementById("all-type-filter").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-type]");
      if (!btn) return;
      e.currentTarget.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedType = btn.dataset.type;
      renderDailyTable();
    });

    renderOverview();
    renderDailyTable();
  }

  function initChristmasPage() {
    renderHeader("christmas");
    renderFooter();

    document.getElementById("xmas-note").textContent = D.christmas.note;

    document.getElementById("xmas-summary-tbody").innerHTML = D.christmas.summary
      .map(
        (r) => `
        <tr>
          <td><strong>${esc(r.site)}</strong></td>
          <td>${esc(r.stayDate)}</td>
          <td class="num">${esc(r.waitCount)}</td>
          <td class="num">${esc(r.returnCount)}</td>
          <td class="num">${esc(r.medianReturn)}</td>
        </tr>
      `
      )
      .join("");

    document.getElementById("xmas-recent-tbody").innerHTML = D.christmas.recent
      .map(
        (r) => `
        <tr>
          <td><strong>${esc(r.site)}</strong></td>
          <td>${esc(r.room)}</td>
          <td>${esc(r.waitAt)}</td>
          <td>${esc(r.returnAt)}</td>
          <td class="num"><strong>${esc(r.elapsed)}</strong></td>
        </tr>
      `
      )
      .join("");

    document.getElementById("xmas-forest-notes").innerHTML = SITES.map(
      (s) => `
      <div class="mini-card">
        <h3>${esc(s)}</h3>
        <ul>${D.christmas.forestNotes[s].map((item) => `<li>${esc(item)}</li>`).join("")}</ul>
      </div>
    `
    ).join("");

    document.getElementById("xmas-method-notes").innerHTML = D.christmas.methodNotes
      .map((n) => `<li>${esc(n)}</li>`)
      .join("");
  }

  window.ForestApp = {
    initHomePage,
    initWeekendPage,
    initAllDatesPage,
    initChristmasPage,
  };
})();
