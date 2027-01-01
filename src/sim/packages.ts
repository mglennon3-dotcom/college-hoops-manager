import type { Player, Team } from './types.ts';

/**
 * Offensive and defensive packages. Each trades strengths instead of adding quality:
 * `balance` cancels what a package is worth to an average roster against an average mix of
 * opponents (see docs/packages.md, written by `npm run packages`). What is left is the
 * matchup with the other team's package and the fit with the five on the floor.
 */
export type OffenseId = 'motion' | 'pickAndRoll' | 'fiveOut' | 'postUp' | 'dribbleDrive' | 'backdoor' | 'runAndGun';
export type DefenseId = 'man' | 'packLine' | 'zone23' | 'zone131' | 'switch' | 'press122' | 'press221';

/** What a lineup does well. Each reads about 0 for an average lineup, in deviations. */
export interface LineupTraits {
  spacing: number;
  bigSpacing: number;
  post: number;
  drive: number;
  finishing: number;
  playmaking: number;
  passing: number;
  perimeter: number;
  interior: number;
  rimProtection: number;
  steals: number;
  defRebounding: number;
  bigsOnPerimeter: number;
  guardsInside: number;
}
type OffenseTrait = 'spacing' | 'bigSpacing' | 'post' | 'drive' | 'finishing' | 'playmaking' | 'passing';
type DefenseTrait = Exclude<keyof LineupTraits, OffenseTrait>;
const OFFENSE_TRAITS: readonly OffenseTrait[] = ['spacing', 'bigSpacing', 'post', 'drive', 'finishing', 'playmaking', 'passing'];
const DEFENSE_TRAITS: readonly DefenseTrait[] = ['perimeter', 'interior', 'rimProtection', 'steals', 'defRebounding', 'bigsOnPerimeter', 'guardsInside'];

export interface OffensePackage {
  name: string;
  idea: string;
  /** Seconds added to a possession. */
  seconds: number;
  /** Logits: share of threes, rim over mid-range, turnovers, offensive rebounds. */
  threes: number;
  rim: number;
  turnovers: number;
  offReb: number;
  /** Multipliers: assists, fouls drawn, fast breaks, energy used, reliance on top scorers. */
  assists: number;
  foulsDrawn: number;
  fastBreaks: number;
  energy: number;
  stars: number;
  /** Trait weights, adding to 1. */
  fit: Partial<Record<OffenseTrait, number>>;
  goodAgainst: readonly DefenseId[];
  badAgainst: readonly DefenseId[];
  balance: number;
  /** How common it is, before roster fit is considered. */
  popularity: number;
}

export interface DefensePackage {
  name: string;
  idea: string;
  seconds: number;
  /** Logits on the opponent: turnovers, share of threes, makes at the rim and from three, offensive rebounds. */
  turnovers: number;
  threes: number;
  rimMakes: number;
  threeMakes: number;
  offReb: number;
  /** Multipliers: fouls committed, opponent fast breaks, energy used. */
  fouls: number;
  fastBreaks: number;
  energy: number;
  fit: Partial<Record<DefenseTrait, number>>;
  balance: number;
  popularity: number;
}

const OFFENSE_BASE = { seconds: 0, threes: 0, rim: 0, turnovers: 0, offReb: 0, assists: 1, foulsDrawn: 1, fastBreaks: 1, energy: 1, stars: 1, balance: 0 };
const DEFENSE_BASE = { seconds: 0, turnovers: 0, threes: 0, rimMakes: 0, threeMakes: 0, offReb: 0, fouls: 1, fastBreaks: 1, energy: 1, balance: 0 };

