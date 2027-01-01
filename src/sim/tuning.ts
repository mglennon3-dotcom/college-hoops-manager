/**
 * Every number that shapes how games play out, kept apart from the rules of the
 * sport (rules.ts) and from the engine (game.ts). `npm run calibrate` shows what a
 * change here does. Shot and foul terms are in logits; rating effects are per
 * deviation (10 rating points).
 */
export const TUNING = {
  // Clock
  possessionSeconds: 17.2,
  possessionSpread: 6.6,
  paceSeconds: 1.15,
  secondChanceSeconds: 7,
  transitionChance: { steal: 0.5, defReb: 0.16, other: 0.02 },
  transitionSeconds: 5,

  // Turnovers, per chance with the ball
  turnover: -1.72,
  turnoverSecondChance: -0.75,
  turnoverSkill: 0.17,
  turnoverPressureStyle: 0.06,
  stealShare: 0.575,
  offensiveFoulShare: 0.15,

  // Non-shooting fouls by the defense, per chance
  floorFoul: 0.104,

  // Shot selection
  threeShare: -0.5,
  threeStyle: 0.2,
  rimShareOfTwos: 0.57,

  // Making shots
  make: { rim: 0.59, mid: -0.41, three: -0.685 },
  shooterSkill: { rim: 0.19, mid: 0.2, three: 0.2 },
  defenderSkill: { rim: 0.17, mid: 0.13, three: 0.1 },
  passingSkill: 0.06,
  transitionBonus: 0.35,
  secondChanceBonus: 0.05,
  lateClockPenalty: 0.28,
  heavePenalty: 1.6,
  homeEdge: 0.057,
  /** Leaders ease off and trailers press: shot logit per point of lead. */
  leadDrag: 0.011,
  leadDragCap: 25,

  /** Tied in the closing seconds: a set defense and a swallowed whistle. */
  lastShotPenalty: 0.45,
  lastShotFouls: 0.5,

  // Blocks
  block: { rim: 0.13, mid: 0.05, three: 0.007 },
  blockSkill: 0.45,

  // Shooting fouls
  shootingFoul: { rim: 0.228, mid: 0.07, three: 0.017 },
  foulSkill: 0.12,
  homeFoulEdge: 0.03,
  /** Made-shot chance multiplier when fouled in the act. */
  andOne: 0.42,

  // Free throws
  ftMake: 0.9,
  ftSkill: 0.42,

  // Rebounds
  offReb: -0.79,
  rebSkill: 0.3,
  crashStyle: 0.08,
  offRebOnFreeThrow: -0.95,
  rebounderSkill: 0.5,

  // Assists on made shots
  assist: { rim: 0.44, mid: 0.31, three: 0.79 },
  assisterSkill: 0.55,

  // Who shoots
  usageSkill: 0.35,

  // Fatigue
  drainPerSecond: 0.00062,
  restPerSecond: 0.0016,
  mediaTimeoutRest: 0.05,
  halftimeRest: 0.3,
  fatigueCost: 1.3,

  // Substitutions
  energyWeight: 5.5,
  stayOnFloor: 0.3,
} as const;
