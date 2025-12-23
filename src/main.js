import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import * as dat from 'dat.gui';
import vertexShader from './sharders/vertext.glsl';
import fragmentShader from './sharders/fragment.glsl';

gsap.registerPlugin(ScrollTrigger);

// dat.GUI Controls
const gui = new dat.GUI();
const params = {
  // Scroll Distortion
  scrollDistortionIntensity: 1.0,
  scrollDistortionFrequency: 10.0,
  scrollDistortionSpeed: 1.0,
  scrollWaveDecay: 0.8,
  
  // Hover Effects
  rgbShiftIntensity: 0.02,
  zoomIntensity: 0.15,
  rotationIntensity: 0.1,
  hoverDuration: 0.4,
  
  // Advanced
  wireframe: false,
};

const distortionFolder = gui.addFolder('Scroll Distortion');
distortionFolder.add(params, 'scrollDistortionIntensity', 0, 5).name('Intensity');
distortionFolder.add(params, 'scrollDistortionFrequency', 1, 30).name('Frequency');
distortionFolder.add(params, 'scrollDistortionSpeed', 0, 3).name('Speed');
distortionFolder.add(params, 'scrollWaveDecay', 0.1, 2).name('Decay Speed');
distortionFolder.open();

const effectsFolder = gui.addFolder('Hover Effects');
effectsFolder.add(params, 'rgbShiftIntensity', 0, 0.1).name('RGB Shift');
effectsFolder.add(params, 'zoomIntensity', 0, 0.5).name('Zoom');
effectsFolder.add(params, 'rotationIntensity', 0, 0.3).name('Rotation');
effectsFolder.add(params, 'hoverDuration', 0.1, 1).name('Duration');

const debugFolder = gui.addFolder('Debug');
debugFolder.add(params, 'wireframe').name('Wireframe').onChange((value) => {
  planes.forEach(({ plane }) => {
    plane.material.wireframe = value;
  });
});

// Scene Setup
const canvas = document.querySelector('#canvas');
const scene = new THREE.Scene();
const lenis = new Lenis({ 
  lerp: 0.1, 
  smoothWheel: true,
  wheelMultiplier: 1.0,
});

lenis.on('scroll', ScrollTrigger.update);

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});

gsap.ticker.lagSmoothing(0);

// Camera Setup
const fov = 75;
const getCameraDistance = () => window.innerHeight / (2 * Math.tan((fov * Math.PI) / 360));

const camera = new THREE.PerspectiveCamera(
  fov,
  window.innerWidth / window.innerHeight,
  0.1,
  5000
);
camera.position.z = getCameraDistance();

// Renderer Setup
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

// Raycaster & Mouse (optimized)
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2(-1, -1);
const targetMouse = new THREE.Vector2(-1, -1);
const smoothMouse = new THREE.Vector2(-1, -1);
let isMouseMoving = false;
let mouseMoveTimeout;

window.addEventListener('mousemove', (event) => {
  targetMouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  targetMouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
  
  isMouseMoving = true;
  clearTimeout(mouseMoveTimeout);
  mouseMoveTimeout = setTimeout(() => {
    isMouseMoving = false;
  }, 100);
}, { passive: true });

function updateSmoothMouse() {
  if (!isMouseMoving && Math.abs(smoothMouse.x - targetMouse.x) < 0.001 && 
      Math.abs(smoothMouse.y - targetMouse.y) < 0.001) {
    return;
  }
  smoothMouse.x += (targetMouse.x - smoothMouse.x) * 0.1;
  smoothMouse.y += (targetMouse.y - smoothMouse.y) * 0.1;
  mouse.copy(smoothMouse);
}

// Create Planes from Images
const imgs = document.querySelectorAll('.hover-image');
const planes = [];
let time = 0;

imgs.forEach((img) => {
  const rect = img.getBoundingClientRect();
  const texture = new THREE.TextureLoader().load(img.src);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const geometry = new THREE.PlaneGeometry(rect.width, rect.height, 32, 32);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    wireframe: params.wireframe,
    uniforms: {
      uTexture: { value: texture },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uHover: { value: 0.0 },
      uTime: { value: 0.0 },
      uRGBShift: { value: 0.0 },
      uRotation: { value: 0.0 },
      uScrollWave: { value: 0.0 },
      uDistortionIntensity: { value: params.scrollDistortionIntensity },
      uDistortionFrequency: { value: params.scrollDistortionFrequency },
      uDistortionSpeed: { value: params.scrollDistortionSpeed },
      uRGBIntensity: { value: params.rgbShiftIntensity },
      uZoomIntensity: { value: params.zoomIntensity },
      uRotationIntensity: { value: params.rotationIntensity },
    },
    transparent: true,
    vertexShader,
    fragmentShader,
  });

  const plane = new THREE.Mesh(geometry, material);
  plane.position.x = rect.left + rect.width / 2 - window.innerWidth / 2;
  plane.position.y = -(rect.top + rect.height / 2 - window.innerHeight / 2);

  scene.add(plane);
  planes.push({ plane, img });
});

