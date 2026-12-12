
import * as THREE from 'three';

interface ParticleGlowOptions {
  size?: number;
  opacity?: number;
  intensity?: number;
  color?: THREE.ColorRepresentation;
  vertexColors?: boolean;
}

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform vec3 uColor;

  varying vec3 vColor;
  varying float vPulse;
  varying float vDepth;

  void main() {

    #ifdef USE_COLOR
      vColor = color;
    #else
      vColor = uColor;
    #endif

    vec4 mvPosition =
      modelViewMatrix * vec4(position, 1.0);

    float phase = dot(
      position,
      vec3(2.3, 1.7, 3.1)
    );

    vPulse =
      0.85 +
      sin(uTime * 1.4 + phase) * 0.15;

    vDepth = clamp(
      1.2 - (-mvPosition.z / 30.0),
      0.25,
      1.0
    );

    gl_PointSize = clamp(
      uSize *
      uPixelRatio *
      vPulse *
      (8.0 / max(1.0, -mvPosition.z)),
      1.0,
      64.0
    );

    gl_Position =
      projectionMatrix * mvPosition;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  uniform float uIntensity;

  varying vec3 vColor;
  varying float vPulse;
  varying float vDepth;

  void main() {

    vec2 uv = gl_PointCoord - 0.5;

    float radius = length(uv) * 2.0;

    if (radius > 1.0) {
      discard;
    }

    float core =
      exp(-radius * radius * 18.0);

    float halo =
      exp(-radius * radius * 4.5);

    float edge =
      1.0 - smoothstep(0.65, 1.0, radius);

    float alpha =
      (core * 0.85 + halo * 0.45) *
      edge *
      uOpacity *
      vPulse *
      vDepth;

    vec3 glow = mix(
      vColor,
      vec3(1.0),
      core * 0.45
    );

    gl_FragColor = vec4(
      glow * uIntensity,
      alpha
    );

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createParticleGlow(
  options: ParticleGlowOptions = {},
): THREE.ShaderMaterial {

  return new THREE.ShaderMaterial({

    uniforms: {

      uTime: {
        value: 0,
      },

      uSize: {
        value: options.size ?? 8,
      },

      uOpacity: {
        value: options.opacity ?? 0.85,
      },

      uIntensity: {
        value: options.intensity ?? 1.2,
      },

      uPixelRatio: {
        value: 1,
      },

      uColor: {
        value: new THREE.Color(
          options.color ?? '#38bdf8',
        ),
      },
    },

    vertexShader,

    fragmentShader,

    vertexColors: options.vertexColors ?? true,

    transparent: true,

    depthWrite: false,

    blending: THREE.AdditiveBlending,
  });
}
