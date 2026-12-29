// The adaptive loop only has timing samples after the welcome screen.
// Limit the initial framebuffer and shadow allocations on smaller devices.
export function smartPreset(hd, { coarse, memory }) {
  if (coarse || (memory && memory <= 4)) {
    return {
      ...hd, shadowSize: 1536, pixBudget: 1.45e6, pr: 1.65, msaa: 2,
      reflectScale: .35, reflectEvery: 3, particleScale: .8, grass: .7, bloomLevels: 4,
    };
  }
  return { ...hd, shadowSize: 3072, pixBudget: 4.2e6 };
}
