import React, { useEffect, useRef, useState, useMemo } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";

interface RobotHumanMorphCanvasProps {
  morphProgress?: number; // 0.0 (Robot) -> 1.0 (Human)
  onMorphChange?: (val: number) => void;
  className?: string;
  autoMorph?: boolean;
}

// 1. PROCEDURAL CANVAS TEXTURE FACTORIES
function createRobotCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d")!;

  // Brushed titanium metallic gradient
  const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
  grad.addColorStop(0, "#D0D5DD");
  grad.addColorStop(0.4, "#AEB8C3");
  grad.addColorStop(0.7, "#8F9CA8");
  grad.addColorStop(1, "#667085");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Cybernetic Seam Lines & Structural Armour Panels
  ctx.strokeStyle = "#17191D";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  // Forehead Plates
  ctx.moveTo(180, 220); ctx.lineTo(844, 220);
  ctx.moveTo(512, 100); ctx.lineTo(512, 450);
  // Cheek seams
  ctx.moveTo(240, 480); ctx.lineTo(440, 620);
  ctx.moveTo(784, 480); ctx.lineTo(584, 620);
  // Jaw hinges & chin plate
  ctx.moveTo(310, 740); ctx.lineTo(714, 740);
  ctx.stroke();

  // Hexagonal Access Fasteners
  ctx.fillStyle = "#17191D";
  [
    [180, 220], [844, 220], [512, 450],
    [240, 480], [784, 480], [310, 740], [714, 740]
  ].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.2;
    ctx.stroke();
  });

  // Micro-circuitry Traces
  ctx.strokeStyle = "#C52B3A";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(512, 220); ctx.lineTo(545, 280); ctx.lineTo(620, 280);
  ctx.moveTo(512, 220); ctx.lineTo(479, 280); ctx.lineTo(404, 280);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createHumanCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d")!;

  // Warm biological skin gradient
  const grad = ctx.createRadialGradient(512, 512, 120, 512, 512, 560);
  grad.addColorStop(0, "#F7D8C0");
  grad.addColorStop(0.65, "#EEBA98");
  grad.addColorStop(1, "#DDA07A");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Natural cheek blush
  ctx.fillStyle = "rgba(197, 43, 58, 0.08)";
  ctx.beginPath();
  ctx.arc(310, 560, 140, 0, Math.PI * 2);
  ctx.arc(714, 560, 140, 0, Math.PI * 2);
  ctx.fill();

  // Natural Eyebrows
  ctx.strokeStyle = "#382923";
  ctx.lineWidth = 8.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(330, 410); ctx.quadraticCurveTo(410, 395, 480, 420);
  ctx.moveTo(694, 410); ctx.quadraticCurveTo(614, 395, 544, 420);
  ctx.stroke();

  // Soft biological lips
  ctx.fillStyle = "#C8706D";
  ctx.beginPath();
  ctx.ellipse(512, 750, 105, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// 2. INNER 3D SCENE COMPONENT (REACT THREE FIBER + MORPH TARGETS + CUSTOM GLSL SHADERS + GSAP)
interface SceneContentProps {
  morphValue: number;
  mousePos: { x: number; y: number };
  cameraPreset: "portrait" | "profile" | "closeup";
  onFpsUpdate: (fps: number) => void;
}

const SceneContent: React.FC<SceneContentProps> = ({
  morphValue,
  mousePos,
  cameraPreset,
  onFpsUpdate,
}) => {
  const { camera } = useThree();
  const headGroupRef = useRef<THREE.Group>(null);
  const leftEyeGroupRef = useRef<THREE.Group>(null);
  const rightEyeGroupRef = useRef<THREE.Group>(null);
  const robotEyeLRef = useRef<THREE.Mesh>(null);
  const robotEyeRRef = useRef<THREE.Mesh>(null);
  const diodeLRef = useRef<THREE.Mesh>(null);
  const diodeRRef = useRef<THREE.Mesh>(null);
  const neckMeshRef = useRef<THREE.Mesh>(null);
  const pistonLRef = useRef<THREE.Mesh>(null);
  const pistonRRef = useRef<THREE.Mesh>(null);

  // GSAP Cinematic Camera Motion
  useEffect(() => {
    let targetX = 0;
    let targetY = 0;
    let targetZ = 4.4;

    if (cameraPreset === "profile") {
      targetX = 1.9;
      targetY = 0.3;
      targetZ = 3.9;
    } else if (cameraPreset === "closeup") {
      targetX = 0;
      targetY = 0.15;
      targetZ = 3.0;
    }

    gsap.to(camera.position, {
      x: targetX,
      y: targetY,
      z: targetZ,
      duration: 1.5,
      ease: "power2.inOut",
    });
  }, [cameraPreset, camera]);

  // Procedural Textures
  const robotTex = useMemo(() => createRobotCanvasTexture(), []);
  const humanTex = useMemo(() => createHumanCanvasTexture(), []);

  // Geometry with Morph Targets (Robot Structure vs Human Organic Structure)
  const headGeo = useMemo(() => {
    const geo = new THREE.SphereGeometry(1.0, 56, 56);
    const pos = geo.attributes.position;
    const count = pos.count;

    const robotPos = new Float32Array(count * 3);
    const humanPos = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      // Robot Morph Target (Angular, chiseled brow ridges, squarer jawline)
      let rx = x * 0.86;
      let ry = y * 1.14;
      let rz = z;
      if (ry < -0.2 && rz > 0) {
        rx *= 1.06; // Squarer titanium jaw
        rz *= 1.10;
      }
      if (rz > 0.32 && ry > 0.12 && ry < 0.32) {
        rz += 0.18; // Chiseled sensor brow ridge
      }
      robotPos[i * 3] = rx;
      robotPos[i * 3 + 1] = ry;
      robotPos[i * 3 + 2] = rz;

      // Human Morph Target (Organic curved jaw, tapered chin, natural nose bridge)
      let hx = x * 0.80;
      let hy = y * 1.20;
      let hz = z;
      if (hy < -0.2 && hz > 0) {
        hx *= 0.88; // Tapered organic chin
        hz *= 1.22;
      }
      if (hz > 0.38 && hy > -0.12 && hy < 0.26) {
        hz += 0.24 * (1.0 - Math.abs(hy - 0.08) * 3.3); // Natural nose bridge
      }
      humanPos[i * 3] = hx;
      humanPos[i * 3 + 1] = hy;
      humanPos[i * 3 + 2] = hz;
    }

    geo.setAttribute("a_robotPos", new THREE.BufferAttribute(robotPos, 3));
    geo.setAttribute("a_humanPos", new THREE.BufferAttribute(humanPos, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Custom GLSL Shader Material for Morphing
  const morphMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        u_robotTex: { value: robotTex },
        u_humanTex: { value: humanTex },
        u_morph: { value: 0.0 },
        u_time: { value: 0.0 },
      },
      vertexShader: `
        attribute vec3 a_robotPos;
        attribute vec3 a_humanPos;
        uniform float u_morph;
        uniform float u_time;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vPosition;

        void main() {
          vUv = uv;
          vec3 morphedPos = mix(a_robotPos, a_humanPos, u_morph);
          vPosition = morphedPos;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(morphedPos, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D u_robotTex;
        uniform sampler2D u_humanTex;
        uniform float u_morph;
        uniform float u_time;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vPosition;

        void main() {
          vec3 lightDir = normalize(vec3(0.65, 0.85, 1.0));
          float diff = max(dot(vNormal, lightDir), 0.0);

          vec4 robotCol = texture2D(u_robotTex, vUv);
          vec4 humanCol = texture2D(u_humanTex, vUv);

          // Organic sweeping wavefront mask from left to right with sine wave ripple
          float wave = sin(vPosition.y * 6.5 + u_time * 2.2) * 0.07;
          float threshold = (vPosition.x * 0.65 + 0.5) + wave;
          float blend = smoothstep(u_morph - 0.15, u_morph + 0.15, threshold);

          // 0 = Robot Titanium, 1 = Biological Human
          float humanWeight = 1.0 - blend;
          vec4 finalColor = mix(robotCol, humanCol, humanWeight);

          // Crimson Ionization seam line at the active metamorphosis threshold
          float edgeDist = abs(threshold - u_morph);
          if (edgeDist < 0.055 && u_morph > 0.02 && u_morph < 0.98) {
            float pulse = (1.0 - edgeDist / 0.055);
            finalColor.rgb = mix(finalColor.rgb, vec3(0.77, 0.17, 0.23) * 1.85, pulse * 0.9);
          }

          // Shading & Specular
          vec3 viewDir = normalize(-vPosition);
          vec3 halfDir = normalize(lightDir + viewDir);
          float spec = pow(max(dot(vNormal, halfDir), 0.0), mix(44.0, 12.0, humanWeight));

          finalColor.rgb = finalColor.rgb * (0.35 + diff * 0.65) + vec3(0.9) * spec * mix(0.5, 0.14, humanWeight);
          gl_FragColor = finalColor;
        }
      `,
      side: THREE.DoubleSide,
    });
  }, [robotTex, humanTex]);

  // Frame Loop (Shader Update, Parallax, Pupil Tracking, FPS)
  const lastTimeRef = useRef(performance.now());
  const frameCountRef = useRef(0);

  useFrame((state, delta) => {
    // 1. Update Shader Uniforms
    morphMaterial.uniforms.u_morph.value = morphValue;
    morphMaterial.uniforms.u_time.value = state.clock.getElapsedTime();

    // 2. Parallax and Idle Head Motion
    if (headGroupRef.current) {
      headGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        headGroupRef.current.rotation.y,
        mousePos.x * 0.42 + Math.sin(state.clock.elapsedTime * 0.5) * 0.03,
        0.06
      );
      headGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        headGroupRef.current.rotation.x,
        mousePos.y * 0.24,
        0.06
      );
      headGroupRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.4) * 0.015;
    }

    // 3. Eye Pupil Tracking
    if (leftEyeGroupRef.current && rightEyeGroupRef.current) {
      leftEyeGroupRef.current.lookAt(mousePos.x * 2.2, mousePos.y * 2.2, 4.0);
      rightEyeGroupRef.current.lookAt(mousePos.x * 2.2, mousePos.y * 2.2, 4.0);
    }

    // 4. Retract Mechanical Eye Overlays when approaching human form
    const isRobotEyeVisible = morphValue < 0.85;
    if (robotEyeLRef.current) robotEyeLRef.current.visible = isRobotEyeVisible;
    if (robotEyeRRef.current) robotEyeRRef.current.visible = isRobotEyeVisible;
    if (diodeLRef.current) diodeLRef.current.visible = isRobotEyeVisible;
    if (diodeRRef.current) diodeRRef.current.visible = isRobotEyeVisible;

    // 5. Retract Hydraulic Pistons
    const isPistonVisible = morphValue < 0.90;
    if (pistonLRef.current) pistonLRef.current.visible = isPistonVisible;
    if (pistonRRef.current) pistonRRef.current.visible = isPistonVisible;
    if (neckMeshRef.current) {
      neckMeshRef.current.scale.setScalar(1.0 - morphValue * 0.08);
    }

    // 6. FPS Calculation
    frameCountRef.current++;
    const now = performance.now();
    if (now - lastTimeRef.current >= 1000) {
      onFpsUpdate(Math.round((frameCountRef.current * 1000) / (now - lastTimeRef.current)));
      frameCountRef.current = 0;
      lastTimeRef.current = now;
    }
  });

  return (
    <group ref={headGroupRef}>
      {/* 1. Main Anatomical Cranium Mesh */}
      <mesh geometry={headGeo} material={morphMaterial} />

      {/* 2. Left Eye Assembly */}
      <group ref={leftEyeGroupRef} position={[-0.28, 0.22, 0.76]}>
        {/* Human Eye (Sclera + Iris + Pupil) */}
        <mesh>
          <sphereGeometry args={[0.12, 24, 24]} />
          <meshStandardMaterial color="#fcfcfc" roughness={0.1} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0, 0.118]}>
          <circleGeometry args={[0.06, 24]} />
          <meshBasicMaterial color="#4a2e1b" />
        </mesh>
        <mesh position={[0, 0, 0.12]}>
          <circleGeometry args={[0.028, 16]} />
          <meshBasicMaterial color="#050505" />
        </mesh>

        {/* Robot Camera Eye Overlays */}
        <mesh ref={robotEyeLRef} position={[0, 0, 0.11]}>
          <torusGeometry args={[0.09, 0.02, 16, 24]} />
          <meshStandardMaterial color="#17191d" roughness={0.25} metalness={0.85} />
        </mesh>
        <mesh ref={diodeLRef} position={[0, 0, 0.12]}>
          <circleGeometry args={[0.045, 24]} />
          <meshBasicMaterial color="#c52b3a" />
        </mesh>
      </group>

      {/* 3. Right Eye Assembly */}
      <group ref={rightEyeGroupRef} position={[0.28, 0.22, 0.76]}>
        {/* Human Eye */}
        <mesh>
          <sphereGeometry args={[0.12, 24, 24]} />
          <meshStandardMaterial color="#fcfcfc" roughness={0.1} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0, 0.118]}>
          <circleGeometry args={[0.06, 24]} />
          <meshBasicMaterial color="#4a2e1b" />
        </mesh>
        <mesh position={[0, 0, 0.12]}>
          <circleGeometry args={[0.028, 16]} />
          <meshBasicMaterial color="#050505" />
        </mesh>

        {/* Robot Camera Eye Overlays */}
        <mesh ref={robotEyeRRef} position={[0, 0, 0.11]}>
          <torusGeometry args={[0.09, 0.02, 16, 24]} />
          <meshStandardMaterial color="#17191d" roughness={0.25} metalness={0.85} />
        </mesh>
        <mesh ref={diodeRRef} position={[0, 0, 0.12]}>
          <circleGeometry args={[0.045, 24]} />
          <meshBasicMaterial color="#c52b3a" />
        </mesh>
      </group>

      {/* 4. Cybernetic Neck & Hydraulic Pistons */}
      <group>
        <mesh ref={neckMeshRef} position={[0, -1.25, -0.05]}>
          <cylinderGeometry args={[0.35, 0.42, 0.65, 24]} />
          <meshStandardMaterial color="#24292f" metalness={0.8} roughness={0.3} />
        </mesh>

        {/* Bilateral Retractable Pistons */}
        <mesh ref={pistonLRef} position={[-0.48, -1.25, 0.05]}>
          <cylinderGeometry args={[0.05, 0.05, 0.6, 16]} />
          <meshStandardMaterial color="#aeb8c3" metalness={0.95} roughness={0.15} />
        </mesh>
        <mesh ref={pistonRRef} position={[0.48, -1.25, 0.05]}>
          <cylinderGeometry args={[0.05, 0.05, 0.6, 16]} />
          <meshStandardMaterial color="#aeb8c3" metalness={0.95} roughness={0.15} />
        </mesh>
      </group>
    </group>
  );
};

