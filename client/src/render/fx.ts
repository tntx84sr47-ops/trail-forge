/** Uniform objects shared by terrain, water, grass and weather so one write per frame reaches every material. */
export const fx = {
  time: { value: 0 },
  /** 0..1 how soaked the ground is (rises in rain, dries slowly). */
  wet: { value: 0 },
  /** 0..1 rain intensity right now (drives water ripples). */
  rain: { value: 0 },
  /** 0 low, 1 medium, 2 high ground shader detail. */
  groundDetail: { value: 2 },
  /** 0 low, 1 medium, 2 high water shader quality. */
  waterQ: { value: 2 },
  /** 0..1 daylight, drives water body colour. */
  day: { value: 1 },
  /** 0..1 lightning flash. */
  flash: { value: 0 },
};
