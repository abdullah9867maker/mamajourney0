/* =====================================================================
   particles.js — one living WebGL point cloud behind every page
   ---------------------------------------------------------------------
   Plain WebGL, no libraries. ~30,000 soft glowing dots (fewer with
   ?lite and in the presenter copies). The cloud never cuts: it morphs
   from one shape to the next, each dot leaving at its own moment and
   swirling in flight.

   DIALS (all on Deck.particles.state; the timeline tweens them):
     from, to, morph   shape ids and morph progress 0..1 (use B.morph)
     x, y              offset of the cloud centre from the stage centre, px
     scale             px per model unit (shapes fit in about -1..1)
     tilt              rotation about the X axis (radians)
     roll              rotation about the Z axis (radians)
     spin              spin speed about the Y axis (radians / second)
     lock              0..1 — 1 stops the spin at angle `lockAt`
     lockAt            the angle the lock settles on (radians)
     sway              gentle side-to-side rocking amount
     opacity           overall brightness 0..1 (dim it when text needs attention)
     size              dot size, px
     noise             breathing noise amplitude (model units)
     wave              travelling wave amplitude
     burst             push every dot outward (0 = none)
     swirl             how much dots swirl while morphing
     c1r..c1b, c2r..c2b  the two colours (0..1), use B.colors('#hex','#hex')

   CAMERA MATHS (so labels can be pinned to dots — see P.project):
     p      = model point (x, y up, z towards viewer)
     a      = spinAngle (blended to lockAt by `lock`) + sway * 0.25 * sin(0.35 t)
     p1     = rotateY(p, a)
     p2     = rotateX(p1, tilt)
     p3     = rotateZ(p2, roll)
     k      = CAM / (CAM - p3.z * scale)          perspective, CAM = 2400 px
     screen = (960 + x + p3.x * scale * k,  540 + y - p3.y * scale * k)   stage px
   ===================================================================== */
