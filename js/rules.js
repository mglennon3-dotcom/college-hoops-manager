"use strict";
/* The rules of the sport, then the numbers that shape play. The engine hard-codes neither. */

/** NCAA men's rules: two 20-minute halves, one-and-one at 7 team fouls, two shots at 10. */
const MENS_RULES = {
  periods: 2,
  periodSeconds: 20 * 60,
  overtimeSeconds: 5 * 60,
  shotClock: 30,
  shotClockReset: 20,
  foulLimit: 5,
  oneAndOneAt: 7,
  doubleBonusAt: 10,
  foulsCarryToOvertime: true,
  mediaTimeoutsAt: [16 * 60, 12 * 60, 8 * 60, 4 * 60],
  /** A coach's own timeouts: for the game, the most that carry into the second half, and extra per overtime. */
  timeouts: 4,
  timeoutsAfterHalf: 3,
  overtimeTimeouts: 1,
};

/**
 * Every number that shapes how games play out, kept apart from the rules of the
 * sport (above) and from the engine (engine.js). `node tools/calibrate.js` shows what a
 * change here does. Shot and foul terms are in logits; rating effects are per
 * deviation (10 rating points).
 */
const TUNING = {
  // Clock
  possessionSeconds: 17.2,
  possessionSpread: 6.6,
  paceSeconds: 0.55,
  secondChanceSeconds: 7,
  transitionChance: { steal: 0.5, defReb: 0.16, other: 0.02 },
  transitionSeconds: 5,
  // Turnovers, per chance with the ball
  turnover: -1.72,
  turnoverSecondChance: -0.75,
  turnoverSkill: 0.24,
  turnoverPressureStyle: 0.06,
  /** What pressure costs in fouls away from the shot. */
  foulPressureStyle: 0.1,
  /** Shot logit at the rim given up by gambling for steals. */
  pressureOpenings: 0.065,
  stealShare: 0.575,
  offensiveFoulShare: 0.15,
  // Non-shooting fouls by the defense, per chance
  floorFoul: 0.104,
  // Shot selection
  threeShare: -0.655,
  threeStyle: 0.09,
  rimShareOfTwos: 0.57,
  // Making shots
  make: { rim: 0.545, mid: -0.45, three: -0.705 },
  shooterSkill: { rim: 0.19, mid: 0.2, three: 0.2 },
  defenderSkill: { rim: 0.17, mid: 0.13, three: 0.1 },
  passingSkill: 0.06,
  transitionBonus: 0.35,
  secondChanceBonus: 0.05,
  lateClockPenalty: 0.28,
  heavePenalty: 1.6,
  homeEdge: 0.057,
  /** Shot logit at each end for one point per 100 possessions of form. */
  formShot: 0.018,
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
  shootingFoul: { rim: 0.226, mid: 0.07, three: 0.017 },
  foulSkill: 0.12,
  homeFoulEdge: 0.03,
  /** Made-shot chance multiplier when fouled in the act. */
  andOne: 0.42,
  /** Fouls a team must have left between its players before it will foul on its coach's order. */
  foulsToKeep: 34,
  /**
   * The end of a close game: the last period or overtime, this many seconds left and a margin this small.
   * There a hidden clutch rating adds, per deviation, shot logit, free-throw logit and a call for the ball.
   */
  clutch: { seconds: 300, margin: 5, shot: 0.09, ft: 0.09, ball: 0.22 },
  /**
   * The newer ratings, per deviation. Each works as a difference between the two sides, so an ordinary game
   * is hardly changed. Strength: shots at the rim against the man on him, and rebounds. Speed: fast breaks, and
   * beating his man to the rim. Athleticism: finishing on the break and after offensive rebounds.
   * Basketball IQ: running the packages well, at both ends, and fewer turnovers.
   */
  /**
   * `leadDrag` is added to the one above: with it, games land about 10 points from what the teams' strength
   * says, close to the 10.0-10.3 measured against point spreads in two sets of real games.
   */
  /** `base` takes back the scoring that better-fitting lineups add across the league. */
  skills: { base: -0.022, leadDrag: 0.006, strengthRim: 0.045, strengthBoards: 0.05, speedBreak: 0.18, speedRim: 0.03, athleticFinish: 0.1, iqShot: 0.03, iqTurnover: 0.06 },
  /** Players out of position make good teams better and thin ones worse; this takes that back. Only in games with positions (js/spots.js). */
  spots: { leadDrag: 0.001 },
  /**
   * The tactics sliders, for each step of a slider and each point of its fit (js/tactics.js): shot logit for pace, stars and
   * threes, turnover logit for pressure and rebound logit for the boards. `known` is the shot logit between two styles known 100 apart.
   * `threeHabit` is how much a player's own taste for threes counts (0.62 without sliders), now that coaches with shooters call for more.
   * `base` takes back what coaches add across the league by choosing well. Only in games with `tactics`.
   */
  tactics: { pace: 0.04, stars: 0.04, threes: 0.04, pressure: 0.072, crashBoards: 0.17, known: 0.23, threeHabit: 0.44, base: { shot: -0.034, turnover: -0.026, boards: -0.087 } },
  // Free throws
  ftMake: 0.9,
  ftSkill: 0.42,
  // Rebounds
  offReb: -0.79,
  rebSkill: 0.3,
  crashStyle: 0.08,
  /** Extra fast breaks allowed after a missed shot, per deviation of crashing the boards. */
  crashExposure: 0.75,
  offRebOnFreeThrow: -0.95,
  rebounderSkill: 0.5,
  // Assists on made shots
  assist: { rim: 0.43, mid: 0.305, three: 0.775 },
  assisterSkill: 0.55,
  // Who shoots
  usageSkill: 0.35,
  /** A star can only want the ball so much more than an ordinary player, in deviations: it levels off towards this. Only in games with `share`. */
  usageMost: 1.7,
  // Fatigue
  drainPerSecond: 0.00062,
  restPerSecond: 0.0016,
  mediaTimeoutRest: 0.05,
  /** A coach's timeout is shorter than a media one. */
  timeoutRest: 0.03,
  halftimeRest: 0.3,
  /** Extra drain from playing fast and from pressuring the ball, per deviation. */
  paceEffort: 0.05,
  pressureEffort: 0.07,
  fatigueCost: 1.3,
  packages: {
    /** Shot logit for a good matchup, and against a bad one. */
    matchup: 0.05,
    /** Shot logit per deviation of lineup fit. */
    fit: 0.08,
  },
  // Staff, per deviation of the rating. Shot terms are in logits.
  staff: {
    playDesign: 0.018,
    shootingInstruction: { mid: 0.016, three: 0.016, ft: 0.04 },
    scheme: 0.02,
    /** Works until the opponent adjusts: first half only. */
    opponentPrep: 0.02,
    /** Second half and overtime only. */
    adjustments: 0.02,
    /** Share of energy drain saved. */
    conditioning: 0.06,
  },
  // A coach's orders, in steps from -2 to 2 with 0 as normal (see simulateGame)
  orders: {
    /** Added to how much the coach wants a player on the floor, for -2 (never) to 2 (as much as possible). */
    time: [-6, -0.6, 0, 0.4, 0.9],
    /** Running the offense through the best scorers makes it easier to guard. */
    starFocus: 0.25,
    starCost: 0.01,
    depth: 0.2,
    caution: 0.3,
  },

  // Substitutions
  energyWeight: 5.5,
  stayOnFloor: 0.3,
};
