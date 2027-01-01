import { clamp, exp, ln } from './mathx.ts';
import {
  COLORS, FIRST_NAMES, LAST_NAMES, NICKNAMES, PLACE_ENDS, PLACE_STARTS, SCHOOL_FORMS,
} from './names.ts';
import { choosePackages } from './packages.ts';
import { Rng } from './rng.ts';
import { makeStaff } from './staff.ts';
import type { Conference, League, Player, Position, Ratings, Team } from './types.ts';

/**
 * Conference strength is the average quality of its teams, in points per 100
 * possessions against an average Division I team. Sizes add up to 360.
 */
export interface ConferencePlan {
  name: string;
  size: number;
  strength: number;
}

export const CONFERENCE_PLANS: readonly ConferencePlan[] = [
  { name: 'Continental', size: 16, strength: 18 },
  { name: 'Heartland Twelve', size: 16, strength: 16.5 },
  { name: 'Great Rivers', size: 16, strength: 16 },
  { name: 'Seaboard', size: 16, strength: 12 },
  { name: 'Metropolitan', size: 11, strength: 12.5 },
  { name: 'High Country', size: 11, strength: 7.5 },
  { name: 'Lakes & Plains', size: 14, strength: 5 },
  { name: 'Pacific Crest', size: 10, strength: 5 },
  { name: 'Gateway South', size: 13, strength: 3.5 },
  { name: 'Prairie', size: 12, strength: 2 },
  { name: 'Keystone', size: 12, strength: -0.5 },
  { name: 'Old Line', size: 10, strength: -0.5 },
  { name: 'Blue Ridge', size: 10, strength: -1.5 },
  { name: 'Sunbelt Ten', size: 10, strength: -1.5 },
  { name: 'Foundry', size: 12, strength: -2 },
  { name: 'Tidewater', size: 12, strength: -3 },
  { name: 'Golden Coast', size: 10, strength: -2.5 },
  { name: 'Northwoods', size: 10, strength: -4 },
  { name: 'Mesa', size: 10, strength: -3.5 },
  { name: 'Harbor', size: 10, strength: -6 },
  { name: 'Ivory Tower', size: 8, strength: -3 },
  { name: 'Peachtree', size: 12, strength: -6 },
  { name: 'Copper Basin', size: 10, strength: -7 },
  { name: 'Commonwealth', size: 9, strength: -7.5 },
  { name: 'Liberty Trail', size: 10, strength: -9.5 },
  { name: 'Bayou', size: 10, strength: -9 },
  { name: 'Hudson', size: 12, strength: -10 },
  { name: 'Magnolia', size: 10, strength: -10.5 },
  { name: 'Granite State', size: 9, strength: -12 },
  { name: 'Lowcountry', size: 9, strength: -13 },
  { name: 'Turnpike', size: 8, strength: -16 },
  { name: 'Delta', size: 12, strength: -18 },
];

export const LEAGUE_TUNING = {
  /** Spread of team quality inside a conference, points per 100 possessions. */
  teamSpread: 3.5,
  /** Extra one-sided spread, so most leagues have a program or two well clear of the rest. */
  standoutSpread: 5.7,
  /** Some programs are stuck far below their league. */
  strugglerChance: 0.09,
  strugglerSpread: 8,
  strugglerLimit: 20,
  /** Quality above the line flattens out and can never gain more than the room above it. */
  eliteLine: 28,
  eliteRoom: 12,
  /** Conferences weaker than this play their tournament on the better seed's floor. */
  campusTournamentBelow: 1,
  /**
   * Points per 100 possessions for one deviation (10 rating points) across the roster. Players
   * alone are worth about 33; the rest is the better staff a stronger program tends to have.
   */
  pointsPerDeviation: 36,
  skillNoise: 0.62,
  rosterNoise: 0.22,
} as const;

/** How far each rotation spot sits above or below the team's level, in deviations. */
const DEPTH = [0.62, 0.42, 0.28, 0.14, 0, -0.12, -0.25, -0.4, -0.6, -1, -1.3, -1.5, -1.7];
const BENCH_POSITIONS: readonly Position[] = [2, 4, 1, 3, 5, 2, 4, 1];

