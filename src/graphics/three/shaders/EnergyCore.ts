
import * as THREE from 'three';

const vertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {

    vUv = uv;

    gl_Position =
      projectionMatrix *
      modelViewMatrix *
      vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;

  varying vec2 vUv;

  void main() {

    vec2 p = (vUv - 0.5) * 2.0;

    float r = length(p);

    float angle = atan(p.y, p.x);

    float pulse =
      1.0 + sin(uTime * 1.5) * 0.08;

    float core =
      exp(-r * r * 85.0 / pulse);

    float glow =
      exp(-r * r * 7.0);

    float wave =
      0.35 +
      sin(r * 30.0 - uTime * 2.0) * 0.25;

    float corona =
      exp(-r * 4.5) *
      (
        0.6 +
        sin(angle * 7.0 + uTime) * 0.2
      );

    vec3 color =

      vec3(0.2, 0.65, 1.0) * glow +

      vec3(0.55, 0.25, 1.0) *
      corona * wave +

      vec3(1.0) * core;

    float alpha = clamp(
      core + glow * 0.6 + corona * 0.2,
      0.0,
      1.0
    );

    alpha *=
      1.0 - smoothstep(0.65, 1.0, r);

    gl_FragColor = vec4(
      color,
      alpha
    );

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createEnergyCore():
  THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {

  const geometry = new THREE.PlaneGeometry(
    3.5,
    3.5,
  );

  const material = new THREE.ShaderMaterial({

    uniforms: {

      uTime: {
        value: 0,
      },
    },

    vertexShader,

    fragmentShader,

    transparent: true,

    depthWrite: false,

    depthTest: false,

    side: THREE.DoubleSide,

    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(
    geometry,
    material,
  );

  mesh.renderOrder = 5;

  return mesh;
}
