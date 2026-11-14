import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface RobotHumanMorphCanvasProps {
  morphProgress?: number; // 0.0 (Full Robot) to 1.0 (Full Human)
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
  const mountRef = useRef<HTMLDivElement | null>(null);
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

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // 1. SCENE SETUP
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 0, 4.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // 2. LIGHTING
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(2.5, 3.5, 3.0);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe4e7ec, 1.0);
    fillLight.position.set(-3.0, 1.0, 2.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xc52b3a, 2.2); // Genjutsu Crimson Rim
    rimLight.position.set(0.0, -2.5, -2.0);
    scene.add(rimLight);

    // 3. PROCEDURAL TEXTURES (High-Definition Robot Metal & Human Skin)
    // Robot Titanium Surface Texture
    const createRobotCanvasTexture = () => {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 1024;
      const ctx = c.getContext("2d")!;
      // Brushed titanium base
      const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
      grad.addColorStop(0, "#D0D5DD");
      grad.addColorStop(0.5, "#AEB8C3");
      grad.addColorStop(1, "#8F9CA8");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 1024);

      // Cybernetic Seam Lines & Plates
      ctx.strokeStyle = "#17191D";
      ctx.lineWidth = 4;
      ctx.beginPath();
      // Forehead Plates
      ctx.moveTo(200, 200); ctx.lineTo(824, 200);
      ctx.moveTo(512, 100); ctx.lineTo(512, 450);
      // Cheek seams
      ctx.moveTo(250, 480); ctx.lineTo(450, 620);
      ctx.moveTo(774, 480); ctx.lineTo(574, 620);
      // Jaw hinges
      ctx.moveTo(320, 750); ctx.lineTo(704, 750);
      ctx.stroke();

      // Hexagonal Access Fasteners
      ctx.fillStyle = "#17191D";
      [
        [200, 200], [824, 200], [512, 450], [250, 480], [774, 480], [320, 750], [704, 750]
      ].forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Subtle micro-circuitry traces
      ctx.strokeStyle = "#C52B3A";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(512, 200); ctx.lineTo(540, 260); ctx.lineTo(600, 260);
      ctx.moveTo(512, 200); ctx.lineTo(484, 260); ctx.lineTo(424, 260);
      ctx.stroke();

      return new THREE.CanvasTexture(c);
    };

    // Human Dermis Skin Texture
    const createHumanCanvasTexture = () => {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 1024;
      const ctx = c.getContext("2d")!;
      // Warm biological skin gradient
      const grad = ctx.createRadialGradient(512, 512, 100, 512, 512, 550);
      grad.addColorStop(0, "#F7D8C0");
      grad.addColorStop(0.6, "#EEBA98");
      grad.addColorStop(1, "#DDA07A");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 1024);

      // Natural cheek blush
      ctx.fillStyle = "rgba(197, 43, 58, 0.08)";
      ctx.beginPath();
      ctx.arc(320, 560, 140, 0, Math.PI * 2);
      ctx.arc(704, 560, 140, 0, Math.PI * 2);
      ctx.fill();

      // Natural Eyebrows
      ctx.strokeStyle = "#382923";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(340, 410); ctx.quadraticCurveTo(410, 395, 480, 420);
      ctx.moveTo(684, 410); ctx.quadraticCurveTo(614, 395, 544, 420);
      ctx.stroke();

      // Soft biological lips
      ctx.fillStyle = "#C8706D";
      ctx.beginPath();
      ctx.ellipse(512, 750, 100, 32, 0, 0, Math.PI * 2);
      ctx.fill();

      return new THREE.CanvasTexture(c);
    };

    const robotTexture = createRobotCanvasTexture();
    const humanTexture = createHumanCanvasTexture();

    // 4. ANATOMICAL HEAD & MESH ASSEMBLY
    const headGroup = new THREE.Group();
    scene.add(headGroup);

    // Anatomical Cranium Base
    const headGeo = new THREE.SphereGeometry(1.0, 48, 48);
    // Sculpt to facial proportions (narrower width, elongated height, protruding chin)
    const pos = headGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      // Facial tapering & chin
      x *= 0.82;
      y *= 1.18;
      if (y < -0.2 && z > 0) {
        // Protrude chin and jaw
        z *= 1.15;
        x *= 0.9;
      }
      if (z > 0.4 && y > -0.1 && y < 0.25) {
        // Nose bridge
        z += 0.22 * (1.0 - Math.abs(y - 0.08) * 3.5);
      }
      pos.setXYZ(i, x, y, z);
    }
    headGeo.computeVertexNormals();

    // Custom Shader Material that blends between Robot & Human across an organic horizontal/wave plane
    const morphMaterial = new THREE.ShaderMaterial({
      uniforms: {
        u_robotTex: { value: robotTexture },
        u_humanTex: { value: humanTexture },
        u_morph: { value: 0.0 },
        u_time: { value: 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          vUv = uv;
          vNormal = normalize(normalMatrix * normal);
          vPosition = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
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
          vec3 lightDir = normalize(vec3(0.6, 0.8, 1.0));
          float diff = max(dot(vNormal, lightDir), 0.0);

          vec4 robotCol = texture2D(u_robotTex, vUv);
          vec4 humanCol = texture2D(u_humanTex, vUv);

          // Organic sweeping wavefront mask from left to right with wave ripple
          float wave = sin(vPosition.y * 6.0 + u_time * 2.0) * 0.08;
          float threshold = (vPosition.x * 0.65 + 0.5) + wave;
          float blend = smoothstep(u_morph - 0.15, u_morph + 0.15, threshold);

          // Invert: 0=Robot, 1=Human
          float humanWeight = 1.0 - blend;
          vec4 finalColor = mix(robotCol, humanCol, humanWeight);

          // Energetic Crimson Ionization seam line at the threshold
          float edgeDist = abs(threshold - u_morph);
          if (edgeDist < 0.06 && u_morph > 0.02 && u_morph < 0.98) {
            float pulse = (1.0 - edgeDist / 0.06);
            finalColor.rgb = mix(finalColor.rgb, vec3(0.77, 0.17, 0.23) * 1.8, pulse * 0.85);
          }

          // Shading & Specular
          vec3 viewDir = normalize(-vPosition);
          vec3 halfDir = normalize(lightDir + viewDir);
          float spec = pow(max(dot(vNormal, halfDir), 0.0), mix(48.0, 12.0, humanWeight));
          
          finalColor.rgb = finalColor.rgb * (0.35 + diff * 0.65) + vec3(0.9) * spec * mix(0.5, 0.15, humanWeight);
          gl_FragColor = finalColor;
        }
      `,
      side: THREE.DoubleSide,
    });

    const headMesh = new THREE.Mesh(headGeo, morphMaterial);
    headGroup.add(headMesh);

    // 5. DETAILED ROBOTIC & HUMAN EYEBALLS
    const leftEyeGroup = new THREE.Group();
    const rightEyeGroup = new THREE.Group();
    leftEyeGroup.position.set(-0.28, 0.22, 0.76);
    rightEyeGroup.position.set(0.28, 0.22, 0.76);
    headGroup.add(leftEyeGroup);
    headGroup.add(rightEyeGroup);

    // Human Sclera & Iris Mesh
    const eyeGeo = new THREE.SphereGeometry(0.12, 24, 24);
    const humanEyeMat = new THREE.MeshStandardMaterial({
      color: 0xfcfcfc,
      roughness: 0.1,
      metalness: 0.05,
    });
    const humanEyeL = new THREE.Mesh(eyeGeo, humanEyeMat);
    const humanEyeR = new THREE.Mesh(eyeGeo, humanEyeMat);

    // Human Iris (Hazel / Amber)
    const irisGeo = new THREE.CircleGeometry(0.06, 24);
    const humanIrisMat = new THREE.MeshBasicMaterial({ color: 0x4a2e1b });
    const humanIrisL = new THREE.Mesh(irisGeo, humanIrisMat);
    const humanIrisR = new THREE.Mesh(irisGeo, humanIrisMat);
    humanIrisL.position.set(0, 0, 0.118);
    humanIrisR.position.set(0, 0, 0.118);
    humanEyeL.add(humanIrisL);
    humanEyeR.add(humanIrisR);

    // Human Pupil
    const pupilGeo = new THREE.CircleGeometry(0.028, 16);
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
    const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
    const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
    pupilL.position.set(0, 0, 0.12);
    pupilR.position.set(0, 0, 0.12);
    humanEyeL.add(pupilL);
    humanEyeR.add(pupilR);

    leftEyeGroup.add(humanEyeL);
    rightEyeGroup.add(humanEyeR);

    // Robot Camera Eyeball Overlays (Metallic casing with glowing crimson diode)
    const robotEyeMat = new THREE.MeshStandardMaterial({
      color: 0x17191d,
      roughness: 0.25,
      metalness: 0.85,
    });
    const robotEyeL = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 16, 24), robotEyeMat);
    const robotEyeR = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 16, 24), robotEyeMat);
    robotEyeL.position.set(0, 0, 0.11);
    robotEyeR.position.set(0, 0, 0.11);

    const diodeGeo = new THREE.CircleGeometry(0.045, 24);
    const diodeMat = new THREE.MeshBasicMaterial({ color: 0xc52b3a });
    const diodeL = new THREE.Mesh(diodeGeo, diodeMat);
    const diodeR = new THREE.Mesh(diodeGeo, diodeMat);
    diodeL.position.set(0, 0, 0.12);
    diodeR.position.set(0, 0, 0.12);

    leftEyeGroup.add(robotEyeL);
    leftEyeGroup.add(diodeL);
    rightEyeGroup.add(robotEyeR);
    rightEyeGroup.add(diodeR);

    // 6. CYBERNETIC NECK & HYDRAULIC PISTONS
    const neckGroup = new THREE.Group();
    headGroup.add(neckGroup);

    const neckGeo = new THREE.CylinderGeometry(0.35, 0.42, 0.65, 24);
    const neckMat = new THREE.MeshStandardMaterial({
      color: 0x24292f,
      metalness: 0.8,
      roughness: 0.3,
    });
    const neckMesh = new THREE.Mesh(neckGeo, neckMat);
    neckMesh.position.set(0, -1.25, -0.05);
    neckGroup.add(neckMesh);

    // Hydraulic Pistons on Left & Right of Neck
    const pistonGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.6, 16);
    const pistonMat = new THREE.MeshStandardMaterial({
      color: 0xaeb8c3,
      metalness: 0.95,
      roughness: 0.15,
    });
    const pistonL = new THREE.Mesh(pistonGeo, pistonMat);
    const pistonR = new THREE.Mesh(pistonGeo, pistonMat);
    pistonL.position.set(-0.48, -1.25, 0.05);
    pistonR.position.set(0.48, -1.25, 0.05);
    neckGroup.add(pistonL);
    neckGroup.add(pistonR);

    // 7. MOUSE PARALLAX & ANIMATION LOOP
    const mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouse.targetX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.targetY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };
    window.addEventListener("mousemove", handleMouseMove);

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", handleResize);

    let animationFrameId: number;
    let startTime = performance.now();
    let lastFpsTime = startTime;
    let frameCount = 0;

    const animate = (now: number) => {
      const elapsed = (now - startTime) * 0.001;

      // FPS tracking
      frameCount++;
      if (now - lastFpsTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (now - lastFpsTime)));
        frameCount = 0;
        lastFpsTime = now;
      }

      // Smooth mouse interpolation
      mouse.x += (mouse.targetX - mouse.x) * 0.05;
      mouse.y += (mouse.targetY - mouse.y) * 0.05;

      // Auto Morph Oscillation if enabled
      if (isAutoRef.current && !prefersReducedMotion) {
        // Slow majestic 9-second sine cycle between 0.0 and 1.0
        const autoVal = (Math.sin(elapsed * 0.7 - Math.PI / 2) + 1.0) * 0.5;
        morphRef.current = autoVal;
        setLocalMorph(autoVal);
        onMorphChange?.(autoVal);
      }

      // Update Shader Uniforms
      morphMaterial.uniforms.u_morph.value = morphRef.current;
      morphMaterial.uniforms.u_time.value = elapsed;

      // Adjust eye opacity/visibility based on morph
      const currentMorph = morphRef.current;
      // When currentMorph approaches 1.0, robot eye overlays fade away
      robotEyeL.visible = currentMorph < 0.85;
      diodeL.visible = currentMorph < 0.85;
      robotEyeR.visible = currentMorph < 0.85;
      diodeR.visible = currentMorph < 0.85;

      // Neck and pistons fade slightly into biological posture
      neckMesh.scale.setScalar(1.0 - currentMorph * 0.08);
      pistonL.visible = currentMorph < 0.9;
      pistonR.visible = currentMorph < 0.9;

      // Eye pupil tracking
      leftEyeGroup.lookAt(mouse.x * 2.0, mouse.y * 2.0, 4.0);
      rightEyeGroup.lookAt(mouse.x * 2.0, mouse.y * 2.0, 4.0);

      // Subtle Head Parallax & Idle Breathing
      headGroup.rotation.y = (prefersReducedMotion ? 0 : Math.sin(elapsed * 0.4) * 0.05) + mouse.x * 0.45;
      headGroup.rotation.x = mouse.y * 0.28;
      headGroup.position.y = Math.sin(elapsed * 1.5) * 0.02;

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    // CLEANUP ON UNMOUNT (Mandatory for GPU memory & performance)
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("resize", handleResize);

      // Dispose Geometries & Materials
      headGeo.dispose();
      eyeGeo.dispose();
      irisGeo.dispose();
      pupilGeo.dispose();
      neckGeo.dispose();
      pistonGeo.dispose();
      robotTexture.dispose();
      humanTexture.dispose();
      morphMaterial.dispose();
      humanEyeMat.dispose();
      humanIrisMat.dispose();
      pupilMat.dispose();
      robotEyeMat.dispose();
      diodeMat.dispose();
      neckMat.dispose();
      pistonMat.dispose();

      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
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

  const robotPercent = Math.round((1.0 - localMorph) * 100);
  const humanPercent = Math.round(localMorph * 100);

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full min-h-[520px] lg:min-h-[660px] flex items-center justify-center select-none overflow-hidden ${className}`}
    >
      {/* Top Floating Telemetry Badge */}
      <div className="absolute top-4 left-4 pointer-events-none flex flex-col gap-1 font-mono text-[10px] text-[#667085] bg-white/95 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-[#E4E7EC] shadow-genjutsu z-10">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#C52B3A] animate-ping" />
          <span className="text-[#17191D] font-bold tracking-wider">3D BIOMECHANICAL SYNTHESIS</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-bold mt-0.5">
          <span className="text-[#667085]">TITANIUM CYBORG {robotPercent}%</span>
          <span className="text-[#AEB8C3]">•</span>
          <span className="text-[#C52B3A]">BIOLOGICAL HUMAN {humanPercent}%</span>
        </div>
        <div className="text-[10px] text-[#AEB8C3]">
          Engine: <span className="font-bold text-[#17191D]">THREE.JS WEBGL 2.0</span> ({fps} FPS)
        </div>
      </div>

      {/* Bottom Interactive Transformation Controller */}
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

          {/* Auto Toggle */}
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
          Move cursor to rotate head • Drag slider to peel titanium armor and reveal biological skin
        </p>
      </div>
    </div>
  );
};

export default RobotHumanMorphCanvas;