(function () {
  'use strict';
  var Deck = window.Deck;
  var P = Deck.particles = {};
  var CAM = 2400;
  var state = P.state = {
    from: 0, to: 0, morph: 1,
    x: 0, y: 0, scale: 300, tilt: 0.25, roll: 0, spin: 0.05, lock: 0, lockAt: 0, sway: 0.4,
    opacity: 0.55, size: 2.6, noise: 0.02, wave: 0, burst: 0, swirl: 1,
    c1r: 1, c1g: 0.48, c1b: 0.43, c2r: 0.97, c2g: 0.72, c2b: 0.68
  };

  /* ---------------- shape registry ---------------- */
  var names = [], gens = {}, cache = {};
  P.define = function (name, gen) { if (!(name in gens)) names.push(name); gens[name] = gen; };
  P.id = function (name) { var i = names.indexOf(name); if (i < 0) throw new Error('Unknown cloud shape: ' + name); return i; };
  P.names = names;

  function Rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var TAU = Math.PI * 2;
  function gauss(r) { var u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }
  function dir(r) { var x = gauss(r), y = gauss(r), z = gauss(r), l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function len(a) { return Math.hypot(a[0], a[1], a[2]); }
  function norm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function rot(p, rx, ry, rz) {
    var x = p[0], y = p[1], z = p[2], c, s, t;
    if (rz) { c = Math.cos(rz); s = Math.sin(rz); t = x * c - y * s; y = x * s + y * c; x = t; }
    if (rx) { c = Math.cos(rx); s = Math.sin(rx); t = y * c - z * s; z = y * s + z * c; y = t; }
    if (ry) { c = Math.cos(ry); s = Math.sin(ry); t = x * c + z * s; z = -x * s + z * c; x = t; }
    return [x, y, z];
  }

  /* ---------------- surface samplers ----------------
     A "part" is { a: area (x weight), s: function(rand) -> [x,y,z] }.
     compose() shares the dots between parts in proportion to area,
     so every surface looks evenly dotted. */
  var S = P.S = {
    sphere: function (c, rad, w) {
      return { a: 4 * Math.PI * rad * rad * (w || 1), s: function (r) { return add(c, mul(dir(r), rad)); } };
    },
    ellipsoid: function (c, R, w) {
      var p = 1.6, a = R[0], b = R[1], d = R[2];
      var area = 4 * Math.PI * Math.pow((Math.pow(a * b, p) + Math.pow(a * d, p) + Math.pow(b * d, p)) / 3, 1 / p);
      return { a: area * (w || 1), s: function (r) { var v = dir(r); return [c[0] + v[0] * a, c[1] + v[1] * b, c[2] + v[2] * d]; } };
    },
    // a curve: fn(t) for t in 0..1. Returns a sampler table for tube/line.
    curve: function (fn, steps) {
      steps = steps || 240;
      var pts = [], L = [0];
      for (var i = 0; i <= steps; i++) pts.push(fn(i / steps));
      for (i = 1; i <= steps; i++) L.push(L[i - 1] + len(sub(pts[i], pts[i - 1])));
      return {
        length: L[steps],
        at: function (u) { // u = arclength fraction
          var target = u * L[steps], lo = 0, hi = steps;
          while (hi - lo > 1) { var m = (lo + hi) >> 1; if (L[m] < target) lo = m; else hi = m; }
          var f = (target - L[lo]) / ((L[hi] - L[lo]) || 1);
          var p = add(pts[lo], mul(sub(pts[hi], pts[lo]), f));
          var T = norm(sub(pts[hi], pts[lo]));
          return { p: p, T: T };
        }
      };
    },
    tube: function (fn, rad, w) {
      var C = S.curve(fn);
      return {
        a: C.length * TAU * rad * (w || 1) + 1e-6, s: function (r) {
          var q = C.at(r()), T = q.T;
          var up = Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
          var N = norm(cross(T, up)), Bn = cross(T, N), th = r() * TAU;
          return add(q.p, add(mul(N, Math.cos(th) * rad), mul(Bn, Math.sin(th) * rad)));
        }
      };
    },
    // a thin bright line along a curve; weight is per unit length
    line: function (fn, w, jitter) {
      var C = S.curve(fn); jitter = jitter || 0.006;
      return { a: C.length * (w || 0.05), s: function (r) { var q = C.at(r()); return add(q.p, [gauss(r) * jitter, gauss(r) * jitter, gauss(r) * jitter]); } };
    },
    seg: function (a, b, w, jitter) { return S.line(function (t) { return add(a, mul(sub(b, a), t)); }, w, jitter); },
    cyl: function (a, b, rad, w, caps) {
      var parts = [S.tube(function (t) { return add(a, mul(sub(b, a), t)); }, rad, w)];
      return caps ? S.group(parts.concat([S.capAt(a, b, rad, w), S.capAt(b, a, rad, w)])) : parts[0];
    },
    capAt: function (c, other, rad, w) {
      var n = norm(sub(c, other)), up = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      var u = norm(cross(n, up)), v = cross(n, u);
      return { a: Math.PI * rad * rad * (w || 1), s: function (r) { var rr = Math.sqrt(r()) * rad, th = r() * TAU; return add(c, add(mul(u, Math.cos(th) * rr), mul(v, Math.sin(th) * rr))); } };
    },
    cone: function (a, b, r0, r1, w) {
      var ax = sub(b, a), H = len(ax), n = norm(ax), up = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      var u = norm(cross(n, up)), v = cross(n, u), slant = Math.hypot(H, r1 - r0);
      return {
        a: Math.PI * (r0 + r1) * slant * (w || 1), s: function (r) {
          // area-weighted position along the axis
          var t, k = 0;
          do { t = r(); k++; } while (r() * Math.max(r0, r1) > r0 + (r1 - r0) * t && k < 20);
          var rr = r0 + (r1 - r0) * t, th = r() * TAU;
          return add(add(a, mul(ax, t)), add(mul(u, Math.cos(th) * rr), mul(v, Math.sin(th) * rr)));
        }
      };
    },
    // surface of revolution about the Y axis; profile = [[radius, y], ...]
    revolve: function (profile, c, w) {
      c = c || [0, 0, 0];
      var segs = [], total = 0;
      for (var i = 1; i < profile.length; i++) {
        var p0 = profile[i - 1], p1 = profile[i], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        var A = Math.PI * (p0[0] + p1[0]) * l; total += A; segs.push({ p0: p0, p1: p1, A: total });
      }
      return {
        a: total * (w || 1), s: function (r) {
          var x = r() * total, sgi = 0;
          while (sgi < segs.length - 1 && segs[sgi].A < x) sgi++;
          var g = segs[sgi], f = r(), rad = g.p0[0] + (g.p1[0] - g.p0[0]) * f, y = g.p0[1] + (g.p1[1] - g.p0[1]) * f, th = r() * TAU;
          return [c[0] + Math.cos(th) * rad, c[1] + y, c[2] + Math.sin(th) * rad];
        }
      };
    },
    // flat ring/disc in the XY plane (facing the viewer) at z = c[2]
    disc: function (c, r0, r1, w) {
      return { a: Math.PI * (r1 * r1 - r0 * r0) * (w || 1), s: function (r) { var rr = Math.sqrt(r0 * r0 + r() * (r1 * r1 - r0 * r0)), th = r() * TAU; return [c[0] + Math.cos(th) * rr, c[1] + Math.sin(th) * rr, c[2]]; } };
    },
    // torus around the Y axis (lying flat in XZ)
    torus: function (c, R, rr, w) {
      return {
        a: 4 * Math.PI * Math.PI * R * rr * (w || 1), s: function (r) {
          var u, v, k = 0;
          do { u = r() * TAU; v = r() * TAU; k++; } while (r() * (R + rr) > R + rr * Math.cos(v) && k < 20);
          var q = R + rr * Math.cos(v);
          return [c[0] + q * Math.cos(u), c[1] + rr * Math.sin(v), c[2] + q * Math.sin(u)];
        }
      };
    },
    box: function (c, D, w) {
      var X = D[0], Y = D[1], Z = D[2], A1 = X * Y, A2 = X * Z, A3 = Y * Z, tot = 2 * (A1 + A2 + A3);
      return {
        a: tot * (w || 1), s: function (r) {
          var f = r() * (A1 + A2 + A3), sg = r() < 0.5 ? -0.5 : 0.5, u = r() - 0.5, v = r() - 0.5;
          if (f < A1) return [c[0] + u * X, c[1] + v * Y, c[2] + sg * Z];
          if (f < A1 + A2) return [c[0] + u * X, c[1] + sg * Y, c[2] + v * Z];
          return [c[0] + sg * X, c[1] + u * Y, c[2] + v * Z];
        }
      };
    },
    rect: function (c, D, w) { // flat rectangle in XY plane
      return { a: D[0] * D[1] * (w || 1), s: function (r) { return [c[0] + (r() - 0.5) * D[0], c[1] + (r() - 0.5) * D[1], c[2]]; } };
    },
    volume: function (c, D, a) {
      return { a: a, s: function (r) { return [c[0] + (r() - 0.5) * D[0], c[1] + (r() - 0.5) * D[1], c[2] + (r() - 0.5) * D[2]]; } };
    },
    // a parametric surface fn(u, v) with u, v in 0..1; area is an estimate
    sheet: function (fn, area, w) {
      return { a: area * (w || 1), s: function (r) { return fn(r(), r()); } };
    },
    group: function (parts) {
      var tot = 0; parts.forEach(function (p) { tot += p.a; });
      return { a: tot, s: function (r) { var x = r() * tot; for (var i = 0; i < parts.length; i++) { x -= parts[i].a; if (x <= 0) return parts[i].s(r); } return parts[parts.length - 1].s(r); } };
    },
    // transform a part: { scale: number|[x,y,z], rot: [rx,ry,rz], pos: [x,y,z], warp: fn(p) }
    tf: function (part, o) {
      var sc = o.scale === undefined ? 1 : o.scale, sv = typeof sc === 'number' ? [sc, sc, sc] : sc;
      var areaK = typeof sc === 'number' ? sc * sc : Math.pow(Math.abs(sv[0] * sv[1] * sv[2]), 2 / 3);
      return {
        a: part.a * areaK, s: function (r) {
          var p = part.s(r); p = [p[0] * sv[0], p[1] * sv[1], p[2] * sv[2]];
          if (o.rot) p = rot(p, o.rot[0], o.rot[1], o.rot[2]);
          if (o.pos) p = add(p, o.pos);
          if (o.warp) p = o.warp(p);
          return p;
        }
      };
    },
    // keep only points that pass test(p)
    filter: function (part, test, frac) {
      return { a: part.a * (frac || 0.5), s: function (r) { for (var k = 0; k < 60; k++) { var p = part.s(r); if (test(p)) return p; } return part.s(r); } };
    },
    weight: function (part, w) { return { a: part.a * w, s: part.s }; }
  };
  P.rot = rot;

  function compose(parts, N, seed) {
    var r = Rng(seed), out = new Float32Array(N * 3), tot = 0, i, k = 0;
    parts.forEach(function (p) { tot += p.a; });
    var counts = parts.map(function (p) { return Math.floor(N * p.a / tot); });
    var rest = N - counts.reduce(function (a, b) { return a + b; }, 0);
    for (i = 0; rest > 0; i = (i + 1) % parts.length, rest--) counts[i]++;
    parts.forEach(function (p, j) {
      for (var n = 0; n < counts[j]; n++) { var q = p.s(r); out[k++] = q[0]; out[k++] = q[1]; out[k++] = q[2]; }
    });
    // shuffle so each dot travels between unrelated places (a richer morph)
    for (i = N - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      for (var c = 0; c < 3; c++) { var t = out[i * 3 + c]; out[i * 3 + c] = out[j * 3 + c]; out[j * 3 + c] = t; }
    }
    return out;
  }
  function getShape(id) {
    var name = names[id];
    if (!cache[name]) {
      var parts = gens[name](S, Rng(1000 + id * 7919));
      cache[name] = compose(parts, N, 77 + id);
    }
    return cache[name];
  }

  /* ---------------- WebGL ---------------- */
  var gl, prog, N = 0, canvas, bufFrom, bufTo, bufRnd, loc = {}, upFrom = -1, upTo = -1;
  var spinAngle = 0, lastT = null;
  var VS = [
    'attribute vec3 aFrom; attribute vec3 aTo; attribute vec4 aRnd;',
    'uniform float uMorph, uSwirl, uTime, uNoise, uWave, uBurst, uSize, uScale, uAng, uTilt, uRoll, uK;',
    'uniform vec2 uOff; uniform float uCam;',
    'varying float vMix; varying float vFade;',
    'vec3 rY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}',
    'vec3 rX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}',
    'vec3 rZ(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);}',
    'void main(){',
    '  float d = aRnd.x * 0.55;',
    '  float t = clamp((uMorph - d) / 0.45, 0.0, 1.0);',
    '  t = t * t * (3.0 - 2.0 * t);',
    '  vec3 p = mix(aFrom, aTo, t);',
    '  float fl = sin(3.14159265 * t) * uSwirl;',
    '  p = rY(p, fl * (1.2 + aRnd.y * 2.6));',
    '  p += fl * 0.45 * (aRnd.yzw - 0.5);',
    '  p += uNoise * vec3(sin(uTime*0.7 + aRnd.y*40.0), sin(uTime*0.9 + aRnd.z*40.0), sin(uTime*0.8 + aRnd.w*40.0));',
    '  p.y += uWave * 0.12 * sin(p.x * 4.0 + uTime * 1.6);',
    '  p *= 1.0 + uBurst * (0.5 + aRnd.y * 1.8);',
    '  vec3 q = rZ(rX(rY(p, uAng), uTilt), uRoll);',
    '  float k = uCam / (uCam - q.z * uScale);',
    '  vec2 s = vec2(960.0 + uOff.x + q.x * uScale * k, 540.0 + uOff.y - q.y * uScale * k);',
    '  gl_Position = vec4(s.x / 960.0 - 1.0, 1.0 - s.y / 540.0, 0.0, 1.0);',
    '  gl_PointSize = max(1.0, uSize * k * uK * (0.55 + aRnd.w * 0.9));',
    '  vMix = aRnd.z * 0.65 + clamp(q.y * 0.35 + 0.5, 0.0, 1.0) * 0.35;',
    '  vFade = clamp(0.55 + q.z * 0.35, 0.25, 1.15);',
    '}'].join('\n');
  var FS = [
    'precision mediump float;',
    'uniform vec3 uC1, uC2; uniform float uOpacity;',
    'varying float vMix; varying float vFade;',
    'void main(){',
    '  vec2 c = gl_PointCoord - 0.5; float r2 = dot(c, c) * 4.0;',
    '  if (r2 > 1.0) discard;',
    '  float a = exp(-r2 * 3.2) * uOpacity * vFade;',
    '  vec3 col = mix(uC1, uC2, vMix);',
    '  gl_FragColor = vec4(col * a, a * 0.7);',
    '}'].join('\n');

  function sh(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var kRes = 1;
  P.resize = function () {
    if (!canvas) return;
    var cap = Deck.lite || Deck.embedded ? 1 : 1.5;
    kRes = Math.max(0.5, Math.min(cap, (Deck.scale || 1) * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(1920 * kRes); canvas.height = Math.round(1080 * kRes);
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
  };
  P.init = function (cv, count) {
    canvas = cv; N = count;
    gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: !!Deck.thumb });
    if (!gl) { console.warn('WebGL not available: the dot cloud is off.'); P.disabled = true; return; }
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog); gl.useProgram(prog);
    ['aFrom', 'aTo', 'aRnd'].forEach(function (n) { loc[n] = gl.getAttribLocation(prog, n); });
    ['uMorph', 'uSwirl', 'uTime', 'uNoise', 'uWave', 'uBurst', 'uSize', 'uScale', 'uAng', 'uTilt', 'uRoll', 'uK', 'uOff', 'uCam', 'uC1', 'uC2', 'uOpacity'].forEach(function (n) { loc[n] = gl.getUniformLocation(prog, n); });
    var r = Rng(4242), rnd = new Float32Array(N * 4);
    for (var i = 0; i < N * 4; i++) rnd[i] = r();
    bufRnd = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufRnd); gl.bufferData(gl.ARRAY_BUFFER, rnd, gl.STATIC_DRAW);
    bufFrom = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufFrom); gl.bufferData(gl.ARRAY_BUFFER, N * 12, gl.DYNAMIC_DRAW);
    bufTo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufTo); gl.bufferData(gl.ARRAY_BUFFER, N * 12, gl.DYNAMIC_DRAW);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    P.resize();
  };
  // build every shape up front (behind the loader) so morphs never stutter
  P.prepare = function () {
    if (P.disabled) return Promise.resolve();
    var i = 0;
    return new Promise(function (done) {
      (function next() {
        if (i >= names.length) return done();
        getShape(i++); setTimeout(next, 0);
      })();
    });
  };
  function upload(buf, id) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, getShape(id)); }

  function angle(t) {
    var dt = lastT === null ? 0 : Math.min(0.1, t - lastT); lastT = t;
    spinAngle += state.spin * dt;
    var d = state.lockAt - spinAngle;
    d = Math.atan2(Math.sin(d), Math.cos(d));           // shortest way round
    return spinAngle + d * state.lock + state.sway * 0.25 * Math.sin(t * 0.35);
  }
  P.angle = 0;
  P.frame = function (t) {
    if (P.disabled || !gl) return;
    var f = Math.round(state.from), to = Math.round(state.to);
    if (f !== upFrom) { upload(bufFrom, f); upFrom = f; }
    if (to !== upTo) { upload(bufTo, to); upTo = to; }
    var a = P.angle = angle(t);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (state.opacity <= 0.001) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufFrom); gl.enableVertexAttribArray(loc.aFrom); gl.vertexAttribPointer(loc.aFrom, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufTo); gl.enableVertexAttribArray(loc.aTo); gl.vertexAttribPointer(loc.aTo, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufRnd); gl.enableVertexAttribArray(loc.aRnd); gl.vertexAttribPointer(loc.aRnd, 4, gl.FLOAT, false, 0, 0);
    gl.uniform1f(loc.uMorph, state.morph); gl.uniform1f(loc.uSwirl, state.swirl); gl.uniform1f(loc.uTime, t);
    gl.uniform1f(loc.uNoise, state.noise); gl.uniform1f(loc.uWave, state.wave); gl.uniform1f(loc.uBurst, state.burst);
    gl.uniform1f(loc.uSize, state.size); gl.uniform1f(loc.uScale, state.scale); gl.uniform1f(loc.uAng, a);
    gl.uniform1f(loc.uTilt, state.tilt); gl.uniform1f(loc.uRoll, state.roll); gl.uniform1f(loc.uK, kRes);
    gl.uniform2f(loc.uOff, state.x, state.y); gl.uniform1f(loc.uCam, CAM);
    gl.uniform3f(loc.uC1, state.c1r, state.c1g, state.c1b); gl.uniform3f(loc.uC2, state.c2r, state.c2g, state.c2b);
    gl.uniform1f(loc.uOpacity, Math.min(1, state.opacity));
    gl.drawArrays(gl.POINTS, 0, N);
  };
  // model point -> stage px (matches the vertex shader without noise/wave/swirl)
  P.project = function (p) {
    var q = rot(rot(rot(p, 0, P.angle, 0), state.tilt, 0, 0), 0, 0, state.roll);
    var k = CAM / (CAM - q[2] * state.scale);
    return { x: 960 + state.x + q[0] * state.scale * k, y: 540 + state.y - q[1] * state.scale * k };
  };

  /* =================================================================
     SHAPES FOR THIS TALK — each one means something on its slide
     ================================================================= */
  var D = P.define;

  // Start screen: loose drifting dust
  D('dust', function (S, r) {
    return [S.volume([0, 0, 0], [6, 3.4, 2.6], 1), S.volume([1.2, 0.3, -0.4], [2.2, 1.2, 1.4], 0.25)];
  });

  // β-D-glucose, ball-and-stick (chair ring of 5 C + 1 O, with OH groups and CH2OH)
  D('glucose', function (S) {
    var parts = [], ring = [];
    for (var k = 0; k < 6; k++) {
      var a = k * Math.PI / 3;
      ring.push([Math.cos(a) * 0.62, k % 2 ? 0.15 : -0.15, Math.sin(a) * 0.62]);
    }
    ring.forEach(function (p, k) {
      parts.push(S.sphere(p, k === 0 ? 0.12 : 0.145, 1.4));
      parts.push(S.cyl(p, ring[(k + 1) % 6], 0.032, 1.2));
      if (k === 0) return;                            // ring oxygen has no substituent
      var out = add(mul([p[0], 0, p[2]], 1.55), [0, p[1] > 0 ? 0.28 : -0.28, 0]);
      if (k === 5) {                                   // C5 carries CH2OH
        var c6 = add(mul([p[0], 0, p[2]], 1.6), [0, 0.4, 0]), o6 = add(c6, [0.25, 0.42, 0.05]);
        parts.push(S.cyl(p, c6, 0.03, 1.2), S.sphere(c6, 0.13, 1.4), S.cyl(c6, o6, 0.028, 1.2), S.sphere(o6, 0.105, 1.4));
      } else {
        parts.push(S.cyl(p, out, 0.028, 1.2), S.sphere(out, 0.105, 1.4));
      }
      var h = add(p, [0, p[1] > 0 ? -0.3 : 0.3, 0]);   // small H atoms
      parts.push(S.cyl(p, h, 0.016, 0.8), S.sphere(h, 0.05, 1.2));
    });
    return parts;
  });

  // 40 weeks of pregnancy as a rising strand of beads; weeks 26, 29, 35, 38 stand out
  D('weeks', function (S) {
    var parts = [], key = [26, 29, 35, 38];
    var at = function (w) { var a = w * 0.42; return [Math.cos(a) * 0.9, -1.15 + w * 0.058, Math.sin(a) * 0.9]; };
    parts.push(S.tube(function (t) { return at(1 + t * 39); }, 0.008, 1.5));
    for (var w = 1; w <= 40; w++) {
      var big = key.indexOf(w) >= 0;
      parts.push(S.sphere(at(w), big ? 0.12 : 0.05, big ? 2.2 : 2.5));
      if (big) parts.push(S.tf(S.torus([0, 0, 0], 0.2, 0.008, 3), { rot: [Math.PI / 2, 0, 0], pos: at(w) }));
    }
    return parts;
  });

  // Placenta (lobed disc with surface vessels) and the twisted umbilical cord
  D('placenta', function (S, r) {
    var parts = [S.ellipsoid([0, 0, 0], [1, 0.17, 0.95], 1)];
    for (var i = 0; i < 16; i++) {
      var a = r() * TAU, d = Math.sqrt(r()) * 0.78;
      parts.push(S.sphere([Math.cos(a) * d, -0.1, Math.sin(a) * d], 0.17 + r() * 0.06, 0.5));
    }
    for (i = 0; i < 9; i++) {
      var a0 = i / 9 * TAU + r() * 0.3, bend = (r() - 0.5) * 1.2;
      parts.push(S.tube(function (t) { var a = a0 + bend * t; return [Math.cos(a) * t * 0.85, 0.17 - t * t * 0.05, Math.sin(a) * t * 0.85]; }, 0.018, 3));
    }
    [0, 1, 2].forEach(function (v) {
      var ph = v * TAU / 3, rad = v === 0 ? 0.05 : 0.04;
      parts.push(S.tube(function (t) {
        var c = [0.35 * t, 0.17 - 1.35 * t, 0.15 * t * t], a = ph + t * 14;
        return [c[0] + Math.cos(a) * 0.07, c[1], c[2] + Math.sin(a) * 0.07];
      }, rad, 1.6));
    });
    return parts.map(function (p) { return S.tf(p, { pos: [0, 0.45, 0] }); });
  });

  // A large fetus, head down, curled inside the womb (macrosomia)
  D('fetus', function (S) {
    return [
      S.ellipsoid([0, 0, 0], [1.05, 1.28, 1.0], 0.22),               // womb wall, sparse
      S.ellipsoid([0.05, -0.5, 0.05], [0.36, 0.38, 0.35], 1.6),       // head
      S.ellipsoid([-0.04, 0.2, 0], [0.38, 0.52, 0.34], 1.3),          // trunk (large: truncal growth)
      S.tube(function (t) { return [0.18 + 0.05 * t, -0.02 - 0.28 * t, 0.22 + 0.12 * Math.sin(t * 3)]; }, 0.07, 1.4),  // arm
      S.tube(function (t) { return [-0.25 + 0.05 * t, -0.02 - 0.26 * t, 0.2 + 0.08 * t]; }, 0.065, 1.2),
      S.tube(function (t) { var a = t * 2.4; return [0.02 + 0.32 * Math.sin(a * 0.7), 0.6 - 0.45 * t, 0.12 + 0.28 * Math.sin(a)]; }, 0.085, 1.4), // legs
      S.tube(function (t) { var a = t * 2.4; return [-0.12 + 0.28 * Math.sin(a * 0.7), 0.6 - 0.42 * t, -0.08 + 0.26 * Math.sin(a)]; }, 0.08, 1.2),
      S.tube(function (t) { return [0.1 + 0.25 * t, 0.15 + 0.85 * t, 0.32 + 0.35 * Math.sin(t * 7) * 0.3]; }, 0.03, 1.5)  // cord
    ];
  });

  // CTG strip: grid paper bent round a cylinder, the fetal heart-rate trace (with
  // accelerations) and the contraction trace below it
  D('ctg', function (S) {
    var R = 2.4, bend = function (p) { var a = p[0] / R; return [Math.sin(a) * R, p[1], Math.cos(a) * R - R + p[2]]; };
    var parts = [];
    for (var x = -1.4; x <= 1.401; x += 0.14) parts.push(S.seg([x, -0.75, 0], [x, 0.75, 0], 0.012, 0.004));
    for (var y = -0.7; y <= 0.701; y += 0.14) parts.push(S.seg([-1.4, y, 0], [1.4, y, 0], 0.012, 0.004));
    parts.push(S.rect([0, 0, -0.01], [2.8, 1.5], 0.04));
    var g = function (x, c, w) { return Math.exp(-Math.pow((x - c) / w, 2)); };
    parts.push(S.line(function (t) { var x = -1.4 + 2.8 * t; return [x, 0.18 + 0.03 * Math.sin(x * 37) + 0.018 * Math.sin(x * 91) + 0.22 * g(x, -0.6, 0.12) + 0.2 * g(x, 0.5, 0.1), 0.02]; }, 0.5, 0.008));
    parts.push(S.line(function (t) { var x = -1.4 + 2.8 * t; return [x, -0.55 + 0.3 * g(x, -0.55, 0.22) + 0.3 * g(x, 0.6, 0.22), 0.02]; }, 0.35, 0.008));
    return parts.map(function (p) { return S.tf(p, { warp: bend }); });
  });

  // Obstetric (pregnancy) wheel: date ring, week dial, pointer
  D('wheel', function (S) {
    var parts = [S.disc([0, 0, 0], 0.64, 1.0, 0.35), S.disc([0, 0, 0.04], 0, 0.6, 0.3)];
    for (var i = 0; i < 72; i++) {
      var a = i / 72 * TAU, long = i % 6 === 0, r0 = long ? 0.86 : 0.92;
      parts.push(S.seg([Math.cos(a) * r0, Math.sin(a) * r0, 0.01], [Math.cos(a) * 0.99, Math.sin(a) * 0.99, 0.01], long ? 0.5 : 0.25, 0.004));
    }
    for (i = 0; i < 40; i++) {
      var b = i / 40 * TAU, l2 = i % 4 === 0;
      parts.push(S.seg([Math.cos(b) * (l2 ? 0.44 : 0.5), Math.sin(b) * (l2 ? 0.44 : 0.5), 0.05], [Math.cos(b) * 0.58, Math.sin(b) * 0.58, 0.05], 0.3, 0.004));
    }
    var pa = 0.95;                                   // pointer
    parts.push(S.seg([0, 0, 0.09], [Math.cos(pa) * 1.04, Math.sin(pa) * 1.04, 0.09], 2.2, 0.01));
    parts.push(S.cyl([0, 0, -0.02], [0, 0, 0.12], 0.05, 2, true));
    parts.push(S.tf(S.torus([0, 0, 0], 1.0, 0.012, 1.5), { rot: [Math.PI / 2, 0, 0] }));
    return parts;
  });

  // IV bag with hanger, port, drip chamber, drops and tubing (D10W)
  D('ivbag', function (S) {
    return [
      S.ellipsoid([0, 0.3, 0], [0.55, 0.72, 0.13], 1),
      S.rect([0, 0.62, 0], [0.9, 0.012], 4),                        // fluid level
      S.tf(S.torus([0, 0, 0], 0.08, 0.02, 2), { rot: [Math.PI / 2, 0, 0], pos: [0, 1.1, 0] }),
      S.cyl([0, -0.42, 0], [0, -0.62, 0], 0.055, 1.6, true),
      S.cyl([0, -0.66, 0], [0, -0.98, 0], 0.1, 1.2, true),            // drip chamber
      S.sphere([0, -0.75, 0], 0.025, 4), S.sphere([0, -0.86, 0], 0.025, 4),
      S.tube(function (t) { return [-0.45 * t * t, -1.0 - 0.75 * t, 0.25 * t]; }, 0.022, 1.6)
    ];
  });

  // Glucose meter showing "84" (a reported labor value), with strip and blood drop
  D('glucometer', function (S) {
    var parts = [S.box([0, -0.1, 0], [0.78, 1.25, 0.18], 0.7)];
    var z = 0.095, x0 = -0.28, x1 = 0.28, y0 = 0.06, y1 = 0.42;
    parts.push(S.seg([x0, y0, z], [x1, y0, z], 0.6), S.seg([x0, y1, z], [x1, y1, z], 0.6), S.seg([x0, y0, z], [x0, y1, z], 0.6), S.seg([x1, y0, z], [x1, y1, z], 0.6));
    // seven-segment digits
    var SEG = { a: [[0, 1], [1, 1]], b: [[1, 1], [1, 0.5]], c: [[1, 0.5], [1, 0]], d: [[0, 0], [1, 0]], e: [[0, 0.5], [0, 0]], f: [[0, 1], [0, 0.5]], g: [[0, 0.5], [1, 0.5]] };
    var DIG = { '8': 'abcdefg', '4': 'bcfg' };
    ['8', '4'].forEach(function (d, i) {
      var ox = -0.2 + i * 0.22, oy = 0.1, w = 0.15, h = 0.28;
      DIG[d].split('').forEach(function (s) {
        var q = SEG[s];
        parts.push(S.seg([ox + q[0][0] * w, oy + q[0][1] * h, z], [ox + q[1][0] * w, oy + q[1][1] * h, z], 2.6, 0.007));
      });
    });
    parts.push(S.tf(S.disc([0, 0, 0], 0, 0.08, 1.5), { pos: [-0.16, -0.32, z] }), S.tf(S.disc([0, 0, 0], 0, 0.08, 1.5), { pos: [0.16, -0.32, z] }));
    parts.push(S.box([0, 0.8, 0], [0.2, 0.55, 0.012], 0.8));          // test strip
    var drop = [];
    for (var i = 0; i <= 20; i++) { var y = 1 - i / 10; drop.push([0.75 * Math.sqrt(Math.max(0, 1 - y * y)) * Math.pow((1 - y) / 2, 0.6), y]); }
    parts.push(S.tf(S.revolve(drop), { scale: 0.11, pos: [0, 1.17, 0.02] }));
    return parts;
  });

  // Stopwatch (shoulder dystocia: call for help, time the event — delivered in 60 seconds)
  D('stopwatch', function (S) {
    var parts = [S.disc([0, 0, 0], 0, 0.86, 0.35), S.tf(S.torus([0, 0, 0], 0.93, 0.06, 1.6), { rot: [Math.PI / 2, 0, 0] })];
    for (var i = 0; i < 60; i++) {
      var a = Math.PI / 2 - i / 60 * TAU, big = i % 5 === 0, r0 = big ? 0.68 : 0.76;
      parts.push(S.seg([Math.cos(a) * r0, Math.sin(a) * r0, 0.02], [Math.cos(a) * 0.83, Math.sin(a) * 0.83, 0.02], big ? 0.9 : 0.35, 0.005));
    }
    parts.push(S.seg([0, -0.12, 0.05], [0, 0.7, 0.05], 3, 0.01));                     // hand at 60 s (straight up)
    parts.push(S.cyl([0, 0, 0], [0, 0, 0.08], 0.05, 2, true));
    parts.push(S.tf(S.disc([0, 0, 0], 0.16, 0.2, 2), { pos: [0, -0.34, 0.03] }));    // small sub-dial
    parts.push(S.cyl([0, 0.99, 0], [0, 1.15, 0], 0.06, 1.6, false));                  // crown
    parts.push(S.cyl([0, 1.15, 0], [0, 1.24, 0], 0.15, 1.6, true));
    parts.push(S.tf(S.cyl([0, 0.99, 0], [0, 1.1, 0], 0.045, 1.6, true), { rot: [0, 0, -0.75] }));   // side button
    return parts;
  });

  // Blood drop with a splash crown and falling droplets (postpartum hemorrhage)
  D('drop', function (S, r) {
    var prof = [];
    for (var i = 0; i <= 40; i++) { var y = 1 - i / 20; prof.push([0.75 * Math.sqrt(Math.max(0, 1 - y * y)) * Math.pow((1 - y) / 2, 0.6), y]); }
    var parts = [S.tf(S.revolve(prof), { pos: [0, 0.2, 0] })];
    parts.push(S.tf(S.torus([0, 0, 0], 0.75, 0.035, 1.3), { scale: [1, 0.6, 1], pos: [0, -1.05, 0] }));
    for (i = 0; i < 12; i++) { var a = i / 12 * TAU; parts.push(S.sphere([Math.cos(a) * 0.8, -0.85 + r() * 0.25, Math.sin(a) * 0.8], 0.04 + r() * 0.03, 2)); }
    parts.push(S.sphere([0.05, 1.5, 0], 0.07, 2), S.sphere([-0.03, 1.75, 0.02], 0.045, 2));
    return parts;
  });

  // Swaddled newborn
  D('newborn', function (S) {
    var parts = [
      S.sphere([0, 0.66, 0.02], 0.3, 1.3),
      S.ellipsoid([0, -0.12, 0], [0.42, 0.72, 0.36], 1),
      S.ellipsoid([0, 0.66, -0.06], [0.37, 0.37, 0.3], 0.25)          // blanket hood behind the head
    ];
    for (var i = 0; i < 3; i++) {
      var y0 = 0.25 - i * 0.32;
      parts.push(S.tube(function (t) { var a = -1.4 + t * 2.8; return [Math.sin(a) * 0.44, y0 - 0.18 * Math.sin(a), Math.cos(a) * 0.38]; }, 0.018, 3));
    }
    return parts.map(function (p) { return S.tf(p, { rot: [0, 0, -0.55] }); });
  });

  // The circle of care: the mother (holding her newborn) in the middle, six people around her
  // (husband, family, the family cook, nurse, female colleague, religious counselor)
  D('family', function (S) {
    function person(p, h, w) {
      return [S.sphere([p[0], p[1] + h * 0.43, p[2]], h * 0.12, w), S.cone([p[0], p[1] + h * 0.28, p[2]], [p[0], p[1] - h * 0.32, p[2]], h * 0.06, h * 0.2, w), S.capAt([p[0], p[1] - h * 0.32, p[2]], [p[0], p[1], p[2]], h * 0.2, w)];
    }
    var parts = person([0, 0.05, 0], 0.95, 1.5);
    parts.push(S.ellipsoid([0.1, 0.12, 0.13], [0.09, 0.06, 0.06], 2.2));          // newborn in her arms
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * TAU + 0.5, p = [Math.cos(a) * 1.0, -0.02, Math.sin(a) * 1.0];
      parts = parts.concat(person(p, 0.78, 1));
    }
    parts.push(S.torus([0, -0.34, 0], 1.0, 0.012, 2.5));                              // the circle they stand on
    parts.push(S.torus([0, -0.34, 0], 0.5, 0.008, 1.5));
    return parts;
  });

  // Insulin pen: body, window, dose dial with ridges, button, needle
  D('pen', function (S) {
    var parts = [
      S.cyl([-1.0, 0, 0], [0.72, 0, 0], 0.12, 1, false),
      S.capAt([-1.0, 0, 0], [0, 0, 0], 0.12, 1),
      S.cyl([0.72, 0, 0], [0.95, 0, 0], 0.145, 1.2, false),
      S.capAt([0.95, 0, 0], [0, 0, 0], 0.145, 1),
      S.cyl([0.95, 0, 0], [1.06, 0, 0], 0.07, 1.4, true),
      S.cone([-1.0, 0, 0], [-1.12, 0, 0], 0.07, 0.035, 1.5),
      S.seg([-1.12, 0, 0], [-1.42, 0, 0], 2.5, 0.004),
      S.box([0.35, 0, 0.12], [0.3, 0.12, 0.01], 2)                    // dose window
    ];
    for (var i = 0; i < 24; i++) {
      var a = i / 24 * TAU;
      parts.push(S.seg([0.74, Math.cos(a) * 0.15, Math.sin(a) * 0.15], [0.93, Math.cos(a) * 0.15, Math.sin(a) * 0.15], 0.4, 0.004));
    }
    return parts.map(function (p) { return S.tf(p, { rot: [0, 0, 0.5] }); });
  });

  // A plate: half vegetables, a quarter protein, a quarter rice — plus a glass of water
  D('plate', function (S, r) {
    var parts = [S.revolve([[0, 0], [0.72, 0], [0.92, 0.06], [1.05, 0.11]], [0, 0, 0], 2.4), S.torus([0, 0.11, 0], 1.05, 0.02, 3)];
    for (var i = 0; i < 40; i++) {
      var a = Math.PI / 2 + r() * Math.PI, d = Math.sqrt(r()) * 0.62;
      parts.push(S.sphere([Math.cos(a) * d, 0.06 + r() * 0.06, Math.sin(a) * d], 0.05 + r() * 0.05, 1.2));
    }
    parts.push(S.ellipsoid([0.38, 0.07, -0.33], [0.26, 0.07, 0.2], 1.3));
    parts.push(S.ellipsoid([0.38, 0.06, 0.34], [0.26, 0.11, 0.24], 1.3));
    parts.push(S.cyl([1.45, 0, -0.35], [1.45, 0.72, -0.35], 0.19, 0.7, false), S.capAt([1.45, 0, -0.35], [1.45, 1, -0.35], 0.19, 0.7));
    parts.push(S.tf(S.disc([0, 0, 0], 0, 0.185, 1.2), { rot: [Math.PI / 2, 0, 0], pos: [1.45, 0.5, -0.35] }));
    return parts.map(function (p) { return S.tf(p, { pos: [-0.25, -0.2, 0] }); });
  });

  // Five disciplines round the patient, joined in a closed loop (team, SBAR, closed-loop talk)
  D('team', function (S) {
    var parts = [S.sphere([0, 0, 0], 0.17, 1.6)], n = [];
    for (var i = 0; i < 5; i++) { var a = Math.PI / 2 + i / 5 * TAU; n.push([Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0]); }
    n.forEach(function (p, i) {
      var q = n[(i + 1) % 5];
      parts.push(S.sphere(p, 0.13, 1.6));
      parts.push(S.tf(S.torus([0, 0, 0], 0.22, 0.008, 2), { rot: [Math.PI / 2, 0, 0], pos: p }));
      parts.push(S.tube(function (t) { var m = add(mul(p, 1 - t), mul(q, t)), k = 1 + Math.sin(t * Math.PI) * 0.18; return [m[0] * k, m[1] * k, Math.sin(t * Math.PI) * 0.15]; }, 0.014, 3));
      parts.push(S.filter(S.seg([0, 0, 0], p, 0.6, 0.005), function (x) { return Math.sin(len(x) * 40) > 0; }, 0.5));
    });
    return parts;
  });

  // Mama Journey: a winding path through three stages, ending in a heart
  D('path', function (S) {
    var c = function (t) { return [-1.3 + 2.4 * t, -0.7 + 1.1 * t + 0.22 * Math.sin(TAU * t), 0.55 * Math.cos(Math.PI * t * 1.5)]; };
    var parts = [S.line(c, 0.6, 0.012)];
    parts.push(S.line(function (t) { var p = c(t); return [p[0], p[1] - 0.06, p[2] + 0.04]; }, 0.4, 0.01));
    [0.12, 0.45, 0.78].forEach(function (t) { var p = c(t); parts.push(S.sphere(p, 0.09, 2), S.cyl(p, add(p, [0, 0.35, 0]), 0.012, 2)); });
    var e = c(1);
    parts.push(S.tube(function (t) {
      var a = t * TAU, x = 16 * Math.pow(Math.sin(a), 3), y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
      return [e[0] + x * 0.017, e[1] + 0.4 + y * 0.017, e[2]];
    }, 0.025, 2));
    return parts;
  });

  // Mama Journey QR code: the same 41 × 41 modules as the real code (read from the
  // group's slide image), so the dots land exactly where the scannable code appears
  D('qr', function (S) {
    var R = [
      '11111110101010010110011001010011001111111',
      '10000010110101001000001101110100101000001',
      '10111010011001010111000101000100001011101',
      '10111010100001000101100101111101001011101',
      '10111010111111101100111111111000001011101',
      '10000010100100010110110001111001001000001',
      '11111110101010101010101010101010101111111',
      '00000000000011010011001100011111000000000',
      '00010010000000000100001010111001000111011',
      '11010001100011001111111000101100111001111',
      '00011010111110010111101010000001000111110',
      '01110101100010011100001101111010010010111',
      '00110110111100000001000000010101101101010',
      '01010101111001011010101000111010111100100',
      '00110110100000110011010001100101001100011',
      '01001101111100100000100110010110101001010',
      '11001010101101010000000001101100100100001',
      '01010001011010110000000000001100001100111',
      '00101010100001000001110001000100011011111',
      '11110000001111110001100001100000100101001',
      '00101010111101000010010000011101011110101',
      '11100100000001110001110001101100111100011',
      '01001011101000110000000001101111011100110',
      '00011101111101010000000000001001101110110',
      '11111011110111100000000000001100101001001',
      '00011100001111101000111100100101010001010',
      '11100011101110001000100101100010110100011',
      '11101000011001101111110101011100111010011',
      '11001010101001000100101111000110011100000',
      '01100101010110110110101000011001110001011',
      '10011010100110001000101001111010000011111',
      '00001100010100111001110110000110010110011',
      '10111110100110001001100100111000111111111',
      '00000000101111100001010011001101100011011',
      '11111110000110000010110001100010101011010',
      '10000010010001101100111001100010100011110',
      '10111010001100111001110100111010111110010',
      '10111010110111000100010111100111111010100',
      '10111010010100000111110111101101100011001',
      '10000010000000010110011000001101101101010',
      '11111110011100111010000011111100110111010'
    ];
    var n = R.length, m = 2 / n, parts = [];
    R.forEach(function (row, i) {
      for (var j = 0; j < n; j++) if (row.charAt(j) === '1') parts.push(S.rect([-1 + (j + 0.5) * m, 1 - (i + 0.5) * m, 0], [m * 0.82, m * 0.82], 1));
    });
    return parts;
  });

  // A stack of books (references)
  D('books', function (S, r) {
    var parts = [], y = -0.6;
    [[1.1, 0.2, 0.75], [1.0, 0.16, 0.7], [1.15, 0.22, 0.78], [0.95, 0.15, 0.68], [1.05, 0.18, 0.72]].forEach(function (b, i) {
      var ry = (r() - 0.5) * 0.35, c = [(r() - 0.5) * 0.08, y + b[1] / 2, 0];
      parts.push(S.tf(S.box([0, 0, 0], b, 1), { rot: [0, ry, 0], pos: c }));
      for (var k = 1; k < 6; k++) {
        var yy = -b[1] / 2 + b[1] * k / 6;
        parts.push(S.tf(S.seg([b[0] / 2 + 0.002, yy, -b[2] / 2 + 0.02], [b[0] / 2 + 0.002, yy, b[2] / 2 - 0.02], 0.15, 0.003), { rot: [0, ry, 0], pos: c }));
      }
      y += b[1] + 0.012;
    });
    return parts;
  });
})();
