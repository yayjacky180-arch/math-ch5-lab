/**
 * Chapter 5 Math Engine: Safe Expression Parser + Composite Gauss-Legendre Quadrature + Riemann Sums
 */
(function (global) {
  'use strict';

  const ALLOWED_FUNCS = {
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    asin: Math.asin,
    acos: Math.acos,
    atan: Math.atan,
    sinh: Math.sinh,
    cosh: Math.cosh,
    tanh: Math.tanh,
    exp: Math.exp,
    ln: Math.log,
    log: Math.log10,
    sqrt: Math.sqrt,
    abs: Math.abs,
    pow: Math.pow
  };

  function compileExpression(exprStr) {
    if (!exprStr || !exprStr.trim()) {
      throw new Error('表达式不能为空');
    }
    let s = exprStr.trim()
      .replace(/（/g, '(').replace(/）/g, ')')
      .replace(/，/g, ',')
      .replace(/\s+/g, '')
      .replace(/π/g, 'pi')
      .replace(/\^/g, '**');

    // Insert implicit multiplication: 2x -> 2*x, 2(x+1) -> 2*(x+1), x(x+1) -> x*(x+1), )x -> )*x
    s = s.replace(/(\d)(?=[a-zA-Z(])/g, '$1*')
         .replace(/(\))(?=[0-9a-zA-Z(])/g, '$1*')
         .replace(/\b([xt])(?=\()/g, '$1*');

    // Validate identifiers
    const ids = s.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || [];
    const allowedIds = new Set(['x', 't', 'pi', 'e', ...Object.keys(ALLOWED_FUNCS)]);
    for (const id of ids) {
      if (!allowedIds.has(id)) {
        throw new Error('不支持的标识符: ' + id);
      }
    }

    // Replace constants and function names safely
    let js = s.replace(/\bpi\b/g, 'Math.PI').replace(/\be\b/g, 'Math.E');
    for (const fn of Object.keys(ALLOWED_FUNCS)) {
      const re = new RegExp('\\b' + fn + '\\b', 'g');
      js = js.replace(re, 'FUNCS.' + fn);
    }
    js = js.replace(/\bt\b/g, 'x');

    const rawFn = new Function('x', 'FUNCS', '"use strict"; return (' + js + ');');
    // Quick smoke test
    const testVal = rawFn(1.234, ALLOWED_FUNCS);
    if (typeof testVal !== 'number') {
      throw new Error('表达式返回值无效');
    }
    return function (x) {
      try {
        const v = rawFn(x, ALLOWED_FUNCS);
        return Number.isFinite(v) ? v : NaN;
      } catch (e) {
        return NaN;
      }
    };
  }

  // 8-point Gauss-Legendre nodes & weights on [-1, 1]
  const GL_NODES = [
    -0.9602898564975363, -0.7966664774136267, -0.5255324099163290, -0.1834346424956498,
     0.1834346424956498,  0.5255324099163290,  0.7966664774136267,  0.9602898564975363
  ];
  const GL_WEIGHTS = [
    0.1012285362903763, 0.2223810344533745, 0.3137066458778873, 0.3626837833783620,
    0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763
  ];

  function integrate(fn, a, b, panels = 64) {
    if (a === b) return 0;
    const sign = b < a ? -1 : 1;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const h = (hi - lo) / panels;
    let total = 0;
    for (let i = 0; i < panels; i++) {
      const x0 = lo + i * h;
      const mid = x0 + 0.5 * h;
      const half = 0.5 * h;
      let local = 0;
      for (let k = 0; k < 8; k++) {
        const y = fn(mid + half * GL_NODES[k]);
        if (Number.isFinite(y)) local += GL_WEIGHTS[k] * y;
      }
      total += local * half;
    }
    return sign * total;
  }

  function riemannSum(fn, a, b, n, method) {
    const dx = (b - a) / n;
    let sum = 0;
    const rects = [];
    for (let i = 0; i < n; i++) {
      const x0 = a + i * dx;
      const x1 = x0 + dx;
      let xs = x0;
      if (method === 'right') xs = x1;
      else if (method === 'mid') xs = (x0 + x1) * 0.5;
      const y = fn(xs);
      const validY = Number.isFinite(y) ? y : 0;
      sum += validY * dx;
      rects.push({ x0, x1, xs, y: validY });
    }
    return { sum, dx, rects };
  }

  function findZeroCrossings(fn, a, b, samples = 400) {
    const roots = [];
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    if (hi - lo < 1e-9) return roots;
    const step = (hi - lo) / samples;
    let prevX = lo;
    let prevY = fn(prevX);
    for (let i = 1; i <= samples; i++) {
      const curX = lo + i * step;
      const curY = fn(curX);
      if (Number.isFinite(prevY) && Number.isFinite(curY)) {
        if (prevY === 0) {
          roots.push(prevX);
        } else if (prevY * curY < 0) {
          // Bisection
          let l = prevX, r = curX, yl = prevY;
          for (let it = 0; it < 24; it++) {
            const m = 0.5 * (l + r);
            const ym = fn(m);
            if (yl * ym <= 0) r = m;
            else { l = m; yl = ym; }
          }
          roots.push(0.5 * (l + r));
        }
      }
      prevX = curX;
      prevY = curY;
    }
    return roots;
  }

  function signedAreaBreakdown(fn, a, b) {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const roots = findZeroCrossings(fn, lo, hi, 480);
    const pts = [lo, ...roots, hi];
    let posArea = 0;
    let negArea = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const x0 = pts[i], x1 = pts[i + 1];
      if (x1 - x0 < 1e-9) continue;
      const seg = integrate(fn, x0, x1, 16);
      if (seg >= 0) posArea += seg;
      else negArea += -seg;
    }
    const net = (b >= a ? 1 : -1) * (posArea - negArea);
    const absInt = posArea + negArea;
    return { posArea, negArea, net, absInt, absOfNet: Math.abs(net), roots };
  }

  global.MathEngine = {
    compileExpression,
    integrate,
    riemannSum,
    findZeroCrossings,
    signedAreaBreakdown
  };
})(window);
