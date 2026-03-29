precision highp float;

uniform sampler2D uTexture;
uniform float uTime;
uniform vec4 uBox;        // xMin, yMin, xMax, yMax (normalized 0-1)
uniform float uEffect;    // 0.0 - 5.0
uniform vec2 uResolution;
uniform vec2 uVideoRes;
uniform float uJarvis;   // 0.0 = off, 1.0 = Jarvis HUD mode
uniform sampler2D uSegMask;
uniform float uSegEnabled; // 0.0 = off, 1.0 = person segmentation active

varying vec2 vUv;

// ──────────────────────────────────────────────
// Simplex 2D noise (Ashima Arts)
// ──────────────────────────────────────────────
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(
    0.211324865405187, 0.366025403784439,
   -0.577350269189626, 0.024390243902439
  );
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────
float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

vec3 fireGradient(float t) {
  vec3 darkRed = vec3(0.3, 0.0, 0.0);
  vec3 red     = vec3(0.8, 0.1, 0.0);
  vec3 orange  = vec3(1.0, 0.5, 0.0);
  vec3 yellow  = vec3(1.0, 1.0, 0.2);
  float s = clamp(t, 0.0, 1.0);
  vec3 c = mix(darkRed, red, smoothstep(0.0, 0.3, s));
  c = mix(c, orange, smoothstep(0.3, 0.6, s));
  c = mix(c, yellow, smoothstep(0.6, 1.0, s));
  return c;
}

vec3 thermalGradient(float t) {
  float s = clamp(t, 0.0, 1.0);
  vec3 darkBlue = vec3(0.0, 0.0, 0.2);
  vec3 blue     = vec3(0.0, 0.2, 0.8);
  vec3 green    = vec3(0.0, 0.8, 0.2);
  vec3 yellow   = vec3(1.0, 1.0, 0.0);
  vec3 red      = vec3(1.0, 0.0, 0.0);
  vec3 c = mix(darkBlue, blue, smoothstep(0.0, 0.25, s));
  c = mix(c, green, smoothstep(0.25, 0.5, s));
  c = mix(c, yellow, smoothstep(0.5, 0.75, s));
  c = mix(c, red, smoothstep(0.75, 1.0, s));
  return c;
}

