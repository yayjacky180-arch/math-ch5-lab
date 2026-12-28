/**
 * Chapter 5 Interactive Lab App:
 * Tab 1: Riemann Sum Approximation & Convergence
 * Tab 2: Signed Area & Positive/Negative Cancellation
 */
(function () {
  'use strict';

  const RIEMANN_PRESETS = [
    {
      id: 'auc',
      name: '药物血药浓度 AUC',
      tag: '药代动力学暴露量',
      expr: '12*x*exp(-0.6*x)',
      a: 0, b: 8, n: 12,
      bio: '<b>生物医学背景：</b>口服给药后血药浓度 C(t)=12t·e^(-0.6t) 先升后降。曲线下面积 AUC = ∫ C(t)dt 代表药物在体内的总暴露量，是临床评价生物利用度的核心指标。'
    },
    {
      id: 'force',
      name: '康复等速肌力累积',
      tag: '康复训练冲量',
      expr: '45*sin(0.5*x)+15',
      a: 0, b: 6, n: 12,
      bio: '<b>康复医学背景：</b>患者在等速肌力训练中输出力矩 F(t) 随时间周期性变化。对力矩曲线细分求黎曼和，极限即为一个训练周期的累计肌力冲量。'
    },
    {
      id: 'vo2',
      name: '运动耗氧量 VO₂',
      tag: '心肺康复代谢',
      expr: '0.8+1.6*(1-exp(-0.8*x))',
      a: 0, b: 6, n: 10,
      bio: '<b>心肺康复背景：</b>有氧康复踏车运动中，摄氧速率 VO₂(t) 随时间爬升并趋于稳态平台，其定积分 ∫ VO₂(t)dt 即为运动期间的总耗氧量。'
    },
    {
      id: 'quad',
      name: '二次曲边梯形',
      tag: '牛顿-莱布尼茨验证',
      expr: '0.25*x^2+1',
      a: 0, b: 4, n: 8,
      bio: '<b>牛顿-莱布尼茨公式验证：</b>f(x)=0.25x²+1 在 [0,4] 上原函数 F(x)=x³/12+x，精确值 F(4)−F(0)=9.3333。由于函数单调递增，左和恒偏小、右和恒偏大，随 n 增大共同夹逼真值。'
    }
  ];

  const SIGNED_PRESETS = [
    {
      id: 'emg',
      name: '表面肌电 EMG 波形',
      tag: '基线上下波动',
      expr: '2.2*sin(1.8*x)*cos(0.4*x)',
      a: 0, b: 6, shift: 0,
      bio: '<b>康复工程背景：</b>原始表面肌电（sEMG）信号在零基线上下对称振荡，直接求净积分 ∫f(x)dx 会因正负抵消接近 0；临床评估肌肉激活强度必须全波整流后计算 ∫|f(x)|dx（iEMG）。'
    },
    {
      id: 'eeg',
      name: '脑电 EEG α节律',
      tag: '复合生物电信号',
      expr: '1.8*sin(2*x)+0.7*cos(3*x)',
      a: 0, b: 6.28, shift: 0,
      bio: '<b>生物医学信号背景：</b>脑电 EEG 波形包含多频正弦叠加，在完整周期内正负电位交替出现，代数和面积远小于绝对面积，直观体现“定积分是代数和”。'
    },
    {
      id: 'gait',
      name: '步态往复速度曲线',
      tag: '净位移 vs 总路程',
      expr: '2.5*sin(x)-0.4',
      a: 0, b: 6.28, shift: 0,
      bio: '<b>步态分析背景：</b>下肢摆动相与支撑相的速度曲线跨过 x 轴：∫v(t)dt 表示净位移，而 ∫|v(t)|dt 表示关节实际走过的总路程，二者差异一目了然。'
    },
    {
      id: 'cubic',
      name: '完全抵消对称函数',
      tag: '∫f = 0 而 ∫|f| > 0',
      expr: 'x^3-3*x',
      a: -2, b: 2, shift: 0,
      bio: '<b>经典对称抵消：</b>奇函数 f(x)=x³−3x 在对称区间 [−2, 2] 上正负面积严格相等，净面积 ∫f(x)dx = 0，但几何绝对面积 ∫|f(x)|dx = 8.5000！'
    }
  ];

  const state = {
    tab: 'riemann',
    r: {
      presetId: 'auc',
      expr: RIEMANN_PRESETS[0].expr,
      fn: null,
      a: 0, b: 8, n: 12,
      method: 'left',
      bio: RIEMANN_PRESETS[0].bio
    },
    s: {
      presetId: 'emg',
      expr: SIGNED_PRESETS[0].expr,
      fn: null,
      a: 0, b: 6, shift: 0,
      bio: SIGNED_PRESETS[0].bio,
      dragging: null
    },
    animTimer: null,
    demoTimer: null
  };

  const $ = (id) => document.getElementById(id);

  function setupCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(10, Math.floor(rect.width));
    const h = Math.max(10, Math.floor(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function niceStep(range, maxTicks) {
    const rough = range / Math.max(1, maxTicks);
    const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
    const norm = rough / pow10;
    let step = 1;
    if (norm < 1.5) step = 1;
    else if (norm < 3) step = 2;
    else if (norm < 7) step = 5;
    else step = 10;
    return step * pow10;
  }

  function drawAxes(ctx, pad, w, h, xMin, xMax, yMin, yMax) {
    const plotW = w - pad.l - pad.r;
    const plotH = h - pad.t - pad.b;
    const toX = (x) => pad.l + ((x - xMin) / (xMax - xMin)) * plotW;
    const toY = (y) => pad.t + ((yMax - y) / (yMax - yMin)) * plotH;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    const xStep = niceStep(xMax - xMin, 8);
    const yStep = niceStep(yMax - yMin, 6);

    ctx.font = '11px Consolas, monospace';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax + 1e-9; x += xStep) {
      const px = toX(x);
      ctx.beginPath();
      ctx.moveTo(px, pad.t);
      ctx.lineTo(px, h - pad.b);
      ctx.stroke();
      ctx.fillText(Math.abs(x) < 1e-9 ? '0' : Number(x.toFixed(2)).toString(), px, h - pad.b + 5);
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let y = Math.ceil(yMin / yStep) * yStep; y <= yMax + 1e-9; y += yStep) {
      const py = toY(y);
      ctx.beginPath();
      ctx.moveTo(pad.l, py);
      ctx.lineTo(w - pad.r, py);
      ctx.stroke();
      ctx.fillText(Math.abs(y) < 1e-9 ? '0' : Number(y.toFixed(2)).toString(), pad.l - 6, py);
    }

    // Zero axes
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    if (yMin <= 0 && yMax >= 0) {
      const y0 = toY(0);
      ctx.beginPath();
      ctx.moveTo(pad.l, y0);
      ctx.lineTo(w - pad.r, y0);
      ctx.stroke();
    }
    if (xMin <= 0 && xMax >= 0) {
      const x0 = toX(0);
      ctx.beginPath();
      ctx.moveTo(x0, pad.t);
      ctx.lineTo(x0, h - pad.b);
      ctx.stroke();
    }

    // Plot border
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.l, pad.t, plotW, plotH);

    return { toX, toY, plotW, plotH };
  }

  // ===== TAB 1: RIEMANN =====
  function updateRiemann() {
    const r = state.r;
    if (!r.fn) return;
    if (r.b <= r.a + 0.1) r.b = r.a + 0.1;

    $('rAVal').textContent = r.a.toFixed(2);
    $('rBVal').textContent = r.b.toFixed(2);
    $('rNVal').textContent = String(r.n);
    $('rASlider').value = r.a;
    $('rBSlider').value = r.b;
    $('rNSlider').value = r.n;

    const exact = MathEngine.integrate(r.fn, r.a, r.b, 80);
    const left = MathEngine.riemannSum(r.fn, r.a, r.b, r.n, 'left');
    const right = MathEngine.riemannSum(r.fn, r.a, r.b, r.n, 'right');
    const mid = MathEngine.riemannSum(r.fn, r.a, r.b, r.n, 'mid');

    const activeObj = r.method === 'left' ? left : r.method === 'right' ? right : mid;
    const methodNames = { left: '当前左和 S_L', right: '当前右和 S_R', mid: '当前中点和 S_M' };
    $('rCurrentLabel').textContent = methodNames[r.method];
    $('rCurrentVal').textContent = activeObj.sum.toFixed(4);
    $('rExactVal').textContent = exact.toFixed(4);
    $('rAbsErr').textContent = Math.abs(activeObj.sum - exact).toFixed(4);
    $('rDxVal').textContent = activeObj.dx.toFixed(4);

    $('tblLeftSum').textContent = left.sum.toFixed(4);
    $('tblLeftErr').textContent = Math.abs(left.sum - exact).toFixed(4);
    $('tblRightSum').textContent = right.sum.toFixed(4);
    $('tblRightErr').textContent = Math.abs(right.sum - exact).toFixed(4);
    $('tblMidSum').textContent = mid.sum.toFixed(4);
    $('tblMidErr').textContent = Math.abs(mid.sum - exact).toFixed(4);

    $('rowLeft').classList.toggle('active-row', r.method === 'left');
    $('rowRight').classList.toggle('active-row', r.method === 'right');
    $('rowMid').classList.toggle('active-row', r.method === 'mid');

    const relErr = Math.abs(exact) > 1e-6 ? (Math.abs(activeObj.sum - exact) / Math.abs(exact) * 100) : 0;
    $('rVerifyBanner').textContent = `当前 n=${r.n} 时，相对误差为 ${relErr.toFixed(3)}%；当 n→200 时三种黎曼和误差趋近于 0。`;
    $('rBioNote').innerHTML = r.bio;

    drawRiemannMain(r.fn, r.a, r.b, activeObj, r.method);
    drawRiemannConvergence(r.fn, r.a, r.b, r.n, exact);
  }

  function drawRiemannMain(fn, a, b, activeObj, method) {
    const { ctx, w, h } = setupCanvas($('rMainCanvas'));
    const span = Math.max(1, b - a);
    const xMin = a - span * 0.12;
    const xMax = b + span * 0.12;

    let yMin = 0, yMax = 0;
    const samples = 240;
    const pts = [];
    for (let i = 0; i <= samples; i++) {
      const x = xMin + (xMax - xMin) * (i / samples);
      const y = fn(x);
      if (Number.isFinite(y)) {
        pts.push({ x, y });
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
      }
    }
    const ySpan = Math.max(1, yMax - yMin);
    yMin -= ySpan * 0.15;
    yMax += ySpan * 0.18;

    const pad = { l: 48, r: 18, t: 14, b: 28 };
    const { toX, toY } = drawAxes(ctx, pad, w, h, xMin, xMax, yMin, yMax);
    const yZero = toY(0);

    // Subtle true curvilinear trapezoid fill
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(toX(a), yZero);
    for (let i = 0; i <= 180; i++) {
      const x = a + (b - a) * (i / 180);
      const y = fn(x);
      if (Number.isFinite(y)) ctx.lineTo(toX(x), toY(y));
    }
    ctx.lineTo(toX(b), yZero);
    ctx.closePath();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.fill();
    ctx.restore();

    // Riemann Rectangles
    const fillCol = method === 'left' ? 'rgba(2, 132, 199, 0.28)'
      : method === 'right' ? 'rgba(217, 119, 6, 0.28)'
      : 'rgba(15, 118, 110, 0.30)';
    const strokeCol = method === 'left' ? '#0284c7'
      : method === 'right' ? '#d97706'
      : '#0f766e';

    ctx.fillStyle = fillCol;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = activeObj.rects.length > 80 ? 0.6 : 1.1;

    for (const rc of activeObj.rects) {
      const x0 = toX(rc.x0);
      const x1 = toX(rc.x1);
      const py = toY(rc.y);
      const top = Math.min(py, yZero);
      const rectH = Math.abs(py - yZero);
      ctx.fillRect(x0, top, Math.max(0.5, x1 - x0), rectH);
      ctx.strokeRect(x0, top, Math.max(0.5, x1 - x0), rectH);
    }

    // Function curve
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(toX(p.x), toY(p.y));
      else ctx.lineTo(toX(p.x), toY(p.y));
    });
    ctx.stroke();

    // Sample points when n <= 45
    if (activeObj.rects.length <= 45) {
      ctx.fillStyle = '#e11d48';
      for (const rc of activeObj.rects) {
        ctx.beginPath();
        ctx.arc(toX(rc.xs), toY(rc.y), 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Interval markers
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    [a, b].forEach((val, idx) => {
      const px = toX(val);
      ctx.beginPath();
      ctx.moveTo(px, pad.t);
      ctx.lineTo(px, h - pad.b);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11.5px Consolas, monospace';
      ctx.textAlign = idx === 0 ? 'left' : 'right';
      ctx.fillText((idx === 0 ? 'a=' : 'b=') + val.toFixed(2), idx === 0 ? px + 4 : px - 4, pad.t + 12);
    });
    ctx.setLineDash([]);
  }

  function drawRiemannConvergence(fn, a, b, curN, exact) {
    const { ctx, w, h } = setupCanvas($('rConvCanvas'));
    const ns = [4, 6, 8, 10, 12, 16, 20, 28, 40, 60, 90, 130, 170, 200];
    if (!ns.includes(curN)) {
      ns.push(curN);
      ns.sort((x, y) => x - y);
    }

    const leftPts = [], rightPts = [], midPts = [];
    let yMin = exact, yMax = exact;
    for (const n of ns) {
      const l = MathEngine.riemannSum(fn, a, b, n, 'left').sum;
      const r = MathEngine.riemannSum(fn, a, b, n, 'right').sum;
      const m = MathEngine.riemannSum(fn, a, b, n, 'mid').sum;
      leftPts.push({ n, v: l });
      rightPts.push({ n, v: r });
      midPts.push({ n, v: m });
      yMin = Math.min(yMin, l, r, m);
      yMax = Math.max(yMax, l, r, m);
    }
    const yPad = Math.max(0.2, (yMax - yMin) * 0.2);
    yMin -= yPad;
    yMax += yPad;

    const pad = { l: 52, r: 18, t: 12, b: 26 };
    const { toX, toY } = drawAxes(ctx, pad, w, h, 0, 205, yMin, yMax);

    // Exact line
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(pad.l, toY(exact));
    ctx.lineTo(w - pad.r, toY(exact));
    ctx.stroke();
    ctx.setLineDash([]);

    const drawSeries = (arr, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      arr.forEach((p, idx) => {
        const px = toX(p.n), py = toY(p.v);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    };

    drawSeries(leftPts, '#0284c7');
    drawSeries(rightPts, '#d97706');
    drawSeries(midPts, '#0f766e');

    // Current n vertical indicator
    const cx = toX(curN);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, pad.t);
    ctx.lineTo(cx, h - pad.b);
    ctx.stroke();

    const curL = leftPts.find(p => p.n === curN);
    const curR = rightPts.find(p => p.n === curN);
    const curM = midPts.find(p => p.n === curN);
    [[curL, '#0284c7'], [curR, '#d97706'], [curM, '#0f766e']].forEach(([pt, col]) => {
      if (!pt) return;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(toX(pt.n), toY(pt.v), 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // ===== TAB 2: SIGNED AREA =====
  let sTransform = null;

  function updateSigned() {
    const s = state.s;
    if (!s.fn) return;
    if (s.b <= s.a + 0.1) s.b = s.a + 0.1;

    $('sAVal').textContent = s.a.toFixed(2);
    $('sBVal').textContent = s.b.toFixed(2);
    $('sShiftVal').textContent = s.shift.toFixed(2);
    $('sASlider').value = s.a;
    $('sBSlider').value = s.b;
    $('sShiftSlider').value = s.shift;

    const shiftedFn = (x) => s.fn(x) + s.shift;
    const res = MathEngine.signedAreaBreakdown(shiftedFn, s.a, s.b);

    $('sPosArea').textContent = '+' + res.posArea.toFixed(4);
    $('sNegArea').textContent = '−' + res.negArea.toFixed(4);
    $('sNetVal').textContent = res.net.toFixed(4);
    $('sAbsIntVal').textContent = res.absInt.toFixed(4);
    $('sAbsOfNetVal').textContent = res.absOfNet.toFixed(4);

    const cancelPct = res.absInt > 1e-6 ? ((1 - res.absOfNet / res.absInt) * 100) : 0;
    $('sCancelNote').textContent = `正负抵消比例：${cancelPct.toFixed(1)}%（共检测到 ${res.roots.length} 个过零点）。正面积与负面积相互抵消导致净积分小于绝对面积。`;
    $('sIneqText').textContent = `${res.absOfNet.toFixed(4)} ≤ ${res.absInt.toFixed(4)}（严格成立）`;
    $('sBioNote').innerHTML = s.bio;

    drawSignedMain(shiftedFn, s.a, s.b, res.roots);
    drawSignedBars(res);
  }

  function drawSignedMain(fn, a, b, roots) {
    const { ctx, w, h } = setupCanvas($('sMainCanvas'));
    const xMin = Math.min(-2.5, a - 1.2);
    const xMax = Math.max(7.2, b + 1.2);

    let yMin = -1.5, yMax = 1.5;
    const pts = [];
    for (let i = 0; i <= 320; i++) {
      const x = xMin + (xMax - xMin) * (i / 320);
      const y = fn(x);
      if (Number.isFinite(y)) {
        pts.push({ x, y });
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
      }
    }
    const ySpan = Math.max(1, yMax - yMin);
    yMin -= ySpan * 0.14;
    yMax += ySpan * 0.14;

    const pad = { l: 48, r: 18, t: 16, b: 28 };
    const tr = drawAxes(ctx, pad, w, h, xMin, xMax, yMin, yMax);
    sTransform = { ...tr, xMin, xMax, pad, w, h };
    const { toX, toY } = tr;
    const yZero = toY(0);

    // Fill positive and negative strips in [a, b]
    const steps = 260;
    const dx = (b - a) / steps;
    for (let i = 0; i < steps; i++) {
      const x0 = a + i * dx;
      const x1 = x0 + dx;
      const ym = fn(0.5 * (x0 + x1));
      if (!Number.isFinite(ym)) continue;
      const px0 = toX(x0), px1 = toX(x1);
      const py = toY(ym);
      ctx.fillStyle = ym >= 0 ? 'rgba(2, 132, 199, 0.36)' : 'rgba(225, 29, 72, 0.36)';
      ctx.fillRect(px0, Math.min(py, yZero), Math.max(1, px1 - px0 + 0.5), Math.abs(py - yZero));
    }

    // Curve
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(toX(p.x), toY(p.y));
      else ctx.lineTo(toX(p.x), toY(p.y));
    });
    ctx.stroke();

    // Zero crossings
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    for (const r of roots) {
      ctx.beginPath();
      ctx.arc(toX(r), yZero, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Draggable handles for a and b
    [
      { val: a, label: 'a', color: '#0f766e' },
      { val: b, label: 'b', color: '#e11d48' }
    ].forEach((hnd) => {
      const px = toX(hnd.val);
      ctx.strokeStyle = hnd.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(px, pad.t);
      ctx.lineTo(px, h - pad.b);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = hnd.color;
      ctx.beginPath();
      ctx.arc(px, yZero, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hnd.label, px, yZero);
    });
  }

  function drawSignedBars(res) {
    const { ctx, w, h } = setupCanvas($('sBarCanvas'));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const items = [
      { label: '净面积 ∫f(x)dx', val: res.net, color: res.net >= 0 ? '#0284c7' : '#e11d48' },
      { label: '绝对面积 ∫|f(x)|dx', val: res.absInt, color: '#0f766e' },
      { label: '净值绝对值 |∫f(x)dx|', val: res.absOfNet, color: '#d97706' }
    ];

    const maxAbs = Math.max(1, ...items.map(i => Math.abs(i.val))) * 1.25;
    const pad = { l: 150, r: 72, t: 18, b: 18 };
    const plotW = w - pad.l - pad.r;
    const zeroX = pad.l + plotW * 0.35;
    const rowH = (h - pad.t - pad.b) / items.length;

    // Zero vertical line
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(zeroX, pad.t);
    ctx.lineTo(zeroX, h - pad.b);
    ctx.stroke();

    items.forEach((it, idx) => {
      const cy = pad.t + rowH * idx + rowH * 0.5;
      const barH = Math.min(24, rowH * 0.56);
      const scale = (plotW * 0.6) / maxAbs;
      const bw = it.val * scale;

      ctx.fillStyle = '#334155';
      ctx.font = '600 12px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.label, pad.l - 10, cy);

      ctx.fillStyle = it.color;
      ctx.fillRect(bw >= 0 ? zeroX : zeroX + bw, cy - barH / 2, Math.abs(bw), barH);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.textAlign = bw >= 0 ? 'left' : 'right';
      const tx = bw >= 0 ? zeroX + bw + 6 : zeroX + bw - 6;
      ctx.fillText(it.val.toFixed(4), tx, cy);
    });
  }

  // ===== PRESETS & EVENTS =====
  function renderPresets() {
    const rBox = $('riemannPresets');
    rBox.innerHTML = RIEMANN_PRESETS.map(p => `
      <button class="preset-btn ${p.id === state.r.presetId ? 'active' : ''}" data-id="${p.id}">
        <span class="preset-name">${p.name}</span>
        <span class="preset-tag">${p.tag}</span>
      </button>
    `).join('');
    rBox.querySelectorAll('.preset-btn').forEach(btn => {
      btn.onclick = () => {
        const p = RIEMANN_PRESETS.find(x => x.id === btn.dataset.id);
        state.r.presetId = p.id;
        state.r.expr = p.expr;
        state.r.a = p.a;
        state.r.b = p.b;
        state.r.n = p.n;
        state.r.bio = p.bio;
        $('rExpr').value = p.expr;
        compileRiemann();
        renderPresets();
      };
    });

    const sBox = $('signedPresets');
    sBox.innerHTML = SIGNED_PRESETS.map(p => `
      <button class="preset-btn ${p.id === state.s.presetId ? 'active' : ''}" data-id="${p.id}">
        <span class="preset-name">${p.name}</span>
        <span class="preset-tag">${p.tag}</span>
      </button>
    `).join('');
    sBox.querySelectorAll('.preset-btn').forEach(btn => {
      btn.onclick = () => {
        const p = SIGNED_PRESETS.find(x => x.id === btn.dataset.id);
        state.s.presetId = p.id;
        state.s.expr = p.expr;
        state.s.a = p.a;
        state.s.b = p.b;
        state.s.shift = p.shift;
        state.s.bio = p.bio;
        $('sExpr').value = p.expr;
        compileSigned();
        renderPresets();
      };
    });
  }

  function compileRiemann() {
    try {
      state.r.fn = MathEngine.compileExpression($('rExpr').value);
      $('rExprErr').classList.add('hidden');
      updateRiemann();
    } catch (e) {
      $('rExprErr').textContent = e.message;
      $('rExprErr').classList.remove('hidden');
    }
  }

  function compileSigned() {
    try {
      state.s.fn = MathEngine.compileExpression($('sExpr').value);
      $('sExprErr').classList.add('hidden');
      updateSigned();
    } catch (e) {
      $('sExprErr').textContent = e.message;
      $('sExprErr').classList.remove('hidden');
    }
  }

  function switchTab(tab) {
    stopAnimations();
    state.tab = tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $('ctrl-riemann').classList.toggle('hidden', tab !== 'riemann');
    $('stage-riemann').classList.toggle('hidden', tab !== 'riemann');
    $('info-riemann').classList.toggle('hidden', tab !== 'riemann');
    $('ctrl-signed').classList.toggle('hidden', tab !== 'signed');
    $('stage-signed').classList.toggle('hidden', tab !== 'signed');
    $('info-signed').classList.toggle('hidden', tab !== 'signed');
    if (tab === 'riemann') updateRiemann();
    else updateSigned();
  }

  function stopAnimations() {
    if (state.animTimer) { clearInterval(state.animTimer); state.animTimer = null; }
    if (state.demoTimer) { clearInterval(state.demoTimer); state.demoTimer = null; }
    $('btnAutoDemo').textContent = '▶ 自动演示';
  }

  function bindEvents() {
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.onclick = () => switchTab(b.dataset.tab);
    });

    $('rApplyExpr').onclick = compileRiemann;
    $('rExpr').onkeydown = (e) => { if (e.key === 'Enter') compileRiemann(); };
    $('rASlider').oninput = (e) => { state.r.a = parseFloat(e.target.value); updateRiemann(); };
    $('rBSlider').oninput = (e) => { state.r.b = parseFloat(e.target.value); updateRiemann(); };
    $('rNSlider').oninput = (e) => {
      state.r.n = parseInt(e.target.value, 10);
      syncQuickN();
      updateRiemann();
    };

    $('rQuickN').querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => {
        state.r.n = parseInt(ch.dataset.n, 10);
        syncQuickN();
        updateRiemann();
      };
    });

    $('rMethodSeg').querySelectorAll('.seg-btn').forEach(btn => {
      btn.onclick = () => {
        state.r.method = btn.dataset.method;
        $('rMethodSeg').querySelectorAll('.seg-btn').forEach(x => x.classList.toggle('active', x === btn));
        updateRiemann();
      };
    });

    $('rRefineAnim').onclick = () => {
      stopAnimations();
      state.r.n = 4;
      state.animTimer = setInterval(() => {
        state.r.n = state.r.n < 30 ? state.r.n + 2 : state.r.n + 6;
        if (state.r.n >= 200) {
          state.r.n = 200;
          clearInterval(state.animTimer);
          state.animTimer = null;
        }
        syncQuickN();
        updateRiemann();
      }, 65);
    };

    $('sApplyExpr').onclick = compileSigned;
    $('sExpr').onkeydown = (e) => { if (e.key === 'Enter') compileSigned(); };
    $('sASlider').oninput = (e) => { state.s.a = parseFloat(e.target.value); updateSigned(); };
    $('sBSlider').oninput = (e) => { state.s.b = parseFloat(e.target.value); updateSigned(); };
    $('sShiftSlider').oninput = (e) => { state.s.shift = parseFloat(e.target.value); updateSigned(); };

    $('sSweepAnim').onclick = () => {
      stopAnimations();
      state.s.b = state.s.a + 0.4;
      const targetB = Math.min(8, state.s.a + 6.28);
      state.animTimer = setInterval(() => {
        state.s.b += 0.12;
        if (state.s.b >= targetB) {
          state.s.b = targetB;
          clearInterval(state.animTimer);
          state.animTimer = null;
        }
        updateSigned();
      }, 45);
    };

    // Canvas drag for a / b in Tab 2
    const sc = $('sMainCanvas');
    sc.onmousedown = (e) => {
      if (!sTransform) return;
      const rect = sc.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const ax = sTransform.toX(state.s.a);
      const bx = sTransform.toX(state.s.b);
      if (Math.abs(mx - ax) < 16) state.s.dragging = 'a';
      else if (Math.abs(mx - bx) < 16) state.s.dragging = 'b';
    };
    window.addEventListener('mousemove', (e) => {
      if (!state.s.dragging || !sTransform) return;
      const rect = sc.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const xVal = sTransform.xMin + ((mx - sTransform.pad.l) / sTransform.plotW) * (sTransform.xMax - sTransform.xMin);
      const clamped = Math.max(-6, Math.min(10, xVal));
      if (state.s.dragging === 'a') state.s.a = Math.min(clamped, state.s.b - 0.2);
      else state.s.b = Math.max(clamped, state.s.a + 0.2);
      updateSigned();
    });
    window.addEventListener('mouseup', () => { state.s.dragging = null; });

    $('btnReset').onclick = () => {
      stopAnimations();
      if (state.tab === 'riemann') {
        const p = RIEMANN_PRESETS[0];
        state.r = { ...state.r, presetId: p.id, expr: p.expr, a: p.a, b: p.b, n: p.n, method: 'left', bio: p.bio };
        $('rExpr').value = p.expr;
        compileRiemann();
      } else {
        const p = SIGNED_PRESETS[0];
        state.s = { ...state.s, presetId: p.id, expr: p.expr, a: p.a, b: p.b, shift: p.shift, bio: p.bio };
        $('sExpr').value = p.expr;
        compileSigned();
      }
      renderPresets();
    };

    $('btnAutoDemo').onclick = () => {
      if (state.demoTimer) { stopAnimations(); return; }
      $('btnAutoDemo').textContent = '⏹ 停止演示';
      let step = 0;
      state.demoTimer = setInterval(() => {
        step++;
        if (state.tab === 'riemann') {
          const seqN = [4, 8, 16, 32, 64, 120, 200];
          state.r.n = seqN[step % seqN.length];
          if (step % seqN.length === 0) {
            const ms = ['left', 'right', 'mid'];
            state.r.method = ms[(ms.indexOf(state.r.method) + 1) % 3];
            $('rMethodSeg').querySelectorAll('.seg-btn').forEach(x => x.classList.toggle('active', x.dataset.method === state.r.method));
          }
          syncQuickN();
          updateRiemann();
        } else {
          state.s.shift = Math.sin(step * 0.25) * 1.4;
          updateSigned();
        }
      }, 450);
    };

    window.addEventListener('resize', () => {
      if (state.tab === 'riemann') updateRiemann();
      else updateSigned();
    });
  }

  function syncQuickN() {
    $('rQuickN').querySelectorAll('.chip').forEach(c => {
      c.classList.toggle('active', parseInt(c.dataset.n, 10) === state.r.n);
    });
  }

  // Init
  renderPresets();
  bindEvents();
  compileRiemann();
  compileSigned();
  updateRiemann();
})();
