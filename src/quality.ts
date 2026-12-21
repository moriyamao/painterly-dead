// Ultra remains available for existing saves and the extended benchmark.
export const tiers = {
  low:    { enemyCap: 30, shadow: 0,    brush: 32, rain: 120, particles: 420,  density: 0.45, far: 80,  dpr: 1 },
  medium: { enemyCap: 40, shadow: 1024, brush: 48, rain: 280, particles: 840,  density: 0.75, far: 110, dpr: 1 },
  high:   { enemyCap: 50, shadow: 2048, brush: 64, rain: 480, particles: 1400, density: 1,    far: 160, dpr: 1.25 },
  ultra:  { enemyCap: 50, shadow: 2048, brush: 64, rain: 480, particles: 1400, density: 1,    far: 320, dpr: 1.25 },
};
export const quality = { ...tiers.medium };
