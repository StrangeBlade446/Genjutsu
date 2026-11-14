import React, { useEffect, useRef, useState, useMemo } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import gsap from "gsap";

interface RobotHumanMorphCanvasProps {
  morphProgress?: number; // 0.0 (Robot) -> 1.0 (Human)
  onMorphChange?: (val: number) => void;
  className?: string;
  autoMorph?: boolean;
}

// 1. PROCEDURAL FALLBACK TEXTURES (Used while high-res images load)
function createFallbackTexture(type: "robot" | "human"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d")!;

  if (type === "robot") {
    const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
    grad.addColorStop(0, "#0F1115");
    grad.addColorStop(0.5, "#1A1D24");
    grad.addColorStop(1, "#0A0B0E");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    // Glowing Orange cybernetic lines
    ctx.strokeStyle = "#FF6B00";
    ctx.lineWidth = 6;
    ctx.shadowColor = "#FF8800";
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.moveTo(350, 200); ctx.lineTo(420, 500); ctx.lineTo(380, 800);
    ctx.moveTo(674, 200); ctx.lineTo(604, 500); ctx.lineTo(644, 800);
    ctx.stroke();
  } else {
    const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
    grad.addColorStop(0, "#121A28");
    grad.addColorStop(0.5, "#25334A");
    grad.addColorStop(1, "#0E1522");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    // Cyber blue LED accent
    ctx.fillStyle = "#00A3FF";
    ctx.shadowColor = "#00D1FF";
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.moveTo(700, 600); ctx.lineTo(760, 680); ctx.lineTo(640, 680);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// 2. INNER 3D AVATAR SCENE (REACT THREE FIBER + MORPH DISPLACEMENT + GLSL SHADER)
interface AvatarSceneProps {
  morphValue: number;
  mousePos: { x: number; y: number };
  robotTex: THREE.Texture;
  humanTex: THREE.Texture;
}

const AvatarMesh: React.FC<AvatarSceneProps> = ({
  morphValue,
  mousePos,
  robotTex,
  humanTex,
}) => {
  const meshRef = useRef<THREE.Mesh>(null);

  // 3D Curved Portrait Mesh Geometry (High vertex density for smooth 3D depth morphing)
  const geometry = useMemo(() => {
    // 2.8 width x 4.2 height with 220x220 subdivisions
    const geo = new THREE.PlaneGeometry(2.8, 4.2, 220, 220);
    const pos = geo.attributes.position;
    // Subtly curve the plane backwards along the edges for an organic 3D volumetric bust curvature
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = -Math.pow(x / 1.4, 2) * 0.32;
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Custom GLSL Shader Material for 3D Photorealistic Avatar Morphing
  const morphMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        u_robotTex: { value: robotTex },
        u_humanTex: { value: humanTex },
        u_morph: { value: 0.0 },
        u_time: { value: 0.0 },
      },
      vertexShader: `
        uniform sampler2D u_robotTex;
        uniform sampler2D u_humanTex;
        uniform float u_morph;
        uniform float u_time;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vPosition;

        void main() {
          vUv = uv;
          vNormal = normalize(normalMatrix * normal);

          // Sample luminance values to construct 3D depth displacement
          vec4 rCol = texture2D(u_robotTex, uv);
          vec4 hCol = texture2D(u_humanTex, uv);

          // Robot displacement: angular chiseled armor relief
          float rLum = dot(rCol.rgb, vec3(0.299, 0.587, 0.114));
          float robotDepth = rLum * 0.34;

          // Human displacement: organic facial & collar relief
          float hLum = dot(hCol.rgb, vec3(0.299, 0.587, 0.114));
          float humanDepth = hLum * 0.28;

          // Dynamically morph the 3D surface vertices between Robot & Human depth
          float morphedDepth = mix(robotDepth, humanDepth, u_morph);
          vec3 displacedPos = position + normal * morphedDepth;

          vPosition = displacedPos;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displacedPos, 1.0);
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
          vec3 lightDir = normalize(vec3(0.65, 0.75, 1.0));
          float diff = max(dot(vNormal, lightDir), 0.0);

          vec4 robotCol = texture2D(u_robotTex, vUv);
          vec4 humanCol = texture2D(u_humanTex, vUv);

          // Organic diagonal sweeping transformation wavefront with harmonic ripples
          float wave = sin(vPosition.y * 6.0 + u_time * 2.0) * 0.06 + cos(vPosition.x * 4.5) * 0.03;
          float threshold = (vPosition.x * 0.55 + 0.5) + wave;
          float blend = smoothstep(u_morph - 0.12, u_morph + 0.12, threshold);

          // 0.0 = Robot Avatar, 1.0 = Human (Connor RK800)
          float humanWeight = 1.0 - blend;
          vec4 finalColor = mix(robotCol, humanCol, humanWeight);

          // Energetic glowing ionization seam line at the metamorphosis boundary
          float edgeDist = abs(threshold - u_morph);
          if (edgeDist < 0.05 && u_morph > 0.01 && u_morph < 0.99) {
            float pulse = 1.0 - edgeDist / 0.05;
            // Glowing transition edge: amber-orange to cyber-blue
            vec3 seamColor = mix(vec3(1.0, 0.42, 0.0), vec3(0.0, 0.64, 1.0), humanWeight);
            finalColor.rgb = mix(finalColor.rgb, seamColor * 1.9, pulse * 0.95);
          }

          // Specular highlights reacting with morphed surface
          vec3 viewDir = normalize(-vPosition);
          vec3 halfDir = normalize(lightDir + viewDir);
          float spec = pow(max(dot(vNormal, halfDir), 0.0), mix(32.0, 16.0, humanWeight));
          finalColor.rgb = finalColor.rgb * (0.45 + diff * 0.55) + vec3(0.8) * spec * 0.25;

          // Soft feathered alpha vignette around the edges for seamless background blending
          float edgeX = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
          float edgeY = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
          float alpha = edgeX * edgeY;

          gl_FragColor = vec4(finalColor.rgb, finalColor.a * alpha);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
    });
  }, [robotTex, humanTex]);

  useFrame((state) => {
    // 1. Update Shader Uniforms
    morphMaterial.uniforms.u_morph.value = morphValue;
    morphMaterial.uniforms.u_time.value = state.clock.getElapsedTime();

    // 2. Cinematic 3D Parallax & Idle Floating Motion
    if (meshRef.current) {
      meshRef.current.rotation.y = THREE.MathUtils.lerp(
        meshRef.current.rotation.y,
        mousePos.x * 0.22 + Math.sin(state.clock.elapsedTime * 0.6) * 0.02,
        0.05
      );
      meshRef.current.rotation.x = THREE.MathUtils.lerp(
        meshRef.current.rotation.x,
        -mousePos.y * 0.14,
        0.05
      );
      meshRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.2) * 0.03;
    }
  });

  return <mesh ref={meshRef} geometry={geometry} material={morphMaterial} position={[0, 0, 0]} />;
};

// 3. MAIN EXPORTED COMPONENT (CLEAN, PROFESSIONAL, NO DEBUG SPECIFICATIONS)
export const RobotHumanMorphCanvas: React.FC<RobotHumanMorphCanvasProps> = ({
  morphProgress: externalMorph,
  onMorphChange,
  className = "",
  autoMorph = true,
}) => {
  const [localMorph, setLocalMorph] = useState<number>(externalMorph ?? 0.0);
  const [isAutoActive, setIsAutoActive] = useState<boolean>(autoMorph);
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const morphRef = useRef<number>(localMorph);
  const isAutoRef = useRef<boolean>(isAutoActive);

  // Load High-Resolution User-Provided Avatars
  const [textures, setTextures] = useState<{ robot: THREE.Texture; human: THREE.Texture }>(() => ({
    robot: createFallbackTexture("robot"),
    human: createFallbackTexture("human"),
  }));

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    let isMounted = true;

    Promise.all([
      loader.loadAsync("/assets/avatars/robot_avatar.jpg"),
      loader.loadAsync("/assets/avatars/human_avatar.jpg"),
    ])
      .then(([robot, human]) => {
        if (!isMounted) return;
        robot.generateMipmaps = true;
        human.generateMipmaps = true;
        robot.minFilter = THREE.LinearMipmapLinearFilter;
        human.minFilter = THREE.LinearMipmapLinearFilter;
        setTextures({ robot, human });
      })
      .catch((err) => {
        console.warn("Avatar texture loading fallback active:", err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (externalMorph !== undefined) {
      setLocalMorph(externalMorph);
      morphRef.current = externalMorph;
    }
  }, [externalMorph]);

  useEffect(() => {
    isAutoRef.current = isAutoActive;
  }, [isAutoActive]);

  // Mouse Parallax
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = -(e.clientY / window.innerHeight) * 2 + 1;
      setMousePos({ x, y });
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  // Automatic Majestic Transformation Loop
  useEffect(() => {
    let animId: number;
    let startTime = performance.now();

    const loop = (now: number) => {
      if (isAutoRef.current) {
        const elapsed = (now - startTime) * 0.001;
        // Smooth 9-second sine oscillation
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

  return (
    <div
      className={`relative w-full h-full min-h-[550px] lg:min-h-[700px] flex items-center justify-center select-none overflow-hidden ${className}`}
    >
      {/* 1. React Three Fiber Canvas Rendering 3D Morphing Avatar */}
      <Canvas
        camera={{ position: [0, 0, 4.0], fov: 42, near: 0.1, far: 50 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
        className="w-full h-full"
      >
        <ambientLight intensity={1.4} />
        <directionalLight position={[2.5, 3.5, 3.0]} intensity={1.8} />
        <directionalLight position={[-2.5, 1.0, 2.0]} intensity={1.2} color="#00A3FF" />
        <directionalLight position={[0.0, -2.5, -1.5]} intensity={2.0} color="#FF6B00" />

        <AvatarMesh
          morphValue={localMorph}
          mousePos={mousePos}
          robotTex={textures.robot}
          humanTex={textures.human}
        />
      </Canvas>

      {/* 2. Sleek Professional Minimalist Transformation Controls (Zero Debug Specifications) */}
      <div className="absolute bottom-6 left-4 right-4 flex flex-col items-center justify-center gap-2 z-20 pointer-events-auto">
        <div className="flex items-center gap-3.5 bg-white/90 backdrop-blur-xl px-5 py-2.5 rounded-full border border-[#E4E7EC] shadow-genjutsu w-full max-w-sm">
          {/* Robot State Button */}
          <button
            onClick={() => handleSetState(0.0)}
            className={`px-3 py-1 rounded-full text-xs font-mono font-bold transition-all cursor-pointer ${
              localMorph < 0.25
                ? "bg-[#17191D] text-white shadow-xs"
                : "text-[#667085] hover:text-[#17191D]"
            }`}
          >
            CYBORG
          </button>

          {/* Interactive Range Slider */}
          <div className="flex-1 flex items-center">
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={localMorph}
              onChange={handleSliderChange}
              className="w-full h-1.5 bg-[#E4E7EC] rounded-lg appearance-none cursor-pointer accent-[#C52B3A]"
              aria-label="Metamorphosis transformation slider"
            />
          </div>

          {/* Human State Button */}
          <button
            onClick={() => handleSetState(1.0)}
            className={`px-3 py-1 rounded-full text-xs font-mono font-bold transition-all cursor-pointer ${
              localMorph > 0.75
                ? "bg-[#C52B3A] text-white shadow-xs"
                : "text-[#667085] hover:text-[#17191D]"
            }`}
          >
            HUMAN
          </button>

          {/* Minimalist Autopilot Toggle */}
          <button
            onClick={() => setIsAutoActive(!isAutoActive)}
            className={`text-[10px] font-mono px-2.5 py-1 rounded-full font-bold transition-all border cursor-pointer ${
              isAutoActive
                ? "border-[#C52B3A] bg-[#C52B3A]/10 text-[#C52B3A]"
                : "border-[#E4E7EC] text-[#667085] hover:border-[#17191D]"
            }`}
            title="Toggle automatic metamorphosis"
          >
            {isAutoActive ? "AUTO" : "MANUAL"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RobotHumanMorphCanvas;