/** Typical shape of each position in deviations, indexed by position - 1. */
const SHAPE: Record<Exclude<keyof Ratings, 'usage' | 'stamina' | 'durability'>, readonly number[]> = {
  rim: [-0.35, -0.15, 0.05, 0.25, 0.5],
  mid: [0.2, 0.2, 0.1, -0.1, -0.3],
  three: [0.25, 0.35, 0.2, -0.15, -0.8],
  ft: [0.45, 0.35, 0.1, -0.2, -0.65],
  handle: [0.8, 0.4, 0, -0.45, -0.75],
  pass: [1, 0.3, 0, -0.4, -0.7],
  steal: [0.5, 0.35, 0.1, -0.25, -0.5],
  block: [-0.9, -0.6, -0.1, 0.5, 1.2],
  perimeterD: [0.3, 0.3, 0.15, -0.15, -0.6],
  interiorD: [-0.7, -0.45, 0, 0.45, 0.9],
  offReb: [-0.9, -0.6, 0, 0.6, 1],
  defReb: [-0.6, -0.4, 0.05, 0.45, 0.7],
  drawFoul: [0, -0.1, 0, 0.05, 0.2],
  discipline: [0.2, 0.2, 0.05, -0.15, -0.35],
  threeTendency: [0.15, 0.6, 0.4, -0.3, -1.9],
};
/** How strongly general talent lifts each skill. */
const TALENT_LOAD: Record<keyof typeof SHAPE, number> = {
  rim: 1, mid: 1, three: 0.95, ft: 0.7, handle: 1, pass: 0.95, steal: 0.8, block: 0.85,
  perimeterD: 1, interiorD: 1, offReb: 0.85, defReb: 0.95, drawFoul: 0.8, discipline: 0.6,
  threeTendency: 0,
};
/** What a coach weighs when ranking players, relative to the position's shape. */
const OVERALL_WEIGHT: Partial<Record<keyof typeof SHAPE, number>> = {
  rim: 1.1, mid: 0.6, three: 1.2, handle: 0.8, pass: 0.5, steal: 0.3, block: 0.4,
  perimeterD: 1, interiorD: 1, offReb: 0.5, defReb: 0.6, ft: 0.3,
};
const SKILLS = Object.keys(SHAPE) as (keyof typeof SHAPE)[];
const HEIGHTS = [74, 76.5, 78.5, 80.5, 82.5];

const toRating = (d: number): number => clamp(Math.round(50 + 10 * d), 1, 99);

export function makePlayer(
  rng: Rng, id: string, name: string, position: Position, talent: number, year: number,
): Player {
  const ratings = {} as Ratings;
  let weighted = 0;
  let weights = 0;
  for (const k of SKILLS) {
    const noise = rng.normal(0, k === 'threeTendency' ? 0.6 : LEAGUE_TUNING.skillNoise);
    const shape = SHAPE[k][position - 1]!;
    ratings[k] = toRating(shape + TALENT_LOAD[k] * talent + noise);
    const w = OVERALL_WEIGHT[k] ?? 0;
    weighted += w * ((ratings[k] - 50) / 10 - shape);
    weights += w;
  }
  ratings.stamina = toRating(rng.normal(0, 1));
  ratings.durability = 50; // set by generateLeague from its own stream
  ratings.usage = 50; // set once the whole roster is known
  return {
    id, name, position, year,
    heightInches: Math.round(rng.normal(HEIGHTS[position - 1]!, 1.3)),
    overall: toRating(weighted / weights),
    ratings,
  };
}

