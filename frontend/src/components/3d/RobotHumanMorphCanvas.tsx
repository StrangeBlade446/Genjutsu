import React, { useEffect, useRef, useState } from "react";

interface RobotHumanMorphCanvasProps {
  morphProgress?: number; // 0.0 (Robot) to 1.0 (Human)
  onMorphChange?: (val: number) => void;
  className?: string;
  autoMorph?: boolean;
}

export const RobotHumanMorphCanvas: React.FC<RobotHumanMorphCanvasProps> = ({
  morphProgress: externalMorph,
  onMorphChange,
  className = "",
  autoMorph = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [glSupported, setGlSupported] = useState<boolean>(true);
  const [localMorph, setLocalMorph] = useState<number>(externalMorph ?? 0.0);
  const [isAutoActive, setIsAutoActive] = useState<boolean>(autoMorph);
  const [fps, setFps] = useState<number>(60);

  const morphRef = useRef<number>(localMorph);
  const isAutoRef = useRef<boolean>(isAutoActive);

  useEffect(() => {
    if (externalMorph !== undefined) {
      setLocalMorph(externalMorph);
      morphRef.current = externalMorph;
    }
  }, [externalMorph]);

  useEffect(() => {
    isAutoRef.current = isAutoActive;
  }, [isAutoActive]);

  const mouseRef = useRef<{ x: number; y: number; targetX: number; targetY: number }>({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // Initialize WebGL context (WebGL 2 with WebGL 1 fallback)
    const gl =
      canvas.getContext("webgl2", {
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      }) ||
      canvas.getContext("webgl", {
        antialias: true,
        alpha: true,
      });

    if (!gl) {
      setGlSupported(false);
      return;
    }

    let animationFrameId: number;
    let startTime = performance.now();
    let lastFpsTime = startTime;
    let frameCount = 0;

    // Shaders
    const vsSource = `
      attribute vec3 a_posRobot;
      attribute vec3 a_posHuman;
      attribute vec3 a_normalRobot;
      attribute vec3 a_normalHuman;
      attribute float a_type; // 0=skin/panel, 1=eyes, 2=joints/seams, 3=neck

      uniform mat4 u_mvp;
      uniform mat4 u_modelView;
      uniform mat3 u_normalMat;
      uniform float u_morph;
      uniform float u_time;

      varying vec3 v_normal;
      varying vec3 v_viewPos;
      varying float v_type;
      varying float v_localMorph;
      varying vec3 v_worldPos;

      void main() {
        // Height-based organic wavefront transition
        // Sweeps organically from chin/jaw upwards to forehead
        float heightFactor = (a_posRobot.y + 1.2) * 0.42;
        float localM = clamp((u_morph * 1.5 - heightFactor) / 0.4, 0.0, 1.0);
        
        // Linear mix between robot and human coordinates
        vec3 morphedPos = mix(a_posRobot, a_posHuman, localM);
        vec3 morphedNormal = normalize(mix(a_normalRobot, a_normalHuman, localM));

        // Ionization wavefront pulse displacement at the transition border
        float waveEdge = sin(localM * 3.14159265);
        morphedPos += morphedNormal * (waveEdge * 0.035);

        // Breathing idle motion
        float breathe = sin(u_time * 1.8) * 0.012;
        morphedPos.y += breathe;

        vec4 viewPos4 = u_modelView * vec4(morphedPos, 1.0);
        v_viewPos = viewPos4.xyz;
        v_normal = normalize(u_normalMat * morphedNormal);
        v_type = a_type;
        v_localMorph = localM;
        v_worldPos = morphedPos;

        gl_Position = u_mvp * vec4(morphedPos, 1.0);
      }
    `;

    const fsSource = `
      precision mediump float;

      varying vec3 v_normal;
      varying vec3 v_viewPos;
      varying float v_type;
      varying float v_localMorph;
      varying vec3 v_worldPos;

      uniform float u_time;
      uniform float u_morph;

      void main() {
        vec3 N = normalize(v_normal);
        vec3 V = normalize(-v_viewPos);
        vec3 L = normalize(vec3(0.6, 0.9, 0.8)); // Key light
        vec3 Lfill = normalize(vec3(-0.7, -0.2, 0.5)); // Fill light

        float diffKey = max(dot(N, L), 0.0);
        float diffFill = max(dot(N, Lfill), 0.0) * 0.35;
        float diffuse = diffKey + diffFill;

        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 32.0);

        // 1. MATERIAL PROFILES
        // Robot State: Brushed Titanium Silver (#AEB8C3 / #E4E7EC)
        vec3 robotBase = vec3(0.68, 0.72, 0.76);
        if (v_type == 2.0) {
          // Dark titanium seams
          robotBase = vec3(0.12, 0.14, 0.16);
        } else if (v_type == 1.0) {
          // Robotic Crimson Eye Sensor
          robotBase = vec3(0.77, 0.17, 0.23);
        }
        vec3 robotCol = robotBase * (0.3 + diffuse * 0.7) + vec3(0.9) * spec * 0.6;

        // Human State: Warm Biological Dermis (#F2CEB2)
        vec3 humanBase = vec3(0.93, 0.78, 0.68);
        if (v_type == 1.0) {
          // Living Human Ocular Iris
          humanBase = vec3(0.18, 0.15, 0.14);
        } else if (v_type == 2.0) {
          // Soft contour shadows
          humanBase = vec3(0.85, 0.68, 0.58);
        }
        // Subsurface scattering warmth approximation
        float sss = smoothstep(0.0, 0.5, dot(V, -L)) * 0.25;
        vec3 humanCol = humanBase * (0.4 + diffuse * 0.6) + vec3(0.85, 0.2, 0.2) * sss + vec3(0.4) * pow(spec, 0.3) * 0.15;

        // 2. ORGANIC BLEND
        vec3 finalCol = mix(robotCol, humanCol, v_localMorph);

        // 3. ENERGETIC TRANSITION WAVEFRONT (Crimson Ionization Seam)
        float waveEdge = sin(v_localMorph * 3.14159265);
        if (waveEdge > 0.15) {
          vec3 crimsonGlow = vec3(0.77, 0.17, 0.23) * 1.5;
          finalCol = mix(finalCol, crimsonGlow, waveEdge * 0.75);
        }

        // Rim lighting / Fresnel sheen (Crisp, clean futuristic edge)
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);
        finalCol += vec3(0.8, 0.85, 0.9) * fresnel * 0.25;

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `;

    function createShader(glCtx: WebGLRenderingContext, type: number, source: string) {
      const shader = glCtx.createShader(type);
      if (!shader) return null;
      glCtx.shaderSource(shader, source);
      glCtx.compileShader(shader);
      if (!glCtx.getShaderParameter(shader, glCtx.COMPILE_STATUS)) {
        console.error("Shader compile error:", glCtx.getShaderInfoLog(shader));
        glCtx.deleteShader(shader);
        return null;
      }
      return shader;
    }

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vsSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fsSource);
    if (!vertexShader || !fragmentShader) {
      setGlSupported(false);
      return;
    }

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Program link error:", gl.getProgramInfoLog(program));
      return;
    }

    gl.useProgram(program);

    // Locations
    const posRobotLoc = gl.getAttribLocation(program, "a_posRobot");
    const posHumanLoc = gl.getAttribLocation(program, "a_posHuman");
    const normRobotLoc = gl.getAttribLocation(program, "a_normalRobot");
    const normHumanLoc = gl.getAttribLocation(program, "a_normalHuman");
    const typeLoc = gl.getAttribLocation(program, "a_type");

    const mvpLoc = gl.getUniformLocation(program, "u_mvp");
    const modelViewLoc = gl.getUniformLocation(program, "u_modelView");
    const normalMatLoc = gl.getUniformLocation(program, "u_normalMat");
    const morphLoc = gl.getUniformLocation(program, "u_morph");
    const timeLoc = gl.getUniformLocation(program, "u_time");

    // PROCEDURAL 3D MESH TOPOLOGY GENERATION
    // Constructing a detailed humanoid head & collar mesh with dual coordinate sets
    const posRobot: number[] = [];
    const posHuman: number[] = [];
    const normRobot: number[] = [];
    const normHuman: number[] = [];
    const types: number[] = [];
    const indices: number[] = [];

    // Helper: Add 3D vertex
    function addVertex(
      rPos: [number, number, number],
      hPos: [number, number, number],
      rNorm: [number, number, number],
      hNorm: [number, number, number],
      elemType: number
    ): number {
      const idx = posRobot.length / 3;
      posRobot.push(...rPos);
      posHuman.push(...hPos);
      normRobot.push(...rNorm);
      normHuman.push(...hNorm);
      types.push(elemType);
      return idx;
    }

    // Helper: Add Quad
    function addQuad(i1: number, i2: number, i3: number, i4: number) {
      indices.push(i1, i2, i3);
      indices.push(i1, i3, i4);
    }

    // Generate Head Shell via Ellipsoidal Morph Topology
    const rings = 18;
    const segments = 22;

    for (let r = 0; r <= rings; r++) {
      const phi = (r / rings) * Math.PI; // 0 to PI
      const yNorm = Math.cos(phi);
      const ringRadius = Math.sin(phi);

      for (let s = 0; s <= segments; s++) {
        const theta = (s / segments) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        // 1. Robot Parameters: Segmented, angular, faceted titanium panels
        const isFaceZone = yNorm > -0.6 && yNorm < 0.6 && sinT > -0.3;
        const panelCrease = Math.sin(theta * 6.0) * 0.035 + Math.cos(phi * 8.0) * 0.025;
        
        let rx = cosT * ringRadius * (0.85 + panelCrease);
        let ry = yNorm * 1.15;
        let rz = sinT * ringRadius * (1.05 + panelCrease);

        // Stepped jawline for robot
        if (yNorm < -0.3 && sinT > 0.0) {
          rx *= 0.88;
          rz *= 1.12;
        }

        // 2. Human Parameters: Smooth, biological, anatomical facial curves
        let hx = cosT * ringRadius * 0.82;
        let hy = yNorm * 1.12;
        let hz = sinT * ringRadius * 0.98;

        // Human nose bridge protrusion
        if (yNorm > -0.15 && yNorm < 0.25 && sinT > 0.85) {
          hz += 0.22 * (1.0 - Math.abs(yNorm - 0.05) * 4.0);
          hx *= 0.65;
        }

        // Human eye socket indentation
        if (yNorm > 0.25 && yNorm < 0.45 && Math.abs(cosT) > 0.25 && Math.abs(cosT) < 0.65 && sinT > 0.6) {
          hz -= 0.12;
        }

        // Human cheekbone elevation
        if (yNorm > 0.05 && yNorm < 0.3 && Math.abs(cosT) > 0.5 && Math.abs(cosT) < 0.85 && sinT > 0.4) {
          hx *= 1.08;
          hz += 0.06;
        }

        // Normals
        const rNorm: [number, number, number] = [
          rx + (Math.sin(theta * 6.0) * 0.2),
          ry,
          rz + (Math.cos(phi * 8.0) * 0.2),
        ];
        const hNorm: [number, number, number] = [hx, hy, hz];

        // Type: 1 for eyes, 2 for panel seam edges, 0 for skin
        let vType = 0.0;
        if (yNorm > 0.28 && yNorm < 0.42 && Math.abs(cosT) > 0.32 && Math.abs(cosT) < 0.55 && sinT > 0.7) {
          vType = 1.0; // Eyes
        } else if (r % 3 === 0 || s % 3 === 0) {
          vType = 2.0; // Mechanical panel seam line
        }

        addVertex([rx, ry, rz], [hx, hy, hz], rNorm, hNorm, vType);
      }
    }

    // Connect quads
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < segments; s++) {
        const i1 = r * (segments + 1) + s;
        const i2 = (r + 1) * (segments + 1) + s;
        const i3 = (r + 1) * (segments + 1) + (s + 1);
        const i4 = r * (segments + 1) + (s + 1);
        addQuad(i1, i2, i3, i4);
      }
    }

    // Upload to WebGL Buffers
    const posRobotBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posRobotBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(posRobot), gl.STATIC_DRAW);

    const posHumanBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posHumanBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(posHuman), gl.STATIC_DRAW);

    const normRobotBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normRobotBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normRobot), gl.STATIC_DRAW);

    const normHumanBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normHumanBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normHuman), gl.STATIC_DRAW);

    const typeBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, typeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(types), gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    // Matrix Math
    function identity(): number[] {
      return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    }

    function perspective(fovy: number, aspect: number, near: number, far: number): number[] {
      const f = 1.0 / Math.tan(fovy / 2);
      const nf = 1 / (near - far);
      return [
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0,
      ];
    }

    function multiply(a: number[], b: number[]): number[] {
      const out = new Array(16).fill(0);
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          out[i * 4 + j] =
            a[i * 4 + 0] * b[0 * 4 + j] +
            a[i * 4 + 1] * b[1 * 4 + j] +
            a[i * 4 + 2] * b[2 * 4 + j] +
            a[i * 4 + 3] * b[3 * 4 + j];
        }
      }
      return out;
    }

    function rotateY(m: number[], angle: number): number[] {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      return multiply(m, [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
    }

    function rotateX(m: number[], angle: number): number[] {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      return multiply(m, [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
    }

    function translate(m: number[], x: number, y: number, z: number): number[] {
      return multiply(m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
    }

    // Resize
    const resizeCanvas = () => {
      if (!canvas || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    // Mouse movement
    const handleMouseMove = (e: MouseEvent) => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      mouseRef.current.targetX = x;
      mouseRef.current.targetY = y;
    };

    window.addEventListener("mousemove", handleMouseMove);

    // RENDER LOOP
    const render = (now: number) => {
      const elapsed = (now - startTime) * 0.001;

      // FPS tracking
      frameCount++;
      if (now - lastFpsTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (now - lastFpsTime)));
        frameCount = 0;
        lastFpsTime = now;
      }

      // Auto Morph Oscillation if enabled
      if (isAutoRef.current && !prefersReducedMotion) {
        // Smooth sine wave between 0.0 and 1.0 (8-second cycle)
        const autoVal = (Math.sin(elapsed * 0.75 - Math.PI / 2) + 1.0) * 0.5;
        morphRef.current = autoVal;
        setLocalMorph(autoVal);
        onMorphChange?.(autoVal);
      }

      // Mouse smoothing
      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.05;
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.05;

      // WebGL State
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.clearColor(0.0, 0.0, 0.0, 0.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(program);

      // Matrices
      const aspect = canvas.width / canvas.height;
      const proj = perspective((42 * Math.PI) / 180, aspect, 0.1, 50.0);

      let modelView = identity();
      modelView = translate(modelView, 0.0, -0.05, -3.8);

      // Camera parallax
      const pitch = mouseRef.current.y * 0.22;
      const yaw = (prefersReducedMotion ? 0.0 : Math.sin(elapsed * 0.3) * 0.08) + mouseRef.current.x * 0.38;

      modelView = rotateX(modelView, pitch);
      modelView = rotateY(modelView, yaw);

      const mvp = multiply(proj, modelView);
      gl.uniformMatrix4fv(mvpLoc, false, new Float32Array(mvp));
      gl.uniformMatrix4fv(modelViewLoc, false, new Float32Array(modelView));

      // Normal matrix (top-left 3x3 of modelView)
      const normalMat = [
        modelView[0], modelView[1], modelView[2],
        modelView[4], modelView[5], modelView[6],
        modelView[8], modelView[9], modelView[10],
      ];
      gl.uniformMatrix3fv(normalMatLoc, false, new Float32Array(normalMat));

      // Uniforms
      gl.uniform1f(morphLoc, morphRef.current);
      gl.uniform1f(timeLoc, elapsed);

      // Bind Buffers
      gl.bindBuffer(gl.ARRAY_BUFFER, posRobotBuf);
      gl.enableVertexAttribArray(posRobotLoc);
      gl.vertexAttribPointer(posRobotLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, posHumanBuf);
      gl.enableVertexAttribArray(posHumanLoc);
      gl.vertexAttribPointer(posHumanLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, normRobotBuf);
      gl.enableVertexAttribArray(normRobotLoc);
      gl.vertexAttribPointer(normRobotLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, normHumanBuf);
      gl.enableVertexAttribArray(normHumanLoc);
      gl.vertexAttribPointer(normHumanLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, typeBuf);
      gl.enableVertexAttribArray(typeLoc);
      gl.vertexAttribPointer(typeLoc, 1, gl.FLOAT, false, 0, 0);

      // Draw Triangles
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    // CLEANUP ON UNMOUNT (Mandatory for GPU memory & performance)
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("mousemove", handleMouseMove);

      gl.deleteBuffer(posRobotBuf);
      gl.deleteBuffer(posHumanBuf);
      gl.deleteBuffer(normRobotBuf);
      gl.deleteBuffer(normHumanBuf);
      gl.deleteBuffer(typeBuf);
      gl.deleteBuffer(idxBuf);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      gl.deleteProgram(program);
    };
  }, []);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setIsAutoActive(false);
    setLocalMorph(val);
    morphRef.current = val;
    onMorphChange?.(val);
  };

  const handleSetState = (val: number) => {
    setIsAutoActive(false);
    setLocalMorph(val);
    morphRef.current = val;
    onMorphChange?.(val);
  };

  if (!glSupported) {
    return (
      <div className={`flex flex-col items-center justify-center p-8 bg-white border border-[#E4E7EC] rounded-3xl text-center shadow-genjutsu ${className}`}>
        <div className="w-16 h-16 rounded-full border border-[#C52B3A]/30 flex items-center justify-center mb-4">
          <div className="w-8 h-8 rounded-full bg-[#C52B3A]/10 animate-pulse" />
        </div>
        <p className="text-sm font-semibold text-[#17191D]">2D Biological Interface Active</p>
        <p className="text-xs text-[#667085] mt-1 max-w-sm">
          WebGL acceleration offline. Neural synthesis engine running in high-fidelity 2D mode.
        </p>
      </div>
    );
  }

  const robotPercent = Math.round((1.0 - localMorph) * 100);
  const humanPercent = Math.round(localMorph * 100);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full min-h-[500px] lg:min-h-[640px] flex items-center justify-center select-none overflow-hidden ${className}`}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-grab active:cursor-grabbing"
        title="Interactive 3D Robot-to-Human Transformation. Drag cursor to tilt."
      />

      {/* Top Left Floating Telemetry Pill */}
      <div className="absolute top-4 left-4 pointer-events-none flex flex-col gap-1 font-mono text-[10px] text-[#667085] bg-white/90 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-[#E4E7EC] shadow-genjutsu">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C52B3A] animate-ping" />
          <span className="text-[#17191D] font-bold tracking-wider">GENJUTSU MORPH ENGINE</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold mt-0.5">
          <span className="text-[#AEB8C3]">CYBORG {robotPercent}%</span>
          <span>•</span>
          <span className="text-[#C52B3A]">HUMAN {humanPercent}%</span>
        </div>
        <div className="text-[10px] text-[#667085]">
          Rendering: <span className="font-bold text-[#17191D]">{fps} FPS</span> (WebGL 2.0)
        </div>
      </div>

      {/* Bottom Minimalist Transformation Controller */}
      <div className="absolute bottom-6 left-4 right-4 flex flex-col items-center justify-center gap-2.5 z-20">
        <div className="flex items-center gap-3 bg-white/95 backdrop-blur-md px-5 py-3 rounded-2xl border border-[#E4E7EC] shadow-genjutsu w-full max-w-md">
          {/* Preset Buttons */}
          <button
            onClick={() => handleSetState(0.0)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold transition-all ${
              localMorph < 0.25
                ? "bg-[#17191D] text-white shadow-sm"
                : "text-[#667085] hover:text-[#17191D] hover:bg-[#F2F4F7]"
            }`}
          >
            ROBOT
          </button>

          {/* Interactive Range Slider */}
          <div className="flex-1 flex items-center gap-2">
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={localMorph}
              onChange={handleSliderChange}
              className="w-full h-1.5 bg-[#E4E7EC] rounded-lg appearance-none cursor-pointer accent-[#C52B3A]"
              aria-label="Humanoid transformation slider"
            />
          </div>

          <button
            onClick={() => handleSetState(1.0)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold transition-all ${
              localMorph > 0.75
                ? "bg-[#C52B3A] text-white shadow-sm"
                : "text-[#667085] hover:text-[#17191D] hover:bg-[#F2F4F7]"
            }`}
          >
            HUMAN
          </button>

          {/* Auto Toggle */}
          <button
            onClick={() => setIsAutoActive(!isAutoActive)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold transition-all border ${
              isAutoActive
                ? "border-[#C52B3A] bg-[#C52B3A]/10 text-[#C52B3A]"
                : "border-[#E4E7EC] text-[#667085] hover:border-[#17191D]"
            }`}
            title="Toggle automatic transformation loop"
          >
            {isAutoActive ? "AUTO ON" : "MANUAL"}
          </button>
        </div>

        <p className="text-[10px] font-mono text-[#667085] select-none text-center">
          Move cursor to rotate camera perspective • Drag slider to morph surface materials
        </p>
      </div>
    </div>
  );
};

export default RobotHumanMorphCanvas;
