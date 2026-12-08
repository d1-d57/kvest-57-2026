(() => {
  const vectorSub = (a, b) => a.map((value, i) => value - b[i]);
  const vectorAdd = (a, b) => a.map((value, i) => value + b[i]);
  const scaleVector = (v, s) => v.map(value => value * s);
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const unit = v => scaleVector(v, 1 / Math.hypot(...v));
  const edgeId = (a, b) => a < b ? `${a},${b}` : `${b},${a}`;
  const clampPitch = value => Math.max(-1.48, Math.min(1.48, value));

  const vertexSource = `
    precision mediump float;
    attribute vec3 aPosition, aNormal, aColor;
    uniform mat3 uView;
    uniform vec2 uScale;
    uniform float uPerspective;
    varying vec3 vNormal, vColor, vPosition, vViewPosition;
    void main() {
      vec3 p = uView * aPosition;
      gl_Position = vec4(p.xy * uScale, -p.z * 0.29, 1.0 - p.z * uPerspective);
      vNormal = uView * aNormal;
      vColor = aColor;
      vPosition = aPosition;
      vViewPosition = p;
    }`;
  const fragmentSource = `
    precision mediump float;
    varying vec3 vNormal, vColor, vPosition, vViewPosition;
    void main() {
      vec3 n = normalize(vNormal);
      if (!gl_FrontFacing) n = -n;
      vec3 light = normalize(vec3(-2.1,3.6,4.7) - vViewPosition);
      float diffuse = max(dot(light, n), 0.0);
      float texture = cos(vPosition.x * 105.0) * sin(vPosition.y * 97.0) * 0.007;
      gl_FragColor = vec4(vColor * (0.56 + 0.46 * diffuse + texture), 1.0);
    }`;

  function program(gl) {
    function shader(type, source) {
      const result = gl.createShader(type);
      gl.shaderSource(result, source);
      gl.compileShader(result);
      if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(result));
      return result;
    }
    const result = gl.createProgram();
    const vert = shader(gl.VERTEX_SHADER, vertexSource);
    const frag = shader(gl.FRAGMENT_SHADER, fragmentSource);
    gl.attachShader(result, vert);
    gl.attachShader(result, frag);
    gl.linkProgram(result);
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(result));
    return result;
  }

  function buffer(gl, values) {
    const storage = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, storage);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
    return {storage, count: values.length / 9};
  }

  function addJoint(target, center, radius, color) {
    function point(ring, sector) {
      const theta = ring * Math.PI / 6;
      const phi = sector * Math.PI / 5;
      const n = [Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta)];
      target.push(...vectorAdd(center, scaleVector(n, radius)), ...n, ...color);
    }
    for (let ring = 0; ring < 6; ring++) {
      for (let side = 0; side < 10; side++) {
        point(ring, side);
        point(ring + 1, side);
        point(ring + 1, side + 1);
        point(ring, side);
        point(ring + 1, side + 1);
        point(ring, side + 1);
      }
    }
  }

  function buildMesh(gl, mesh) {
    const center = mesh.center || [0, 1, 2].map(axis => {
      const coords = mesh.points.map(p => p[axis]);
      return (Math.min(...coords) + Math.max(...coords)) / 2;
    });
    const points = mesh.points.map(p => vectorSub(p, center));
    const surfaces = [], rods = [], joints = [];
    for (const [index, face] of mesh.faces.entries()) {
      const [a, b, c] = face.map(i => points[i]);
      const normal = unit(cross(vectorSub(b, a), vectorSub(c, a)));
      for (let j = 1; j < face.length - 1; j++) {
        for (const i of [face[0], face[j], face[j + 1]]) {
          const color = i === mesh.recess ? scaleVector(mesh.colors[index], 0.54) : mesh.colors[index];
          surfaces.push(...points[i], ...normal, ...color);
        }
      }
    }
    const accents = new Set(mesh.accents.map(([a, b]) => edgeId(a, b)));
    for (const [a, b] of mesh.edges) {
      const axis = unit(vectorSub(points[b], points[a]));
      const u = unit(cross(axis, Math.abs(axis[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0]));
      const v = cross(axis, u);
      const color = accents.has(edgeId(a, b)) ? [0.50, 0.25, 0.16] : [0.34, 0.28, 0.20];
      for (let i = 0; i < 8; i++) {
        const normals = [i, i + 1].map(j =>
          vectorAdd(scaleVector(u, Math.cos(j * Math.PI / 4)), scaleVector(v, Math.sin(j * Math.PI / 4)))
        );
        for (const [node, dir] of [[a, 0], [a, 1], [b, 0], [b, 0], [a, 1], [b, 1]]) {
          const n = normals[dir];
          rods.push(...vectorAdd(points[node], scaleVector(n, 0.014)), ...n, ...color);
        }
      }
    }
    for (const [index, point] of points.entries()) {
      const marked = index === 0 && accents.size;
      const color = marked ? [0.98, 0.76, 0.46] : [0.91, 0.70, 0.40];
      addJoint(joints, point, marked ? 0.044 : 0.035,
               index === mesh.recess ? scaleVector(color, 0.72) : color);
    }
    const [ex, ey, ez] = mesh.eye;
    return {
      faces: buffer(gl, surfaces), rods: buffer(gl, rods), joints: buffer(gl, joints),
      radius: Math.max(...points.map(p => Math.hypot(...p))),
      yaw: Math.atan2(ex, -ey), pitch: Math.atan2(ez, Math.hypot(ex, ey)),
    };
  }

  function camera(yaw, pitch) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const h = Math.sin(pitch), g = Math.cos(pitch);
    return new Float32Array([c, -s*h, s*g, s, c*h, -c*g, 0, g, h]);
  }

  let wireframe = false;
  const viewers = [];
  function install(panel, data) {
    const canvas = panel.querySelector('canvas');
    let gl = canvas.getContext('webgl', {alpha: false, antialias: true, depth: true});
    if (!gl) return;
    const shader = program(gl);
    gl.useProgram(shader);
    const attrs = ['aPosition', 'aNormal', 'aColor'].map(key => gl.getAttribLocation(shader, key));
    attrs.forEach(attribute => gl.enableVertexAttribArray(attribute));
    const view = gl.getUniformLocation(shader, 'uView');
    const lens = gl.getUniformLocation(shader, 'uScale');
    const perspective = gl.getUniformLocation(shader, 'uPerspective');
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.925, 0.942, 0.893, 1);
    const models = data.map(model => buildMesh(gl, model));
    const span = Math.max(...models.map(model => model.radius));
    let yaw = 0, pitch = 0, drag, queued = false;

    function drawBatch(batch) {
      gl.bindBuffer(gl.ARRAY_BUFFER, batch.storage);
      attrs.forEach((attribute, index) => gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 36, index * 12));
      gl.drawArrays(gl.TRIANGLES, 0, batch.count);
    }

    function refresh() {
      queued = false;
      if (!gl || gl.isContextLost()) return;
      const {width, height} = panel.getBoundingClientRect();
      if (!width || !height) return;
      const density = Math.min(window.devicePixelRatio || 1, 1.75, 1100 / width);
      const w = Math.round(width * density);
      const h = Math.round(height * density);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const slot = Math.floor(w / models.length);
      const aspect = slot / h;
      const zoom = (models.length === 1 ? 0.92 : 0.80) * Math.min(aspect, 1) / span;
      gl.uniform1f(perspective, 0.25 / span);
      for (const [index, model] of models.entries()) {
        gl.viewport(index * slot, 0, slot, h);
        gl.uniformMatrix3fv(view, false, camera(model.yaw + yaw, clampPitch(model.pitch + pitch)));
        gl.uniform2f(lens, zoom / aspect, zoom);
        if (!wireframe) drawBatch(model.faces);
        drawBatch(model.rods);
        drawBatch(model.joints);
      }
      panel.classList.add('model-ready');
      canvas.removeAttribute('aria-hidden');
    }

    function redraw() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(refresh);
    }
    canvas.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      drag = [event.pointerId, event.clientX, event.clientY];
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag[0]) return;
      yaw -= (event.clientX - drag[1]) * 0.011;
      pitch = clampPitch(pitch + (event.clientY - drag[2]) * 0.011);
      drag = [event.pointerId, event.clientX, event.clientY];
      redraw();
    });
    canvas.addEventListener('lostpointercapture', () => { drag = undefined; });
    canvas.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Home') yaw = pitch = 0;
      if (event.key === 'ArrowLeft') yaw += 0.22;
      if (event.key === 'ArrowRight') yaw -= 0.22;
      if (event.key === 'ArrowUp') pitch = clampPitch(pitch + 0.18);
      if (event.key === 'ArrowDown') pitch = clampPitch(pitch - 0.18);
      redraw();
    });
    panel.querySelector('.model-turn').addEventListener('click', () => { yaw += Math.PI / 7; redraw(); });
    const observer = new ResizeObserver(redraw);
    observer.observe(panel);
    canvas.addEventListener('webglcontextlost', () => {
      gl = null;
      panel.classList.remove('model-ready');
      canvas.setAttribute('aria-hidden', 'true');
      observer.disconnect();
    });
    viewers.push(redraw);
    redraw();
  }

  const meshes = window.stationMeshes;
  const mode = document.querySelector('.model-mode');
  for (const panel of document.querySelectorAll('.model-panel')) {
    if (!meshes?.[panel.dataset.model]) continue;
    try { install(panel, meshes[panel.dataset.model]); }
    catch (error) { console.warn('Открыт неподвижный вид модели', error); }
  }
  if (!viewers.length) return;
  mode.hidden = false;
  mode.addEventListener('click', () => {
    wireframe = !wireframe;
    mode.setAttribute('aria-pressed', String(wireframe));
    viewers.forEach(refresh => refresh());
  });
})();
