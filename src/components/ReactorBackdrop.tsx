import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { PALETTES } from "../game/constants";
import type { PaletteName, Phase } from "../game/types";

export function ReactorBackdrop({ pulse, palette, phase }: { pulse: number; palette: PaletteName; phase: Phase }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const pulseRef = useRef(0);
  const phaseRef = useRef(phase);

  useEffect(() => {
    pulseRef.current = 1;
  }, [pulse]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch {
      host.dataset.fallback = "true";
      return;
    }
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setClearColor(0x05070a, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x06080b, 0.038);
    const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 80);
    camera.position.set(0, 3.8, 16);
    camera.lookAt(0, 0, -3);

    scene.add(new THREE.HemisphereLight(0xb9c8d2, 0x050607, 1.25));
    const keyLight = new THREE.DirectionalLight(0xf2f5f6, 3.2);
    keyLight.position.set(-4, 9, 8);
    scene.add(keyLight);
    const paletteColors = PALETTES[palette];
    const leftColor = new THREE.Color(paletteColors.left);
    const rightColor = new THREE.Color(paletteColors.right);
    const leftLight = new THREE.PointLight(leftColor, 38, 24, 2);
    leftLight.position.set(-7, 1, 0);
    scene.add(leftLight);
    const rightLight = new THREE.PointLight(rightColor, 38, 24, 2);
    rightLight.position.set(7, 1, 0);
    scene.add(rightLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({ color: 0x080b0e, metalness: 0.82, roughness: 0.56, transparent: true, opacity: 0.88 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -4.2, -8);
    scene.add(floor);
    const grid = new THREE.GridHelper(60, 60, 0x36414a, 0x151b21);
    grid.position.set(0, -4.15, -8);
    scene.add(grid);

    const reactor = new THREE.Group();
    reactor.position.set(0, 0.3, -5);
    scene.add(reactor);
    const ringMaterial = new THREE.MeshStandardMaterial({ color: 0x69747d, metalness: 0.96, roughness: 0.24 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x20272d, metalness: 0.9, roughness: 0.35 });
    const rings: THREE.Mesh[] = [];
    [5.6, 6.35, 7.15].forEach((radius, index) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, index === 1 ? 0.11 : 0.055, 10, 160), index === 1 ? darkMetal : ringMaterial);
      ring.rotation.set(0.82 + index * 0.17, index * 0.28, index * 0.45);
      reactor.add(ring);
      rings.push(ring);
    });

    const railMaterials = [leftColor, rightColor].map((color) => new THREE.MeshStandardMaterial({
      color: 0x11161a,
      emissive: color,
      emissiveIntensity: 2.2,
      metalness: 0.7,
      roughness: 0.25
    }));
    [-6.1, 6.1].forEach((x, index) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 10, 0.075), railMaterials[index]);
      rail.position.set(x, 0, -1);
      reactor.add(rail);
      for (let step = -4; step <= 4; step += 1) {
        const collar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.28), ringMaterial);
        collar.position.set(x, step * 1.1, -1);
        reactor.add(collar);
      }
    });

    for (let index = 0; index < 14; index += 1) {
      const angle = index / 14 * Math.PI * 2;
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.4 + (index % 3) * 0.7, 0.5), index % 2 ? ringMaterial : darkMetal);
      pylon.position.set(Math.cos(angle) * 8.2, -2.4, Math.sin(angle) * 3.6 - 1);
      pylon.rotation.y = -angle;
      reactor.add(pylon);
    }

    const blockGeometry = new RoundedBoxGeometry(0.72, 0.72, 0.72, 3, 0.08);
    const sculptureMaterials = [leftColor, rightColor].map((color) => new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.48,
      metalness: 0.72,
      roughness: 0.25
    }));
    const sculptureCells = [
      [[-1, 1], [-1, 0], [0, 0], [1, 0]],
      [[1, 1], [-1, 0], [0, 0], [1, 0]]
    ];
    const sculptures = sculptureCells.map((cells, handIndex) => {
      const group = new THREE.Group();
      cells.forEach(([x, y]) => {
        const block = new THREE.Mesh(blockGeometry, sculptureMaterials[handIndex]);
        block.position.set(x * 0.75, y * 0.75, 0);
        group.add(block);
      });
      group.position.set(handIndex === 0 ? -8.2 : 8.2, 2.6, -1.5);
      group.rotation.set(0.35, handIndex === 0 ? 0.5 : -0.5, handIndex === 0 ? -0.18 : 0.18);
      scene.add(group);
      return group;
    });

    const particleCount = 620;
    const positions = new Float32Array(particleCount * 3);
    for (let index = 0; index < particleCount; index += 1) {
      positions[index * 3] = (Math.random() - 0.5) * 34;
      positions[index * 3 + 1] = (Math.random() - 0.5) * 17;
      positions[index * 3 + 2] = -Math.random() * 25 + 5;
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(particleGeometry, new THREE.PointsMaterial({
      color: 0x9aa6ae,
      size: 0.035,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    }));
    scene.add(particles);

    const shockMaterial = new THREE.MeshBasicMaterial({ color: 0xf4f7f8, transparent: true, opacity: 0, depthWrite: false });
    const shockwave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 96), shockMaterial);
    shockwave.position.set(0, 0, 0);
    scene.add(shockwave);
    let shockProgress = 2;

    const pointer = new THREE.Vector2();
    const pointerTarget = new THREE.Vector2();
    const onPointerMove = (event: PointerEvent) => {
      pointerTarget.set(event.clientX / window.innerWidth * 2 - 1, -(event.clientY / window.innerHeight * 2 - 1));
    };
    if (!reducedMotion) window.addEventListener("pointermove", onPointerMove, { passive: true });

    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (reducedMotion) renderer.render(scene, camera);
    };
    resize();
    window.addEventListener("resize", resize);

    let animation = 0;
    let previous = performance.now();
    const animate = (now: number) => {
      const delta = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      if (!document.hidden) {
        pointer.lerp(pointerTarget, 0.035);
        const active = phaseRef.current === "playing" || phaseRef.current === "title";
        const time = now / 1000;
        reactor.rotation.y = Math.sin(time * 0.12) * 0.09 + pointer.x * 0.06;
        rings.forEach((ring, index) => { ring.rotation.z += delta * (index % 2 ? -0.07 : 0.045); });
        sculptures.forEach((sculpture, index) => {
          sculpture.rotation.y += delta * (index ? -0.13 : 0.13);
          sculpture.position.y = 2.6 + Math.sin(time * 0.55 + index * Math.PI) * 0.22;
        });
        particles.rotation.y = time * 0.009;
        camera.position.x += (pointer.x * 1.35 - camera.position.x) * 0.025;
        camera.position.y += (3.8 + pointer.y * 0.55 - camera.position.y) * 0.025;
        camera.lookAt(pointer.x * 0.35, pointer.y * 0.2, -3);
        if (pulseRef.current > 0) {
          shockProgress = 0;
          pulseRef.current = 0;
        }
        shockProgress += delta * 1.35;
        const shock = Math.max(0, 1 - shockProgress);
        shockwave.scale.setScalar(1 + shockProgress * 8);
        shockMaterial.opacity = shock * 0.65;
        railMaterials.forEach((material) => { material.emissiveIntensity = (active ? 1.8 : 0.65) + shock * 4; });
        leftLight.intensity = 30 + shock * 55;
        rightLight.intensity = 30 + shock * 55;
        renderer.render(scene, camera);
      }
      animation = requestAnimationFrame(animate);
    };
    if (reducedMotion) renderer.render(scene, camera);
    else animation = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animation);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [palette]);

  return <div ref={hostRef} className="reactor-backdrop" aria-hidden="true" />;
}