void main() {
  vec2 uv = vec2(1.0 - vUv.x, vUv.y);

  // ────────────────────────────────────────────
  // Aspect-correct "cover" UV for texture sampling
  // ────────────────────────────────────────────
  float screenAspect = uResolution.x / max(uResolution.y, 1.0);
  float videoAspect  = uVideoRes.x  / max(uVideoRes.y, 1.0);
  vec2 texUv = uv;
  if (screenAspect > videoAspect) {
    float scale = videoAspect / screenAspect;
    texUv.y = 0.5 + (uv.y - 0.5) * scale;
  } else {
    float scale = screenAspect / videoAspect;
    texUv.x = 0.5 + (uv.x - 0.5) * scale;
  }

  // ────────────────────────────────────────────
  // UNCONDITIONAL texture sampling (critical!)
  // ────────────────────────────────────────────

  // Base video
  vec4 baseColor = texture2D(uTexture, texUv);

  // Burning: noise-distorted UVs
  float nVal = snoise(texUv * 4.0 + uTime * 0.5);
  vec2 burnUv = texUv + vec2(nVal * 0.02, nVal * 0.015);
  vec4 burnSample = texture2D(uTexture, burnUv);

  // Glitch: RGB channel offsets
  float glitchNoise = snoise(vec2(uTime * 3.0, texUv.y * 20.0));
  float glitchOffset = glitchNoise * 0.015;
  vec4 rSample = texture2D(uTexture, texUv + vec2(glitchOffset, 0.0));
  vec4 gSample = texture2D(uTexture, texUv);
  vec4 bSample = texture2D(uTexture, texUv - vec2(glitchOffset, 0.0));

  // Pixelated matrix: cell center sample
  float cols = 80.0;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float rows = cols / aspect;
  vec2 cellSize = vec2(1.0 / cols, 1.0 / rows);
  vec2 cellUv = floor(texUv / cellSize) * cellSize + cellSize * 0.5;
  vec4 matrixSample = texture2D(uTexture, cellUv);

  // Sobel: 8 neighbor samples for neon edges
  vec2 px = 1.0 / uResolution;
  vec4 tl = texture2D(uTexture, texUv + vec2(-px.x,  px.y));
  vec4 tc = texture2D(uTexture, texUv + vec2( 0.0,   px.y));
  vec4 tr = texture2D(uTexture, texUv + vec2( px.x,  px.y));
  vec4 ml = texture2D(uTexture, texUv + vec2(-px.x,  0.0));
  vec4 mr = texture2D(uTexture, texUv + vec2( px.x,  0.0));
  vec4 bl = texture2D(uTexture, texUv + vec2(-px.x, -px.y));
  vec4 bc = texture2D(uTexture, texUv + vec2( 0.0,  -px.y));
  vec4 br = texture2D(uTexture, texUv + vec2( px.x, -px.y));

  // ────────────────────────────────────────────
  // Box & border logic
  // ────────────────────────────────────────────
  bool hasBox = (uBox.z - uBox.x) > 0.001 && (uBox.w - uBox.y) > 0.001;
  bool insideBox = hasBox
    && uv.x > uBox.x && uv.x < uBox.z
    && uv.y > uBox.y && uv.y < uBox.w;

  float dLeft   = abs(uv.x - uBox.x);
  float dRight  = abs(uv.x - uBox.z);
  float dTop    = abs(uv.y - uBox.w);
  float dBottom = abs(uv.y - uBox.y);
  float dEdge   = min(min(dLeft, dRight), min(dTop, dBottom));

  float borderCore = hasBox ? (1.0 - smoothstep(0.0, 0.003, dEdge)) : 0.0;
  float borderGlow = hasBox ? (1.0 - smoothstep(0.0, 0.025, dEdge)) : 0.0;

  float cornerDist = 1.0;
  if (hasBox) {
    vec2 corners[4];
    corners[0] = vec2(uBox.x, uBox.y);
    corners[1] = vec2(uBox.z, uBox.y);
    corners[2] = vec2(uBox.x, uBox.w);
    corners[3] = vec2(uBox.z, uBox.w);
    for (int i = 0; i < 4; i++) {
      cornerDist = min(cornerDist, length(uv - corners[i]));
    }
  }
  float cornerGlow = hasBox ? (1.0 - smoothstep(0.0, 0.04, cornerDist)) * 0.6 : 0.0;

  vec3 borderCyan = vec3(0.0, 1.0, 0.94);

  // ────────────────────────────────────────────
  // Default: original video
  // ────────────────────────────────────────────
  vec4 finalColor = baseColor;

  float borderMix = max(borderCore, max(borderGlow * 0.35, cornerGlow));
  bool onBorder = borderCore > 0.1 && insideBox;

  if (insideBox && !onBorder) {
    int fx = int(uEffect);

    // ──── Effect 0: Burning ────
    if (fx == 0) {
      float lum = luma(burnSample.rgb);
      float noise = snoise(uv * 6.0 + uTime * 0.8) * 0.3 + 0.5;
      float heat = lum * noise * 1.5;
      finalColor = vec4(fireGradient(heat), 1.0);
    }

    // ──── Effect 1: Glow ────
    if (fx == 1) {
      float lum = luma(baseColor.rgb);
      float boosted = pow(lum, 1.2) * 1.5;
      float edgeNoise = snoise(uv * 10.0 + uTime * 0.3) * 0.1;
      boosted += edgeNoise;
      vec3 cyan = vec3(0.0, 1.0, 1.0);
      vec3 white = vec3(1.0);
      vec3 glow = mix(cyan * boosted, white, smoothstep(0.6, 0.9, boosted));
      finalColor = vec4(glow, 1.0);
    }

    // ──── Effect 2: Thermal Vision ────
    if (fx == 2) {
      float lum = luma(baseColor.rgb);
      finalColor = vec4(thermalGradient(lum), 1.0);
    }

    // ──── Effect 3: Pixelated Matrix ────
    if (fx == 3) {
      float lum = luma(matrixSample.rgb);
      vec2 cellPos = fract(uv / cellSize);
      float dist = length(cellPos - 0.5);
      vec3 darkGreen = vec3(0.0, 0.05, 0.0);
      vec3 brightGreen = vec3(0.0, 1.0, 0.0);
      float circle = 1.0 - smoothstep(0.3, 0.35, dist);
      float on = step(0.25, lum);
      vec3 color = mix(darkGreen, brightGreen * on * lum * 2.0, circle);
      finalColor = vec4(color, 1.0);
    }

    // ──── Effect 4: Glitch ────
    if (fx == 4) {
      vec3 glitchColor = vec3(rSample.r, gSample.g, bSample.b);
      float scanline = sin(uv.y * 800.0 + uTime * 10.0) * 0.04;
      glitchColor += scanline;
      float blockNoise = step(0.98, snoise(vec2(uTime * 5.0, floor(uv.y * 40.0))));
      glitchColor = mix(glitchColor, 1.0 - glitchColor, blockNoise * 0.5);
      finalColor = vec4(glitchColor, 1.0);
    }

    // ──── Effect 5: Neon Edges ────
    if (fx == 5) {
      float tlL = luma(tl.rgb);
      float tcL = luma(tc.rgb);
      float trL = luma(tr.rgb);
      float mlL = luma(ml.rgb);
      float mrL = luma(mr.rgb);
      float blL = luma(bl.rgb);
      float bcL = luma(bc.rgb);
      float brL = luma(br.rgb);

      float gx = -tlL - 2.0*mlL - blL + trL + 2.0*mrL + brL;
      float gy = -tlL - 2.0*tcL - trL + blL + 2.0*bcL + brL;
      float edge = sqrt(gx * gx + gy * gy);
      edge = clamp(edge * 3.0, 0.0, 1.0);

      vec3 neonCyan  = vec3(0.0, 1.0, 0.9);
      vec3 neonGreen = vec3(0.2, 1.0, 0.3);
      vec3 edgeColor = mix(neonCyan, neonGreen, sin(uTime * 0.5 + uv.y * 6.0) * 0.5 + 0.5);
      vec3 result = mix(baseColor.rgb * 0.3, edgeColor, edge);
      finalColor = vec4(result, 1.0);
    }
  }

  if (hasBox && borderMix > 0.0) {
    finalColor.rgb = mix(finalColor.rgb, borderCyan, borderMix);
  }

  // ────────────────────────────────────────────
  // Jarvis HUD mode: fullscreen cyan tint + edge overlay
  // ────────────────────────────────────────────
  if (uJarvis > 0.5) {
    float l = luma(finalColor.rgb);

    float tlJ = luma(tl.rgb);
    float tcJ = luma(tc.rgb);
    float trJ = luma(tr.rgb);
    float mlJ = luma(ml.rgb);
    float mrJ = luma(mr.rgb);
    float blJ = luma(bl.rgb);
    float bcJ = luma(bc.rgb);
    float brJ = luma(br.rgb);
    float jgx = -tlJ - 2.0*mlJ - blJ + trJ + 2.0*mrJ + brJ;
    float jgy = -tlJ - 2.0*tcJ - trJ + blJ + 2.0*bcJ + brJ;
    float jedge = clamp(sqrt(jgx*jgx + jgy*jgy) * 2.5, 0.0, 1.0);

    vec3 jarvisBase = vec3(l * 0.15, l * 0.5, l * 0.48);
    vec3 jarvisEdge = vec3(0.0, 1.0, 0.94) * jedge;
    vec3 jarvisColor = jarvisBase + jarvisEdge;

    float scanline = sin(uv.y * uResolution.y * 1.5) * 0.02;
    jarvisColor += scanline;

    if (uSegEnabled > 0.5) {
      float personMask = texture2D(uSegMask, texUv).r;
      float edgeSoft = smoothstep(0.4, 0.6, personMask);
      vec3 personGlow = finalColor.rgb + vec3(0.0, 0.04, 0.04);
      finalColor.rgb = mix(jarvisColor, personGlow, edgeSoft);
    } else {
      finalColor.rgb = jarvisColor;
    }
  }

  gl_FragColor = finalColor;
}