export const OFFENSES: Record<OffenseId, OffensePackage> = {
  motion: {
    ...OFFENSE_BASE, name: 'Motion', idea: 'Passing and cutting, shots spread around',
    seconds: 0.4, turnovers: 0.02, assists: 1.08, stars: 0.7,
    fit: { passing: 0.5, finishing: 0.25, spacing: 0.25 },
    goodAgainst: ['man', 'zone23'], badAgainst: ['switch'], popularity: 0.18, balance: 0.008,
  },
  pickAndRoll: {
    ...OFFENSE_BASE, name: 'Pick-and-Roll', idea: 'Guard and big make the play',
    rim: 0.1, turnovers: 0.03, stars: 1.2,
    fit: { playmaking: 0.5, post: 0.3, drive: 0.2 },
    goodAgainst: ['man', 'zone131'], badAgainst: ['switch'], popularity: 0.2, balance: 0.008,
  },
  fiveOut: {
    ...OFFENSE_BASE, name: 'Five-Out', idea: 'Everyone spaces the floor',
    seconds: -0.3, threes: 0.36, rim: 0.15, offReb: -0.12,
    fit: { spacing: 0.5, bigSpacing: 0.5 },
    goodAgainst: ['packLine', 'zone23'], badAgainst: ['switch'], popularity: 0.05, balance: 0.018,
  },
  postUp: {
    ...OFFENSE_BASE, name: 'Post-Up', idea: 'Play through the block',
    seconds: 0.6, threes: -0.28, rim: 0.3, turnovers: 0.05, offReb: 0.08, foulsDrawn: 1.12,
    fit: { post: 0.8, passing: 0.2 },
    goodAgainst: ['switch', 'zone131'], badAgainst: ['packLine', 'zone23'], popularity: 0, balance: -0.033,
  },
  dribbleDrive: {
    ...OFFENSE_BASE, name: 'Dribble Drive', idea: 'Attack gaps, kick out',
    seconds: -0.4, threes: 0.1, rim: 0.35, turnovers: 0.06, assists: 0.92, foulsDrawn: 1.08, stars: 1.1,
    fit: { drive: 0.7, spacing: 0.3 },
    goodAgainst: ['man', 'switch'], badAgainst: ['packLine', 'zone23'], popularity: 0.08, balance: -0.029,
  },
  backdoor: {
    ...OFFENSE_BASE, name: 'Backdoor Offense', idea: 'Slow and patient, cuts through a passing big',
    seconds: 1.3, threes: 0.1, rim: 0.1, turnovers: -0.1, offReb: -0.1, assists: 1.12, stars: 0.75,
    fit: { passing: 0.5, bigSpacing: 0.3, spacing: 0.2 },
    goodAgainst: ['man', 'press122'], badAgainst: ['packLine', 'zone23'], popularity: -0.05, balance: -0.001,
  },
  runAndGun: {
    ...OFFENSE_BASE, name: 'Run-and-Gun', idea: 'Early shots, high pace',
    seconds: -1.4, threes: 0.08, turnovers: 0.08, fastBreaks: 1.5, energy: 1.06,
    fit: { finishing: 0.4, drive: 0.4, spacing: 0.2 },
    goodAgainst: ['press221', 'zone131'], badAgainst: ['press122'], popularity: 0.02, balance: 0.018,
  },
};

export const DEFENSES: Record<DefenseId, DefensePackage> = {
  man: {
    ...DEFENSE_BASE, name: 'Man-to-Man', idea: 'Balanced',
    fit: { perimeter: 0.6, interior: 0.4 }, popularity: 0.38, balance: 0.014,
  },
  packLine: {
    ...DEFENSE_BASE, name: 'Pack Line', idea: 'Protect the paint, allow threes',
    turnovers: -0.1, threes: 0.25, rimMakes: -0.1, threeMakes: 0.04, offReb: -0.08, fouls: 0.95,
    fit: { interior: 0.5, rimProtection: 0.3, defRebounding: 0.2 }, popularity: 0.25, balance: -0.005,
  },
  zone23: {
    ...DEFENSE_BASE, name: '2-3 Zone', idea: 'Hide weak defenders, weaker on the glass',
    seconds: 0.5, threes: 0.3, rimMakes: -0.08, threeMakes: 0.05, offReb: 0.12, fouls: 0.85, energy: 0.95,
    fit: { rimProtection: 0.5, interior: 0.3, steals: 0.2 }, popularity: 0.1, balance: 0.006,
  },
  zone131: {
    ...DEFENSE_BASE, name: '1-3-1 Zone', idea: 'Trap for turnovers, give up corner threes and the glass',
    turnovers: 0.15, threes: 0.25, threeMakes: 0.05, offReb: 0.15, fouls: 0.95,
    fit: { steals: 0.6, perimeter: 0.2, rimProtection: 0.2 }, popularity: -0.1, balance: -0.004,
  },
  switch: {
    ...DEFENSE_BASE, name: 'Switch Everything', idea: 'Needs versatile size',
    threes: -0.15, rimMakes: 0.05, threeMakes: -0.05, offReb: 0.05,
    fit: { bigsOnPerimeter: 0.5, guardsInside: 0.5 }, popularity: 0.08, balance: -0.028,
  },
  press122: {
    ...DEFENSE_BASE, name: '1-2-2 Press', idea: 'The safer press: burns shot clock',
    seconds: 0.9, turnovers: 0.05, rimMakes: 0.02, energy: 1.04,
    fit: { perimeter: 0.6, steals: 0.4 }, popularity: -0.1, balance: -0.052,
  },
  press221: {
    ...DEFENSE_BASE, name: '2-2-1 Press', idea: 'Traps for more turnovers, easy baskets when broken',
    seconds: -0.8, turnovers: 0.2, rimMakes: 0.1, fouls: 1.08, fastBreaks: 1.3, energy: 1.08,
    fit: { steals: 0.6, rimProtection: 0.4 }, popularity: -0.08, balance: -0.043,
  },
};

export const OFFENSE_IDS = Object.keys(OFFENSES) as OffenseId[];
export const DEFENSE_IDS = Object.keys(DEFENSES) as DefenseId[];

/** What the engine runs when packages are switched off. */
export const PLAIN_OFFENSE: OffensePackage = { ...OFFENSE_BASE, name: 'None', idea: '', fit: {}, goodAgainst: [], badAgainst: [], popularity: 0 };
export const PLAIN_DEFENSE: DefensePackage = { ...DEFENSE_BASE, name: 'None', idea: '', fit: {}, popularity: 0 };

