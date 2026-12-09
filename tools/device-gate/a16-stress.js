// Injected into a single active collector page before the City entry script.
(() => {
  const { axis, step } = window.__a16StressRequest;
  const bytes = axis === 'pixels' ? 0 : step * 1024 * 1024;
  const proof = { axis, step, bytes: 0, verifiedChunks: 0, error: null };
  window.__a16StressProof = proof;
  if (axis === 'heap') {
    const arrays = [];
    window.__a16StressResources = arrays;
    try {
      // Keep V8-managed double elements on the JS heap. Typed-array backing
      // stores are external memory and would exercise a different budget.
      for (let offset = 0; offset < bytes; offset += 4 * 1024 * 1024) {
        arrays.push(new Array(Math.min(4 * 1024 * 1024, bytes - offset) / 8).fill(1.125));
      }
      Object.defineProperties(proof, {
        bytes: { enumerable: true, get: () => arrays.reduce((total, array) => total + array.length * 8, 0) },
        verifiedChunks: { enumerable: true, get: () => arrays.filter(array => array[0] === 1.125 && array.at(-1) === 1.125).length },
      });
    } catch (error) {
      proof.error = error.message;
    }
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const gl = canvas.getContext('webgl2', { antialias: false });
  const resources = [];
  // Keep the independent context and allocations reachable until this tab closes.
  window.__a16StressResources = { canvas, resources };
  if (!gl) {
    proof.error = 'WebGL2 unavailable';
    return;
  }
  canvas.addEventListener('webglcontextlost', () => { proof.error = 'stress context lost'; });
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const pixel = new Uint8Array(4);
  try {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, 'attribute vec2 position; void main(){ gl_Position=vec4(position,0.,1.); gl_PointSize=1.; }'],
      [gl.FRAGMENT_SHADER, 'precision mediump float; void main(){ gl_FragColor=vec4(1.,0.,0.,1.); }'],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      check(gl.getShaderParameter(shader, gl.COMPILE_STATUS), gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    check(gl.getProgramParameter(program, gl.LINK_STATUS), gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    const framebuffer = gl.createFramebuffer();
    const payload = new Uint32Array(1024 * 1024);
    const data = new Uint8Array(payload.buffer);
    let random = 0x23456789;
    for (let offset = 0; offset < bytes; offset += data.length) {
      for (let i = 0; i < payload.length; i++) {
        random ^= random << 13;
        random ^= random >>> 17;
        random ^= random << 5;
        payload[i] = random;
      }
      const size = Math.min(data.length, bytes - offset);
      const chunk = data.subarray(0, size);
      if (axis === 'geometry') {
        // A vertex at the start and end of each buffer, with known data in between.
        chunk.fill(0, 0, 2);
        chunk.fill(0, size - 2);
        const buffer = gl.createBuffer();
        resources.push(buffer);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, chunk, gl.STATIC_DRAW);
        check(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE) === size, 'buffer size mismatch');
        for (const vertex of [0, size - 2]) {
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.vertexAttribPointer(position, 2, gl.BYTE, false, 0, vertex);
          gl.drawArrays(gl.POINTS, 0, 1);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          check(pixel[0] === 255, 'geometry draw readback failed');
        }
      } else {
        const width = 1024;
        const height = size / (width * 4);
        const texture = gl.createTexture();
        resources.push(texture);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, chunk);
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        check(gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE, 'texture framebuffer incomplete');
        for (const [x, y, start] of [[0, 0, 0], [width - 1, height - 1, size - 4]]) {
          gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          check(pixel.every((value, i) => value === chunk[start + i]), 'texture readback failed');
        }
      }
      check(gl.getError() === gl.NO_ERROR && !gl.isContextLost(), 'WebGL storage or readback error');
      proof.bytes += size;
      proof.verifiedChunks++;
    }
    gl.finish();
    check(gl.getError() === gl.NO_ERROR && !gl.isContextLost(), 'WebGL completion failed');
  } catch (error) {
    proof.error = error.message;
  }
})();