/** `quality` is the intended strength in points per 100 possessions against an average team. */
function makeRoster(rng: Rng, teamId: string, quality: number): Player[] {
  const level = quality / LEAGUE_TUNING.pointsPerDeviation;
  const starters = rng.shuffle<Position>([1, 2, 3, 4, 5]);
  const positions = [...starters, ...BENCH_POSITIONS];
  const used = new Set<string>();
  const players = positions.map((position, i) => {
    let name: string;
    do name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`; while (used.has(name));
    used.add(name);
    const year = clamp(Math.round(rng.normal(i < 9 ? 2.8 : 1.8, 1)), 1, 4);
    const talent = level - 0.1 + DEPTH[i]! + rng.normal(0, LEAGUE_TUNING.rosterNoise);
    return makePlayer(rng, `${teamId}-${i + 1}`, name, position, talent, year);
  });
  // Better scorers than their teammates get more of the ball.
  const scoring = (p: Player): number =>
    (p.ratings.rim + p.ratings.mid * 0.6 + p.ratings.three + p.ratings.handle * 0.4) / 30;
  const top = players.slice(0, 9);
  const avg = top.reduce((s, p) => s + scoring(p), 0) / top.length;
  for (const p of players) p.ratings.usage = toRating((scoring(p) - avg) * 0.8 + rng.normal(0, 0.6));
  return players;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function makeSchoolName(rng: Rng, usedPlaces: Set<string>): string {
  for (;;) {
    const start = rng.pick(PLACE_STARTS);
    const end = rng.pick(PLACE_ENDS);
    // Skip clumsy joins ("Wickwick", "Mossstead", "Merebrook" after "Mere...").
    if (start.toLowerCase().endsWith(end) || start.at(-1) === end[0] || start.toLowerCase() === end) continue;
    const place = start + end;
    if (usedPlaces.has(place) || BLOCKED_PLACES.has(place)) continue;
    usedPlaces.add(place);
    let roll = rng.next() * SCHOOL_FORMS.reduce((s, [, w]) => s + w, 0);
    for (const [form, w] of SCHOOL_FORMS) {
      roll -= w;
      if (roll < 0) return form.replace('%s', place);
    }
    return place;
  }
}

/** Joins of our word lists that are real colleges, or close enough to confuse. */
const BLOCKED_PLACES = new Set([
  'Lindale', 'Linton', 'Linwood', 'Whitworth', 'Whitton', 'Oakton', 'Pineridge', 'Redford',
  'Elkton', 'Glendale', 'Glenville', 'Stonehaven', 'Stonebridge', 'Mapleton', 'Oxford', 'Oxbridge',
  'Hawthorn', 'Granton', 'Dunham', 'Whitby', 'Linford', 'Thornton', 'Pinehurst', 'Elkhurst', 'Oakwood', 'Stonehill',
]);

function makeAbbr(school: string, used: Set<string>): string {
  const letters = school.replace(/[^A-Za-z ]/g, '').toUpperCase();
  const words = letters.split(' ').filter(Boolean);
  const base = words.length > 1
    ? words.map((w, i) => (i === 0 ? w.slice(0, 2) : w[0]!)).join('').slice(0, 4)
    : letters.slice(0, 4);
  const candidates = [base];
  const flat = words.join('');
  for (let i = 1; i < flat.length; i++) {
    for (let j = i + 1; j < flat.length; j++) candidates.push(flat[0]! + flat[i]! + flat[j]!);
  }
  const abbr = candidates.find((c) => !used.has(c)) ?? `${flat.slice(0, 2)}${used.size}`;
  used.add(abbr);
  return abbr;
}

/** Builds a whole fictional Division I. The same seed always builds the same one. */
export function generateLeague(seed: string): League {
  const rng = new Rng(`league|${seed}`);
  // Its own stream, so staff changes never reshuffle schools and players.
  const strugglerRng = new Rng(`strugglers|${seed}`);
  const durabilityRng = new Rng(`durability|${seed}`);
  const packageRng = new Rng(`packages|${seed}`);
  const staffRng = new Rng(`staff|${seed}`);
  const places = new Set<string>();
  const abbrs = new Set<string>();
  const teams: Team[] = [];
  const conferences: Conference[] = CONFERENCE_PLANS.map((plan) => {
    const conference: Conference = { 
      id: slug(plan.name), name: plan.name, teamIds: [],
      campusTournament: plan.strength < LEAGUE_TUNING.campusTournamentBelow,
    };
    const nicknames = rng.shuffle([...NICKNAMES]);
    for (let i = 0; i < plan.size; i++) {
      const school = makeSchoolName(rng, places);
      const id = slug(school);
      const raw = plan.strength + rng.normal(0, LEAGUE_TUNING.teamSpread)
        + LEAGUE_TUNING.standoutSpread * (-ln(1 - rng.next()) - 1)
        - (strugglerRng.chance(LEAGUE_TUNING.strugglerChance) ? Math.min(LEAGUE_TUNING.strugglerLimit, LEAGUE_TUNING.strugglerSpread * -ln(1 - strugglerRng.next())) : 0);
      const over = Math.max(0, raw - LEAGUE_TUNING.eliteLine);
      const quality = raw - over + LEAGUE_TUNING.eliteRoom * (1 - exp(-over / LEAGUE_TUNING.eliteRoom));
      // Drawn in this order so a league seed keeps its schools and players.
      const abbr = makeAbbr(school, abbrs);
      const color = rng.pick(COLORS);
      const style = {
        pace: rng.normal(), threes: rng.normal(), crashBoards: rng.normal(), pressure: rng.normal(),
      };
      const players = makeRoster(rng, id, quality);
      for (const p of players) p.ratings.durability = toRating(durabilityRng.normal());
      teams.push({
        id,
        school,
        nickname: nicknames[i]!,
        abbr,
        color,
        conferenceId: conference.id,
        style,
        staff: makeStaff(staffRng, id, quality),
        packages: choosePackages(players, () => packageRng.normal(0, 0.2)),
        players,
      });
      conference.teamIds.push(id);
    }
    return conference;
  });
  return { seed, teams, conferences };
}

/** Rough pregame strength from ratings alone: the rotation's average, weighted to the starters. */
export function rosterStrength(team: Team): number {
  const sorted = team.players.map((p) => p.overall).sort((a, b) => b - a).slice(0, 9);
  let sum = 0;
  let w = 0;
  sorted.forEach((o, i) => {
    const k = exp(-0.12 * i);
    sum += k * o;
    w += k;
  });
  return sum / w;
}
