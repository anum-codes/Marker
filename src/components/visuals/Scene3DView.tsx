import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { VisualElement } from '../../lib/lesson-schema/schema.ts';

type Scene3DProps = {
  element: Extract<VisualElement, { kind: 'scene_3d' }>;
  progress: number;
  isPlaying?: boolean;
};

export const Scene3DView: React.FC<Scene3DProps> = ({ element, progress, isPlaying = true }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [seasonView, setSeasonView] = useState<'june' | 'december'>('december');
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(280, container.clientWidth);
    const height = Math.max(220, container.clientHeight);

    // Software WebGL guard per Three.js directives
    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 1.8, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.enablePan = false;
    controls.minDistance = 3;
    controls.maxDistance = 9;

    // 3-point warm/cool lighting rig
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.9);
    scene.add(hemiLight);
    const sunDir = new THREE.DirectionalLight(0xfffbeb, 2.4);
    sunDir.position.set(seasonView === 'december' ? -5 : 5, 1.5, 2.5);
    scene.add(sunDir);

    const subjectGroup = new THREE.Group();
    scene.add(subjectGroup);

    const disposables: Array<{ dispose: () => void }> = [];
    let tiltSpinGroup: THREE.Group | null = null;

    if (element.props.preset === 'earth_tilt') {
      const tiltGroup = new THREE.Group();
      const tiltRad = THREE.MathUtils.degToRad(element.props.axialTiltDeg ?? 23.5);
      tiltGroup.rotation.z = -tiltRad;
      subjectGroup.add(tiltGroup);
      tiltSpinGroup = tiltGroup;

      // Composite multi-part Earth + atmosphere + axis rod + equator ring
      const earthGeo = new THREE.SphereGeometry(1.15, 32, 24);
      const earthMat = new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.65,
        metalness: 0.1,
      });
      const earthMesh = new THREE.Mesh(earthGeo, earthMat);
      tiltGroup.add(earthMesh);

      const landGeo = new THREE.SphereGeometry(1.165, 20, 16, 0, Math.PI * 0.9, 0.5, 1.2);
      const landMat = new THREE.MeshStandardMaterial({
        color: 0x15803d,
        roughness: 0.85,
        metalness: 0.05,
      });
      const landMesh = new THREE.Mesh(landGeo, landMat);
      tiltGroup.add(landMesh);

      const equatorGeo = new THREE.TorusGeometry(1.2, 0.025, 12, 48);
      const equatorMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.4 });
      const equatorMesh = new THREE.Mesh(equatorGeo, equatorMat);
      equatorMesh.rotation.x = Math.PI / 2;
      tiltGroup.add(equatorMesh);

      const axisGeo = new THREE.CylinderGeometry(0.03, 0.03, 3.1, 12);
      const axisMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.35, metalness: 0.3 });
      const axisMesh = new THREE.Mesh(axisGeo, axisMat);
      tiltGroup.add(axisMesh);

      // Sun marker in direction of sunlight
      const sunGeo = new THREE.SphereGeometry(0.32, 18, 16);
      const sunMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.8,
        roughness: 0.2,
      });
      const sunOrb = new THREE.Mesh(sunGeo, sunMat);
      sunOrb.position.set(seasonView === 'december' ? -2.8 : 2.8, 0.3, 0.4);
      subjectGroup.add(sunOrb);

      disposables.push(earthGeo, earthMat, landGeo, landMat, equatorGeo, equatorMat, axisGeo, axisMat, sunGeo, sunMat);
    } else if (element.props.preset === 'water_molecule') {
      const oGeo = new THREE.SphereGeometry(0.65, 24, 18);
      const oMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.15 });
      const hGeo = new THREE.SphereGeometry(0.38, 20, 16);
      const hMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, metalness: 0.05 });
      const bondGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.1, 12);
      const bondMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.6 });

      const oxygen = new THREE.Mesh(oGeo, oMat);
      const h1 = new THREE.Mesh(hGeo, hMat);
      h1.position.set(1.05, -0.75, 0);
      const h2 = new THREE.Mesh(hGeo, hMat);
      h2.position.set(-1.05, -0.75, 0);
      const b1 = new THREE.Mesh(bondGeo, bondMat);
      b1.position.set(0.52, -0.37, 0);
      b1.rotation.z = 0.92;
      const b2 = new THREE.Mesh(bondGeo, bondMat);
      b2.position.set(-0.52, -0.37, 0);
      b2.rotation.z = -0.92;

      subjectGroup.add(oxygen, h1, h2, b1, b2);
      disposables.push(oGeo, oMat, hGeo, hMat, bondGeo, bondMat);
    } else if (element.props.preset === 'dna_helix') {
      const helixGroup = new THREE.Group();
      const sphereGeo = new THREE.SphereGeometry(0.11, 14, 12);
      const rungGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.4, 8);
      const strandAMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.2 });
      const strandBMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.3, metalness: 0.2 });
      const pairMat1 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35 });
      const pairMat2 = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 });
      disposables.push(sphereGeo, rungGeo, strandAMat, strandBMat, pairMat1, pairMat2);

      const steps = 16;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const y = (t - 0.5) * 3.2;
        const ang = t * Math.PI * 2.6;
        const r = 0.72;
        const x1 = Math.cos(ang) * r;
        const z1 = Math.sin(ang) * r;

        const nodeA = new THREE.Mesh(sphereGeo, strandAMat);
        nodeA.position.set(x1, y, z1);
        const nodeB = new THREE.Mesh(sphereGeo, strandBMat);
        nodeB.position.set(-x1, y, -z1);

        const rung = new THREE.Mesh(rungGeo, i % 2 === 0 ? pairMat1 : pairMat2);
        rung.position.set(0, y, 0);
        rung.rotation.z = Math.PI / 2;
        rung.rotation.y = -ang;

        helixGroup.add(nodeA, nodeB, rung);
      }
      helixGroup.rotation.z = 0.25;
      subjectGroup.add(helixGroup);
    } else {
      const polyGeo = new THREE.IcosahedronGeometry(1.1, 0);
      const polyMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3, metalness: 0.35 });
      const wireGeo = new THREE.EdgesGeometry(polyGeo);
      const wireMat = new THREE.LineBasicMaterial({ color: 0xf8fafc });
      const solid = new THREE.Mesh(polyGeo, polyMat);
      const edges = new THREE.LineSegments(wireGeo, wireMat);
      subjectGroup.add(solid, edges);
      disposables.push(polyGeo, polyMat, wireGeo, wireMat);
    }

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let userDragging = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } catch {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min(0.08, Math.max(0, (now - lastTime) / 1000));
        lastTime = now;

        const shouldSpin = isPlayingRef.current && !userDragging;
        if (shouldSpin) {
          if (tiltSpinGroup) {
            tiltSpinGroup.rotation.y += dt * 0.55;
          } else {
            subjectGroup.rotation.y += dt * 0.45;
          }
        }

        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty || (isPlayingRef.current && !userDragging && !isSoftwareGl)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const onStartDrag = () => {
      userDragging = true;
    };
    const onEndDrag = () => {
      userDragging = false;
      requestRender();
    };
    controls.addEventListener('start', onStartDrag);
    controls.addEventListener('end', onEndDrag);
    controls.addEventListener('change', requestRender);
    requestRender();

    const onResize = () => {
      if (!container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(180, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onStartDrag);
      controls.removeEventListener('end', onEndDrag);
      controls.removeEventListener('change', requestRender);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [element.props.preset, element.props.axialTiltDeg, seasonView]);

  return (
    <div
      className="w-full h-full flex flex-col rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-[#F2EFE9]/70 dark:bg-[#14191D] overflow-hidden"
      style={{ opacity: Math.min(1, progress * 1.4) }}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-xs">
        <span className="font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
          {element.props.title}
        </span>
        {element.props.preset === 'earth_tilt' && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSeasonView('june')}
              className={`px-2 py-0.5 rounded font-medium ${
                seasonView === 'june'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#5C5850] dark:text-[#9AA5B1] hover:bg-black/5'
              }`}
            >
              June Sunlight
            </button>
            <button
              type="button"
              onClick={() => setSeasonView('december')}
              className={`px-2 py-0.5 rounded font-medium ${
                seasonView === 'december'
                  ? 'bg-[#C2410C] text-white'
                  : 'text-[#5C5850] dark:text-[#9AA5B1] hover:bg-black/5'
              }`}
            >
              December Sunlight
            </button>
          </div>
        )}
      </div>
      <div ref={mountRef} className="flex-1 w-full min-h-[210px] cursor-grab active:cursor-grabbing" />
      <div className="px-3 py-1.5 text-[11px] text-[#5C5850] dark:text-[#9AA5B1] border-t border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329]">
        Drag to rotate 3D model · Scroll to zoom
      </div>
    </div>
  );
};