// 3. MAIN EXPORTED COMPONENT (THREE.JS + REACT THREE FIBER + GSAP + CONTROLS)
export const RobotHumanMorphCanvas: React.FC<RobotHumanMorphCanvasProps> = ({
  morphProgress: externalMorph,
  onMorphChange,
  className = "",
  autoMorph = true,
}) => {
  const [localMorph, setLocalMorph] = useState<number>(externalMorph ?? 0.0);
  const [isAutoActive, setIsAutoActive] = useState<boolean>(autoMorph);
  const [fps, setFps] = useState<number>(60);
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cameraPreset, setCameraPreset] = useState<"portrait" | "profile" | "closeup">("portrait");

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

  // Mouse Parallax Listener
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = -(e.clientY / window.innerHeight) * 2 + 1;
      setMousePos({ x, y });
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  // Automatic Oscillation Cycle (GSAP smooth sine loop)
  useEffect(() => {
    let animId: number;
    let startTime = performance.now();

    const loop = (now: number) => {
      if (isAutoRef.current) {
        const elapsed = (now - startTime) * 0.001;
        // 9-second sine cycle
        const val = (Math.sin(elapsed * 0.7 - Math.PI / 2) + 1.0) * 0.5;
        morphRef.current = val;
        setLocalMorph(val);
        onMorphChange?.(val);
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [onMorphChange]);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setIsAutoActive(false);
    setLocalMorph(val);
    morphRef.current = val;
    onMorphChange?.(val);
  };

  const handleSetState = (val: number) => {
    setIsAutoActive(false);
    gsap.to(morphRef, {
      current: val,
      duration: 1.2,
      ease: "power2.inOut",
      onUpdate: () => {
        setLocalMorph(morphRef.current);
        onMorphChange?.(morphRef.current);
      },
    });
  };

  const robotPercent = Math.round((1.0 - localMorph) * 100);
  const humanPercent = Math.round(localMorph * 100);

  return (
    <div
      className={`relative w-full h-full min-h-[520px] lg:min-h-[660px] flex items-center justify-center select-none overflow-hidden ${className}`}
    >
      {/* 1. Top Telemetry Badge */}
      <div className="absolute top-4 left-4 pointer-events-none flex flex-col gap-1 font-mono text-[10px] text-[#667085] bg-white/95 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-[#E4E7EC] shadow-genjutsu z-10">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#C52B3A] animate-ping" />
          <span className="text-[#17191D] font-bold tracking-wider">
            THREE.JS + REACT THREE FIBER ENGINE
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-bold mt-0.5">
          <span className="text-[#667085]">TITANIUM ROBOT {robotPercent}%</span>
          <span className="text-[#AEB8C3]">•</span>
          <span className="text-[#C52B3A]">BIOLOGICAL HUMAN {humanPercent}%</span>
        </div>
        <div className="text-[10px] text-[#AEB8C3]">
          Architecture: <span className="font-bold text-[#17191D]">MORPH TARGETS + GLSL</span> ({fps} FPS)
        </div>
      </div>

      {/* 2. Top-Right GSAP Camera Angles Switcher */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-2xl border border-[#E4E7EC] shadow-genjutsu font-mono text-[10px]">
        <span className="text-[#667085] font-bold mr-1">CAMERA:</span>
        {(["portrait", "profile", "closeup"] as const).map((cam) => (
          <button
            key={cam}
            onClick={() => setCameraPreset(cam)}
            className={`px-2.5 py-1 rounded-xl uppercase font-bold transition-all ${
              cameraPreset === cam
                ? "bg-[#17191D] text-white shadow-xs"
                : "text-[#667085] hover:text-[#17191D] hover:bg-[#F2F4F7]"
            }`}
          >
            {cam}
          </button>
        ))}
      </div>

      {/* 3. React Three Fiber Canvas with Three.js Lighting & Shaders */}
      <Canvas
        camera={{ position: [0, 0, 4.4], fov: 38, near: 0.1, far: 100 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
        className="w-full h-full"
      >
        {/* Lights */}
        <ambientLight intensity={1.2} />
        <directionalLight position={[2.5, 3.5, 3.0]} intensity={2.0} />
        <directionalLight position={[-3.0, 1.0, 2.0]} intensity={1.0} color="#e4e7ec" />
        <directionalLight position={[0.0, -2.5, -2.0]} intensity={2.2} color="#c52b3a" />

        {/* 3D Scene with Morph Targets, Custom Shader, and GSAP Camera */}
        <SceneContent
          morphValue={localMorph}
          mousePos={mousePos}
          cameraPreset={cameraPreset}
          onFpsUpdate={setFps}
        />
      </Canvas>

      {/* 4. Bottom Interactive Transformation Controls */}
      <div className="absolute bottom-6 left-4 right-4 flex flex-col items-center justify-center gap-2.5 z-20">
        <div className="flex items-center gap-3 bg-white/95 backdrop-blur-md px-5 py-3 rounded-2xl border border-[#E4E7EC] shadow-genjutsu w-full max-w-md">
          {/* Preset Buttons */}
          <button
            onClick={() => handleSetState(0.0)}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all ${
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
              className="w-full h-2 bg-[#E4E7EC] rounded-lg appearance-none cursor-pointer accent-[#C52B3A]"
              aria-label="Cyborg-to-Human Transformation Slider"
            />
          </div>

          <button
            onClick={() => handleSetState(1.0)}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all ${
              localMorph > 0.75
                ? "bg-[#C52B3A] text-white shadow-sm"
                : "text-[#667085] hover:text-[#17191D] hover:bg-[#F2F4F7]"
            }`}
          >
            HUMAN
          </button>

          {/* Auto Oscillation Toggle */}
          <button
            onClick={() => setIsAutoActive(!isAutoActive)}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all border ${
              isAutoActive
                ? "border-[#C52B3A] bg-[#C52B3A]/10 text-[#C52B3A]"
                : "border-[#E4E7EC] text-[#667085] hover:border-[#17191D]"
            }`}
            title="Toggle automatic transformation loop"
          >
            {isAutoActive ? "AUTO ON" : "MANUAL"}
          </button>
        </div>

        <p className="text-[11px] font-mono text-[#667085] select-none text-center">
          GSAP Cinematic Camera • React Three Fiber • Morph Targets • GLSL Ionization Shader
        </p>
      </div>
    </div>
  );
};

export default RobotHumanMorphCanvas;
