'use strict';

/* =====================================================================
   PBR 재질: 배경 도트에 표면 요철(노멀), 거칠기, 금속성을 입히고
   전등과 초롱, 표창 빛을 실시간으로 비춘다. WebGL이 없으면 원래 그림을 쓴다.
   ===================================================================== */
const PBR = (() => {
  const MAX = 10, canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return { ready: false, add() {}, draw() { return null; } };

  const VS = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';
  const FS = `
    precision highp float;
    uniform sampler2D albedo, surface; uniform vec2 size, view, offset;
    uniform vec3 ambient, sun, sunDir; uniform vec4 lamp[${MAX}]; uniform vec3 lampColor[${MAX}];
    const float PI = 3.14159265;
    // Cook-Torrance: GGX 분포, Smith 차폐, Schlick 프레넬
    vec3 shade(vec3 base, vec3 n, vec3 l, vec3 light, float rough, float metal) {
      vec3 v = vec3(0., 0., 1.), h = normalize(l + v);
      float nl = max(dot(n, l), 0.), nv = max(dot(n, v), .05), nh = max(dot(n, h), 0.), a = rough * rough, a2 = a * a;
      float d = nh * nh * (a2 - 1.) + 1., D = a2 / (PI * d * d), k = (rough + 1.) * (rough + 1.) / 8.;
      float G = nl / (nl * (1. - k) + k) * nv / (nv * (1. - k) + k);
      vec3 f0 = mix(vec3(.04), base, metal), F = f0 + (1. - f0) * pow(1. - max(dot(h, v), 0.), 5.);
      vec3 spec = D * G * F / (4. * nv * max(nl, .001) + .001);
      return ((1. - F) * (1. - metal * .75) * base / PI + min(spec, vec3(3.))) * light * nl * PI;
    }
    void main() {
      vec2 px = floor(vec2(gl_FragCoord.x, view.y - gl_FragCoord.y)) + offset, uv = (px + .5) / size;
      if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) { gl_FragColor = vec4(0.); return; }
      vec4 tex = texture2D(albedo, uv), m = texture2D(surface, uv);
      if (tex.a < .02) { gl_FragColor = vec4(0.); return; }
      vec3 base = pow(tex.rgb, vec3(2.2)), n = vec3(m.xy * 2. - 1., 0.); n.z = sqrt(max(.05, 1. - dot(n.xy, n.xy)));
      vec3 color = base * ambient + shade(base, n, normalize(sunDir), sun, m.z, m.w);
      for (int i = 0; i < ${MAX}; i++) {
        if (lamp[i].w <= 0.) continue;
        vec3 to = vec3(lamp[i].xy - px, lamp[i].z); float far = length(to), fade = max(0., 1. - far / lamp[i].w);
        color += shade(base, n, to / far, lampColor[i] * fade * fade, m.z, m.w);
      }
      color = pow(color / (1. + color * .12), vec3(1. / 2.2));
      float dither = mod(px.x + px.y * 2., 4.) / 4. - .375;            // 도트 느낌을 지키려고 색 단계를 줄인다
      color = floor(color * 26. + .5 + dither * .7) / 26.;
      gl_FragColor = vec4(clamp(color, 0., 1.) * tex.a, tex.a);
    }`;
  const make = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  try { gl.attachShader(prog, make(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link'); }
  catch (e) { console.warn('PBR을 끄고 기본 그림을 사용합니다.', e); return { ready: false, add() {}, draw() { return null; } }; }
  gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['albedo', 'surface', 'size', 'view', 'offset', 'ambient', 'sun', 'sunDir', 'lamp', 'lampColor'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
  gl.uniform1i(U.albedo, 0); gl.uniform1i(U.surface, 1);
  const maps = {};

  function texture(unit, w, h, data) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    return t;
  }

  return {
    ready: true,
    // mats: [x, 지면 기준 높이, 너비, 높이, 거칠기, 금속성]
    add(name, art, ground, mats, light) {
      const w = art.width, h = art.height; if (Math.max(w, h) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return;
      const px = art.getContext('2d').getImageData(0, 0, w, h).data, rough = new Uint8Array(w * h).fill(222), metal = new Uint8Array(w * h);
      mats.forEach(([x, top, mw, mh, r, m]) => { for (let j = Math.max(0, ground - top); j < Math.min(h, ground - top + mh); j++) for (let i = Math.max(0, x); i < Math.min(w, x + mw); i++) { rough[j * w + i] = r * 255; metal[j * w + i] = m * 255; } });
      const rnd = seeded(4242), high = new Float32Array(w * h), out = new Uint8Array(w * h * 4), skin = new Uint8Array(px.length);
      for (let k = 0; k < w * h; k++) {
        const y = k / w | 0, isMetal = metal[k] > 100, grain = isMetal ? ((y * 7 + (rnd() * 2 | 0)) % 5 - 2) * .012 : (rnd() - .5) * .13; // 금속은 결, 벽돌과 콘크리트는 거친 알갱이
        const lum = (px[k * 4] * .3 + px[k * 4 + 1] * .59 + px[k * 4 + 2] * .11) / 255, solid = lum > .14 ? 1 : 0;
        high[k] = lum * .75 + grain * solid;
        for (let c = 0; c < 3; c++) skin[k * 4 + c] = Math.max(0, Math.min(255, px[k * 4 + c] * (1 + grain * .75 * solid))); skin[k * 4 + 3] = px[k * 4 + 3];
      }
      const H = (x, y) => high[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
      for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
        const nx = Math.max(-.75, Math.min(.75, (H(x - 1, y) - H(x + 1, y)) * 1.5)), ny = Math.max(-.75, Math.min(.75, (H(x, y - 1) - H(x, y + 1)) * 1.5));
        out[k * 4] = (nx * .5 + .5) * 255; out[k * 4 + 1] = (ny * .5 + .5) * 255; out[k * 4 + 2] = rough[k]; out[k * 4 + 3] = Math.max(1, metal[k]);
      }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      maps[name] = { w, h, light, albedo: texture(0, w, h, skin), surface: texture(1, w, h, out) };
    },
    draw(name, vw, vh, ox, oy, lamps) {
      const m = maps[name]; if (!m || gl.isContextLost()) return null;
      if (canvas.width !== vw || canvas.height !== vh) { canvas.width = vw; canvas.height = vh; }
      gl.viewport(0, 0, vw, vh); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.albedo); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m.surface);
      gl.uniform2f(U.size, m.w, m.h); gl.uniform2f(U.view, vw, vh); gl.uniform2f(U.offset, ox, oy);
      gl.uniform3fv(U.ambient, m.light.ambient); gl.uniform3fv(U.sun, m.light.sun); gl.uniform3fv(U.sunDir, m.light.dir);
      const mid = ox + vw / 2, use = lamps.filter((l) => l.x > ox - l.r && l.x < ox + vw + l.r).sort((a, b) => Math.abs(a.x - mid) - Math.abs(b.x - mid)).slice(0, MAX);
      const pos = new Float32Array(MAX * 4), col = new Float32Array(MAX * 3); use.forEach((l, i) => { pos.set([l.x, l.y, l.z || 26, l.r], i * 4); col.set(l.c, i * 3); });
      gl.uniform4fv(U.lamp, pos); gl.uniform3fv(U.lampColor, col); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); return canvas;
    }
  };
})();
