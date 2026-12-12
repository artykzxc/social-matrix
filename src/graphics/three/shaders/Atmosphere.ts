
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
  uniform float uOpacity;

  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec2 vUv;

  float hash(vec2 p) {

    return fract(
      sin(dot(p, vec2(127.1, 311.7))) *
      43758.5453
    );
  }

  float noise(vec2 p) {

    vec2 i = floor(p);
    vec2 f = fract(p);

    vec2 u = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        hash(i),
        hash(i + vec2(1.0, 0.0)),
        u.x
      ),
      mix(
        hash(i + vec2(0.0, 1.0)),
        hash(i + vec2(1.0, 1.0)),
        u.x
      ),
      u.y
    );
  }

  float fbm(vec2 p) {

    float value = 0.0;
    float amplitude = 0.5;

    for (int i = 0; i < 5; i++) {

      value += amplitude * noise(p);

      p = p * 2.03 + vec2(3.7, 1.9);

      amplitude *= 0.5;
    }

    return value;
  }

  void main() {

    vec2 p = (vUv - 0.5) * 3.0;

    float time = uTime * 0.035;

    vec2 warp = vec2(

      fbm(p + vec2(time, 0.0)),

      fbm(p + vec2(5.2, 1.3 - time))
    );

    float cloud = fbm(
      p * 2.0 + warp * 2.5
    );

    float density = smoothstep(
      0.28,
      0.8,
      cloud
    );

    float vignette = 1.0 - smoothstep(
      0.15,
      1.5,
      length(p)
    );

    vec3 color = mix(
      uColorA,
      uColorB,
      warp.x
    );

    gl_FragColor = vec4(
      color * density,
      density * vignette * uOpacity
    );

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createAtmosphere(
  colorA: THREE.ColorRepresentation = '#38bdf8',
  colorB: THREE.ColorRepresentation = '#8b5cf6',
): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {

  const geometry = new THREE.PlaneGeometry(
    16,
    10,
  );

  const material = new THREE.ShaderMaterial({

    uniforms: {

      uTime: {
        value: 0,
      },

      uOpacity: {
        value: 0.28,
      },

      uColorA: {
        value: new THREE.Color(colorA),
      },

      uColorB: {
        value: new THREE.Color(colorB),
      },
    },

    vertexShader,

    fragmentShader,

    transparent: true,

    depthWrite: false,

    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(
    geometry,
    material,
  );

  mesh.position.z = -5;

  mesh.renderOrder = -10;

  return mesh;
}