// Optimized Scroll Event with Wave Trigger
let scrollTimeout;
let isScrolling = false;

window.addEventListener('scroll', () => {
  clearTimeout(scrollTimeout);
  isScrolling = true;
  
  planes.forEach(({ plane, img }) => {
    const rect = img.getBoundingClientRect();
    const isVisible = rect.top < window.innerHeight && rect.bottom > 0;
    
    if (isVisible) {
      gsap.to(plane.material.uniforms.uScrollWave, {
        value: 1,
        duration: 0.15,
        ease: "power1.out",
        overwrite: true
      });
    }
    
    gsap.to(plane.position, {
      x: rect.left + rect.width / 2 - window.innerWidth / 2,
      y: -(rect.top + rect.height / 2 - window.innerHeight / 2),
      duration: 0.6,
      ease: "power3.out",
      overwrite: true
    });
  });

  scrollTimeout = setTimeout(() => {
    isScrolling = false;
    planes.forEach(({ plane }) => {
      gsap.to(plane.material.uniforms.uScrollWave, {
        value: 0,
        duration: params.scrollWaveDecay,
        ease: "power2.out",
        overwrite: true
      });
    });
  }, 100);
}, { passive: true });

// Optimized Resize Handler
let resizeTimeout;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimeout);
  
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.position.z = getCameraDistance();
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);

  resizeTimeout = setTimeout(() => {
    planes.forEach(({ plane, img }) => {
      const rect = img.getBoundingClientRect();
      
      plane.geometry.dispose();
      plane.geometry = new THREE.PlaneGeometry(rect.width, rect.height, 32, 32);
      
      gsap.to(plane.position, {
        x: rect.left + rect.width / 2 - window.innerWidth / 2,
        y: -(rect.top + rect.height / 2 - window.innerHeight / 2),
        duration: 0.5,
        ease: "power2.out",
        overwrite: true
      });
    });
  }, 100);
}, { passive: true });

// Optimized Animation Loop
let lastIntersectedObject = null;

function animate() {
  requestAnimationFrame(animate);
  time += 0.016;
  
  updateSmoothMouse();

  // Only perform raycasting if mouse is moving
  if (isMouseMoving || lastIntersectedObject) {
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(planes.map(p => p.plane));

    // Reset all non-hovered planes efficiently
    planes.forEach(({ plane }) => {
      if (!intersects.length || intersects[0].object !== plane) {
        plane.material.uniforms.uMouse.value.set(-1, -1);
        
        if (plane.material.uniforms.uHover.value > 0.01) {
          gsap.to(plane.material.uniforms.uHover, {
            value: 0,
            duration: 0.8,
            ease: "power3.out",
            overwrite: true
          });
        }
        
        if (plane.material.uniforms.uRGBShift.value > 0.01) {
          gsap.to(plane.material.uniforms.uRGBShift, {
            value: 0,
            duration: 0.8,
            ease: "power3.out",
            overwrite: true
          });
        }

        if (plane.material.uniforms.uRotation.value > 0.01) {
          gsap.to(plane.material.uniforms.uRotation, {
            value: 0,
            duration: 0.7,
            ease: "power2.out",
            overwrite: true
          });
        }
      }
    });

    // Hover Effects
    if (intersects.length > 0) {
      const { object, uv } = intersects[0];
      lastIntersectedObject = object;
      object.material.uniforms.uMouse.value.copy(uv);
      
      gsap.to(object.material.uniforms.uHover, {
        value: 1,
        duration: params.hoverDuration,
        ease: "power2.out",
        overwrite: true
      });
      
      gsap.to(object.material.uniforms.uRGBShift, {
        value: 1,
        duration: params.hoverDuration,
        ease: "power2.out",
        overwrite: true
      });

      gsap.to(object.material.uniforms.uRotation, {
        value: 1,
        duration: params.hoverDuration + 0.2,
        ease: "power2.out",
        overwrite: true
      });

      gsap.to(camera.position, {
        x: object.position.x * 0.02,
        y: object.position.y * 0.02,
        duration: 1,
        ease: "power2.out",
        overwrite: true
      });
    } else {
      lastIntersectedObject = null;
      gsap.to(camera.position, {
        x: 0,
        y: 0,
        duration: 1.2,
        ease: "power2.out",
        overwrite: true
      });
    }
  }

  // Update uniforms from dat.GUI (only time-based updates)
  planes.forEach(({ plane }) => {
    plane.material.uniforms.uTime.value = time;
    plane.material.uniforms.uDistortionIntensity.value = params.scrollDistortionIntensity;
    plane.material.uniforms.uDistortionFrequency.value = params.scrollDistortionFrequency;
    plane.material.uniforms.uDistortionSpeed.value = params.scrollDistortionSpeed;
    plane.material.uniforms.uRGBIntensity.value = params.rgbShiftIntensity;
    plane.material.uniforms.uZoomIntensity.value = params.zoomIntensity;
    plane.material.uniforms.uRotationIntensity.value = params.rotationIntensity;
  });

  renderer.render(scene, camera);
}

animate();