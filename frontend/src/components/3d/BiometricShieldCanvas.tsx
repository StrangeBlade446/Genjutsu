import React, { useEffect, useRef, useState } from "react";

export type InspectionMode = "unified" | "optical" | "acoustic" | "threat";

interface BiometricShieldCanvasProps {
  mode?: InspectionMode;
  isWarping?: boolean;
  onEnterClick?: () => void;
  className?: string;
}

export const BiometricShieldCanvas: React.FC<BiometricShieldCanvasProps> = ({
  mode = "unified",
  isWarping = false,
  onEnterClick,
  className = "",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [glSupported, setGlSupported] = useState<boolean>(true);
  const [fps, setFps] = useState<number>(60);
  const mouseRef = useRef<{ x: number; y: number; targetX: number; targetY: number }>({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
  });

  const modeRef = useRef<InspectionMode>(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const warpingRef = useRef<boolean>(isWarping);
  useEffect(() => {
    warpingRef.current = isWarping;
  }, [isWarping]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Check for reduced motion
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // Initialize WebGL context with failover
    const gl =
      canvas.getContext("webgl2", {
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      }) ||
      canvas.getContext("webgl", {
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });

    if (!gl) {
      setGlSupported(false);
      return;
    }

    let animationFrameId: number;
    let startTime = performance.now();
    let lastFpsTime = startTime;
    let frameCount = 0;
    let warpProgress = 0;

    // Compile Shaders
    const vsSource = `
      attribute vec3 a_position;
      attribute vec4 a_color;
      attribute float a_type;

      uniform mat4 u_mvp;
      uniform float u_time;
      uniform float u_mode;
      uniform float u_threat;
      uniform float u_warp;

      varying vec4 v_color;
      varying float v_type;
      varying vec3 v_pos;

      void main() {
        vec3 pos = a_position;

        // Subtle biometric breathing and displacement
        if (a_type < 0.5) {
          // Face mesh
          float wave = sin(pos.y * 3.0 + u_time * 2.0) * 0.04;
          pos.z += wave;
          if (u_threat > 0.1) {
            pos.x += sin(pos.y * 20.0 + u_time * 12.0) * 0.03 * u_threat;
          }
        } else if (a_type < 1.5) {
          // Acoustic vocoder rings
          float wave = cos(pos.x * 4.0 + u_time * 3.0) * 0.06;
          pos.y += wave;
        } else if (a_type < 2.5) {
          // Outer protective shield
          float breathe = sin(u_time * 1.5) * 0.03;
          pos *= (1.0 + breathe);
        }

        // Warp travel transition
        if (u_warp > 0.0) {
          pos.z += u_warp * 8.0;
          pos.xy *= (1.0 + u_warp * 2.5);
        }

        gl_Position = u_mvp * vec4(pos, 1.0);
        
        // Size attenuation for point particles
        gl_PointSize = (1.0 - gl_Position.z / 6.0) * 4.0;
        if (gl_PointSize < 1.0) gl_PointSize = 1.0;

        v_color = a_color;
        v_type = a_type;
        v_pos = pos;
      }
    `;

    const fsSource = `
      precision mediump float;

      varying vec4 v_color;
      varying float v_type;
      varying vec3 v_pos;

      uniform float u_time;
      uniform float u_mode;
      uniform float u_threat;
      uniform float u_warp;

      void main() {
        vec4 col = v_color;

        // Mode filtering
        // Mode 0: Unified (all active)
        // Mode 1: Optical ViT only
        // Mode 2: Acoustic Vocoder only
        // Mode 3: Threat Simulation
        if (u_mode == 1.0 && v_type > 0.5 && v_type < 2.5) {
          col.a *= 0.15; // Dim non-optical elements
        } else if (u_mode == 2.0 && v_type < 0.5) {
          col.a *= 0.15; // Dim optical face mesh
        } else if (u_mode == 3.0) {
          // Threat mode: tint danger colors and pulse
          if (v_type < 0.5) {
            col.rgb = mix(col.rgb, vec3(0.94, 0.27, 0.27), 0.75 + sin(u_time * 8.0) * 0.25);
          }
        }

        // Scanline sweep across biometric mesh
        float scanline = sin(v_pos.y * 12.0 - u_time * 4.0);
        if (scanline > 0.85) {
          col.rgb += vec3(0.15, 0.4, 0.5);
          col.a = min(1.0, col.a + 0.3);
        }

        // Warp flash
        if (u_warp > 0.0) {
          col.rgb += vec3(u_warp * 0.6);
          col.a *= (1.0 - u_warp * 0.8);
        }

        gl_FragColor = col;
      }
    `;

    function createShader(glCtx: WebGLRenderingContext, type: number, source: string) {
      const shader = glCtx.createShader(type);
      if (!shader) return null;
      glCtx.shaderSource(shader, source);
      glCtx.compileShader(shader);
      if (!glCtx.getShaderParameter(shader, glCtx.COMPILE_STATUS)) {
        console.error("Shader compilation error:", glCtx.getShaderInfoLog(shader));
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

    // Attribute locations
    const posLoc = gl.getAttribLocation(program, "a_position");
    const colorLoc = gl.getAttribLocation(program, "a_color");
    const typeLoc = gl.getAttribLocation(program, "a_type");

    // Uniform locations
    const mvpLoc = gl.getUniformLocation(program, "u_mvp");
    const timeLoc = gl.getUniformLocation(program, "u_time");
    const modeLoc = gl.getUniformLocation(program, "u_mode");
    const threatLoc = gl.getUniformLocation(program, "u_threat");
    const warpLoc = gl.getUniformLocation(program, "u_warp");

    // GENERATE 3D GEOMETRY
    const positions: number[] = [];
    const colors: number[] = [];
    const types: number[] = [];
    const lineIndices: number[] = [];

    // Helper: Add line segment
    function addLine(
      p1: [number, number, number],
      p2: [number, number, number],
      color: [number, number, number, number],
      elemType: number
    ) {
      const startIndex = positions.length / 3;
      positions.push(...p1, ...p2);
      colors.push(...color, ...color);
      types.push(elemType, elemType);
      lineIndices.push(startIndex, startIndex + 1);
    }

    // 1. Biometric Face Mesh (Anatomical Landmark Wireframe)
    // Landmarks modeled in normalized [-1, 1] 3D coordinates
    const faceLandmarks: { [key: string]: [number, number, number] } = {
      // Forehead & Crown
      crown: [0, 1.35, -0.1],
      foreheadCenter: [0, 1.05, 0.4],
      foreheadL: [-0.6, 1.0, 0.15],
      foreheadR: [0.6, 1.0, 0.15],
      templeL: [-0.85, 0.7, 0.0],
      templeR: [0.85, 0.7, 0.0],

      // Eye Brows
      browInnerL: [-0.18, 0.65, 0.48],
      browMidL: [-0.42, 0.7, 0.38],
      browOuterL: [-0.7, 0.62, 0.2],
      browInnerR: [0.18, 0.65, 0.48],
      browMidR: [0.42, 0.7, 0.38],
      browOuterR: [0.7, 0.62, 0.2],

      // Eye Sockets
      eyeInnerL: [-0.18, 0.45, 0.42],
      eyeTopL: [-0.35, 0.52, 0.4],
      eyeOuterL: [-0.55, 0.45, 0.28],
      eyeBottomL: [-0.35, 0.38, 0.4],
      eyeInnerR: [0.18, 0.45, 0.42],
      eyeTopR: [0.35, 0.52, 0.4],
      eyeOuterR: [0.55, 0.45, 0.28],
      eyeBottomR: [0.35, 0.38, 0.4],

      // Nose Bridge & Tip
      glabella: [0, 0.65, 0.48],
      noseBridge: [0, 0.4, 0.55],
      noseTip: [0, 0.1, 0.72],
      nostrilL: [-0.22, 0.05, 0.52],
      nostrilR: [0.22, 0.05, 0.52],

      // Cheekbones
      cheekL: [-0.68, 0.15, 0.25],
      cheekR: [0.68, 0.15, 0.25],

      // Mouth / Lips
      philtrum: [0, -0.1, 0.6],
      mouthL: [-0.38, -0.22, 0.42],
      mouthTop: [0, -0.18, 0.58],
      mouthR: [0.38, -0.22, 0.42],
      mouthBottom: [0, -0.32, 0.52],

      // Jaw & Chin
      jawL: [-0.8, -0.2, 0.0],
      jawAngleL: [-0.65, -0.65, 0.1],
      chinL: [-0.28, -0.92, 0.35],
      chinCenter: [0, -0.98, 0.45],
      chinR: [0.28, -0.92, 0.35],
      jawAngleR: [0.65, -0.65, 0.1],
      jawR: [0.8, -0.2, 0.0],
    };

    const faceEdges: [string, string][] = [
      ["crown", "foreheadCenter"],
      ["crown", "foreheadL"],
      ["crown", "foreheadR"],
      ["foreheadCenter", "foreheadL"],
      ["foreheadCenter", "foreheadR"],
      ["foreheadL", "templeL"],
      ["foreheadR", "templeR"],
      ["foreheadCenter", "glabella"],
      ["glabella", "browInnerL"],
      ["glabella", "browInnerR"],
      ["browInnerL", "browMidL"],
      ["browMidL", "browOuterL"],
      ["browOuterL", "templeL"],
      ["browInnerR", "browMidR"],
      ["browMidR", "browOuterR"],
      ["browOuterR", "templeR"],
      // Eye left
      ["eyeInnerL", "eyeTopL"],
      ["eyeTopL", "eyeOuterL"],
      ["eyeOuterL", "eyeBottomL"],
      ["eyeBottomL", "eyeInnerL"],
      ["browMidL", "eyeTopL"],
      // Eye right
      ["eyeInnerR", "eyeTopR"],
      ["eyeTopR", "eyeOuterR"],
      ["eyeOuterR", "eyeBottomR"],
      ["eyeBottomR", "eyeInnerR"],
      ["browMidR", "eyeTopR"],
      // Nose
      ["glabella", "noseBridge"],
      ["noseBridge", "noseTip"],
      ["noseTip", "nostrilL"],
      ["noseTip", "nostrilR"],
      ["noseBridge", "eyeInnerL"],
      ["noseBridge", "eyeInnerR"],
      ["nostrilL", "philtrum"],
      ["nostrilR", "philtrum"],
      // Cheeks & Jaw
      ["templeL", "cheekL"],
      ["templeR", "cheekR"],
      ["eyeOuterL", "cheekL"],
      ["eyeOuterR", "cheekR"],
      ["nostrilL", "cheekL"],
      ["nostrilR", "cheekR"],
      ["cheekL", "jawL"],
      ["cheekR", "jawR"],
      ["jawL", "jawAngleL"],
      ["jawAngleL", "chinL"],
      ["chinL", "chinCenter"],
      ["chinCenter", "chinR"],
      ["chinR", "jawAngleR"],
      ["jawAngleR", "jawR"],
      // Mouth
      ["philtrum", "mouthTop"],
      ["mouthTop", "mouthL"],
      ["mouthTop", "mouthR"],
      ["mouthL", "mouthBottom"],
      ["mouthR", "mouthBottom"],
      ["mouthBottom", "chinCenter"],
      ["mouthL", "chinL"],
      ["mouthR", "chinR"],
    ];

    const cyanColor: [number, number, number, number] = [0.0, 0.85, 0.96, 0.85];
    const emeraldColor: [number, number, number, number] = [0.06, 0.72, 0.51, 0.75];
    const amberColor: [number, number, number, number] = [0.96, 0.62, 0.04, 0.8];
    const shieldBorderColor: [number, number, number, number] = [0.15, 0.35, 0.55, 0.45];

    // Build face lines
    faceEdges.forEach(([k1, k2]) => {
      const p1 = faceLandmarks[k1];
      const p2 = faceLandmarks[k2];
      if (p1 && p2) {
        addLine(p1, p2, cyanColor, 0.0);
      }
    });

    // 2. Concentric Acoustic Vocoder Harmonic Rings (Wav2Vec2)
    const ringRadii = [1.6, 1.9, 2.2];
    const ringSegments = 48;
    ringRadii.forEach((radius, ringIdx) => {
      const ringTilt = (ringIdx - 1) * 0.35;
      for (let i = 0; i < ringSegments; i++) {
        const theta1 = (i / ringSegments) * Math.PI * 2;
        const theta2 = ((i + 1) / ringSegments) * Math.PI * 2;

        // Apply harmonic wave deformation
        const yOffset1 = Math.sin(theta1 * 4 + ringIdx) * 0.08;
        const yOffset2 = Math.sin(theta2 * 4 + ringIdx) * 0.08;

        const p1: [number, number, number] = [
          Math.cos(theta1) * radius,
          yOffset1 + Math.sin(ringTilt) * Math.sin(theta1) * radius,
          Math.sin(theta1) * Math.cos(ringTilt) * radius * 0.8,
        ];
        const p2: [number, number, number] = [
          Math.cos(theta2) * radius,
          yOffset2 + Math.sin(ringTilt) * Math.sin(theta2) * radius,
          Math.sin(theta2) * Math.cos(ringTilt) * radius * 0.8,
        ];

        const col = ringIdx === 1 ? emeraldColor : cyanColor;
        addLine(p1, p2, [col[0], col[1], col[2], 0.6], 1.0);
      }
    });

    // 3. Polyhedral Cryptographic Shield Outer Lattice
    const shieldRadius = 2.45;
    const shieldSlices = 8;
    for (let s = 0; s < shieldSlices; s++) {
      const angle1 = (s / shieldSlices) * Math.PI * 2;
      const angle2 = ((s + 1) / shieldSlices) * Math.PI * 2;
      const pTop: [number, number, number] = [0, 2.2, 0];
      const pBottom: [number, number, number] = [0, -2.0, 0];
      const pMid1: [number, number, number] = [
        Math.cos(angle1) * shieldRadius,
        0.1,
        Math.sin(angle1) * shieldRadius * 0.7,
      ];
      const pMid2: [number, number, number] = [
        Math.cos(angle2) * shieldRadius,
        0.1,
        Math.sin(angle2) * shieldRadius * 0.7,
      ];

      addLine(pTop, pMid1, shieldBorderColor, 2.0);
      addLine(pMid1, pBottom, shieldBorderColor, 2.0);
      addLine(pMid1, pMid2, shieldBorderColor, 2.0);
    }

    // Upload Buffers
    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    const colorBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);

    const typeBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, typeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(types), gl.STATIC_DRAW);

    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(lineIndices), gl.STATIC_DRAW);

    // Matrix Mathematics (4x4 Column-Major)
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
      const rot = [
        c, 0, -s, 0,
        0, 1, 0, 0,
        s, 0, c, 0,
        0, 0, 0, 1,
      ];
      return multiply(m, rot);
    }

    function rotateX(m: number[], angle: number): number[] {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const rot = [
        1, 0, 0, 0,
        0, c, s, 0,
        0, -s, c, 0,
        0, 0, 0, 1,
      ];
      return multiply(m, rot);
    }

    function translate(m: number[], x: number, y: number, z: number): number[] {
      const trans = [
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        x, y, z, 1,
      ];
      return multiply(m, trans);
    }

    // Handle Resize & DPR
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

    // Mouse Interaction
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

      // FPS Calculation
      frameCount++;
      if (now - lastFpsTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (now - lastFpsTime)));
        frameCount = 0;
        lastFpsTime = now;
      }

      // Smooth mouse interpolation
      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.06;
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.06;

      // Handle Warp transition
      if (warpingRef.current) {
        warpProgress = Math.min(1.0, warpProgress + 0.035);
      } else {
        warpProgress = Math.max(0.0, warpProgress - 0.03);
      }

      // WebGL State Setup
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0.0, 0.0, 0.0, 0.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(program);

      // Build MVP Matrix
      const aspect = canvas.width / canvas.height;
      const proj = perspective((48 * Math.PI) / 180, aspect, 0.1, 100.0);
      let view = identity();
      view = translate(view, 0.0, 0.0, -5.2);

      // Interactive rotation + idle drift
      const baseRotation = prefersReducedMotion ? 0.0 : elapsed * 0.45;
      const pitch = mouseRef.current.y * 0.35;
      const yaw = baseRotation + mouseRef.current.x * 0.55;

      view = rotateX(view, pitch);
      view = rotateY(view, yaw);

      const mvp = multiply(proj, view);
      gl.uniformMatrix4fv(mvpLoc, false, new Float32Array(mvp));

      // Pass Uniforms
      gl.uniform1f(timeLoc, elapsed);
      const currentMode = modeRef.current;
      const modeVal =
        currentMode === "optical"
          ? 1.0
          : currentMode === "acoustic"
          ? 2.0
          : currentMode === "threat"
          ? 3.0
          : 0.0;
      gl.uniform1f(modeLoc, modeVal);
      gl.uniform1f(threatLoc, currentMode === "threat" ? 1.0 : 0.0);
      gl.uniform1f(warpLoc, warpProgress);

      // Bind Buffers
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
      gl.enableVertexAttribArray(colorLoc);
      gl.vertexAttribPointer(colorLoc, 4, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, typeBuffer);
      gl.enableVertexAttribArray(typeLoc);
      gl.vertexAttribPointer(typeLoc, 1, gl.FLOAT, false, 0, 0);

      // Draw Lines
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.drawElements(gl.LINES, lineIndices.length, gl.UNSIGNED_SHORT, 0);

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    // CLEANUP ON UNMOUNT (Mandatory for GPU memory & performance)
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("mousemove", handleMouseMove);

      gl.deleteBuffer(posBuffer);
      gl.deleteBuffer(colorBuffer);
      gl.deleteBuffer(typeBuffer);
      gl.deleteBuffer(indexBuffer);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      gl.deleteProgram(program);
    };
  }, []);

  if (!glSupported) {
    return (
      <div className={`flex flex-col items-center justify-center p-8 bg-slate-950/80 border border-white/10 rounded-2xl text-center ${className}`}>
        <div className="w-16 h-16 rounded-full border border-cyan-500/30 flex items-center justify-center mb-4">
          <div className="w-8 h-8 rounded-full bg-cyan-500/20 animate-pulse" />
        </div>
        <p className="text-sm font-semibold text-slate-200">2D Sentinel Fallback Active</p>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">
          Hardware acceleration unavailable. Defense inference pipeline operates in 2D mode with full forensic capability.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full min-h-[460px] lg:min-h-[580px] flex items-center justify-center select-none overflow-hidden ${className}`}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-grab active:cursor-grabbing"
        title="Interactive 3D Biometric Neural Shield. Move pointer to inspect lattice."
      />

      {/* Floating HUD Telemetry Overlay */}
      <div className="absolute top-4 left-4 pointer-events-none flex flex-col gap-1.5 font-mono text-[10px] text-cyan-400/80 bg-slate-950/70 backdrop-blur-md px-3 py-2 rounded-lg border border-cyan-500/20 shadow-lg">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
          <span className="text-white font-semibold">3D SENTINEL LATTICE</span>
        </div>
        <div className="text-slate-400">
          Modality: <span className="text-cyan-300 uppercase">{mode}</span>
        </div>
        <div className="text-slate-400">
          Rendering: <span className="text-emerald-400 font-bold">{fps} FPS</span>
        </div>
      </div>

      {/* Interactive Mode Reticle Calipers */}
      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none text-[10px] font-mono text-slate-400">
        <div className="flex items-center gap-1.5 bg-slate-950/60 px-2 py-1 rounded border border-white/5">
          <span>LAT: 48° FOV</span>
          <span>•</span>
          <span>POINTER PARALLAX: ACTIVE</span>
        </div>
        <div className="bg-slate-950/60 px-2 py-1 rounded border border-white/5">
          <span>LOCAL ENGINE: NATIVE WEBGL 2.0</span>
        </div>
      </div>
    </div>
  );
};