/** 1 when the offense has the better matchup, -1 when the defense does, 0 when even. */
export function matchup(offense: OffenseId, defense: DefenseId): -1 | 0 | 1 {
  const o = OFFENSES[offense];
  return o.goodAgainst.includes(defense) ? 1 : o.badAgainst.includes(defense) ? -1 : 0;
}

type Skills = Record<'rim' | 'mid' | 'three' | 'handle' | 'pass' | 'perimeterD' | 'interiorD' | 'block' | 'steal' | 'defReb', number>;

/** `five` must be in position order, ratings in deviations. */
export function lineupTraits(five: readonly Skills[]): LineupTraits {
  const mean = (list: readonly Skills[], f: (s: Skills) => number): number =>
    list.length ? list.reduce((sum, s) => sum + f(s), 0) / list.length : 0;
  const guards = five.slice(0, 2), wings = five.slice(0, 3), bigs = five.slice(-2);
  // Constants remove what is normal for those positions (see SHAPE in league.ts).
  return {
    spacing: mean(five, (s) => s.three) + 0.03,
    bigSpacing: mean(bigs, (s) => s.three) + 0.47,
    post: mean(bigs, (s) => 0.6 * s.rim + 0.4 * s.mid) - 0.14,
    drive: mean(wings, (s) => 0.5 * s.rim + 0.5 * s.handle) - 0.12,
    finishing: mean(five, (s) => s.rim) - 0.06,
    playmaking: mean(guards, (s) => 0.5 * s.pass + 0.5 * s.handle) - 0.62,
    passing: mean(five, (s) => s.pass) - 0.04,
    perimeter: mean(five, (s) => s.perimeterD),
    interior: mean(five, (s) => s.interiorD) - 0.04,
    rimProtection: mean(bigs, (s) => s.block) - 0.85,
    steals: mean(five, (s) => s.steal) - 0.04,
    defRebounding: mean(five, (s) => s.defReb) - 0.04,
    bigsOnPerimeter: mean(bigs, (s) => s.perimeterD) + 0.37,
    guardsInside: mean(guards, (s) => s.interiorD) + 0.57,
  };
}

/**
 * How well a lineup suits a package compared with what else it could run. Judged against the
 * lineup's own average, so a talented team does not "fit" everything.
 */
function fit(traits: LineupTraits, weights: Partial<LineupTraits>, all: readonly (keyof LineupTraits)[]): number {
  let own = 0;
  for (const k of all) own += traits[k] / all.length;
  let sum = 0;
  let any = false;
  for (const k of all) {
    const w = weights[k];
    if (w) { sum += w * (traits[k] - own); any = true; }
  }
  return any ? sum : 0;
}
export const offenseFit = (t: LineupTraits, p: OffensePackage): number => fit(t, p.fit, OFFENSE_TRAITS);
export const defenseFit = (t: LineupTraits, p: DefensePackage): number => fit(t, p.fit, DEFENSE_TRAITS);

const toSkills = (p: Player): Skills => {
  const d = (r: number): number => (r - 50) / 10;
  const r = p.ratings;
  return {
    rim: d(r.rim), mid: d(r.mid), three: d(r.three), handle: d(r.handle), pass: d(r.pass),
    perimeterD: d(r.perimeterD), interiorD: d(r.interiorD), block: d(r.block), steal: d(r.steal), defReb: d(r.defReb),
  };
};

/** Traits of the best player at each position, a fair stand-in for who will start. */
export function startingTraits(players: readonly Player[]): LineupTraits {
  const five = [1, 2, 3, 4, 5].flatMap((pos) => {
    const best = players.filter((p) => p.position === pos).sort((a, b) => b.overall - a.overall)[0];
    return best ? [toSkills(best)] : [];
  });
  return lineupTraits(five);
}

/** Packages in the order they suit a roster, best first. */
export function rankPackages(team: Pick<Team, 'players'>): { offense: OffenseId[]; defense: DefenseId[] } {
  const t = startingTraits(team.players);
  return {
    offense: [...OFFENSE_IDS].sort((a, b) => offenseFit(t, OFFENSES[b]) - offenseFit(t, OFFENSES[a])),
    defense: [...DEFENSE_IDS].sort((a, b) => defenseFit(t, DEFENSES[b]) - defenseFit(t, DEFENSES[a])),
  };
}

/** What a coach would install: mostly roster fit, partly habit. `noise` is called once per package. */
export function choosePackages(players: readonly Player[], noise: () => number): { offense: OffenseId; defense: DefenseId } {
  const t = startingTraits(players);
  const best = <T extends string>(ids: readonly T[], score: (id: T) => number): T => {
    let pick = ids[0]!;
    let top = -Infinity;
    for (const id of ids) {
      const s = score(id) + noise();
      if (s > top) { top = s; pick = id; }
    }
    return pick;
  };
  return {
    offense: best(OFFENSE_IDS, (id) => offenseFit(t, OFFENSES[id]) + OFFENSES[id].popularity),
    defense: best(DEFENSE_IDS, (id) => defenseFit(t, DEFENSES[id]) + DEFENSES[id].popularity),
  };
}
