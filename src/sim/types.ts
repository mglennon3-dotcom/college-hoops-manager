import type { DefenseId, OffenseId } from './packages.ts';

/** All of these are plain JSON-safe data, so a later save system can store them directly. */

/** 1 = point guard, 2 = shooting guard, 3 = small forward, 4 = power forward, 5 = center. */
export type Position = 1 | 2 | 3 | 4 | 5;
export const POSITION_NAMES = ['', 'PG', 'SG', 'SF', 'PF', 'C'] as const;

/** Ratings run 1-99. 50 is an average Division I rotation player; 10 points is one deviation. */
export interface Ratings {
  rim: number;
  mid: number;
  three: number;
  ft: number;
  handle: number;
  pass: number;
  steal: number;
  block: number;
  perimeterD: number;
  interiorD: number;
  offReb: number;
  defReb: number;
  drawFoul: number;
  discipline: number;
  stamina: number;
  /** How well the player avoids injury. */
  durability: number;
  /** How much of the offense runs through the player. */
  usage: number;
  /** How readily the player shoots threes. */
  threeTendency: number;
}

export interface Player {
  id: string;
  name: string;
  position: Position;
  heightInches: number;
  /** 1 = freshman ... 4 = senior. */
  year: number;
  /** Quality relative to the position, used to set rotations. Same scale as the ratings. */
  overall: number;
  ratings: Ratings;
}

/** Coaching tendencies in standard deviations from average. */
export interface Style {
  pace: number;
  threes: number;
  crashBoards: number;
  pressure: number;
}

export type StaffJob = 'offense' | 'defense' | 'recruiting' | 'development' | 'strength' | 'trainer';

export interface StaffMember<R extends string> {
  id: string;
  name: string;
  ratings: Record<R, number>;
  /** Years in coaching. */
  experience: number;
  /** Dollars a year. */
  salary: number;
}

/** One person per job. Each job has its own ratings, on the same 1-99 scale as players. */
export interface Staff {
  offense: StaffMember<'playDesign' | 'shootingInstruction' | 'adjustments'>;
  defense: StaffMember<'scheme' | 'opponentPrep' | 'adjustments'>;
  recruiting: StaffMember<'talentEvaluation' | 'potentialEvaluation' | 'persuasion'>;
  development: StaffMember<'skillTeaching' | 'youngPlayers' | 'positionTraining'>;
  strength: StaffMember<'strength' | 'athleticism' | 'conditioning'>;
  trainer: StaffMember<'prevention' | 'diagnosis' | 'rehab'>;
}

export interface Packages {
  offense: OffenseId;
  defense: DefenseId;
}

export interface Team {
  id: string;
  school: string;
  nickname: string;
  abbr: string;
  color: string;
  conferenceId: string;
  style: Style;
  /** What the team runs unless a game says otherwise. */
  packages: Packages;
  staff: Staff;
  players: Player[];
}

export interface Conference {
  id: string;
  name: string;
  teamIds: string[];
  /** Tournament games are hosted by the better seed instead of played on a neutral floor. */
  campusTournament: boolean;
}

export interface League {
  seed: string;
  teams: Team[];
  conferences: Conference[];
}

export interface StatLine {
  pts: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  orb: number;
  drb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
}

export interface PlayerLine extends StatLine {
  playerId: string;
  name: string;
  position: Position;
  started: boolean;
  seconds: number;
  plusMinus: number;
}

export interface TeamBox {
  teamId: string;
  score: number;
  byPeriod: number[];
  possessions: number;
  totals: StatLine;
  players: PlayerLine[];
}

/** A knock costs minutes; the others cost about a week, weeks, a month or two, or the season. */
export type InjurySeverity = 'knock' | 'minor' | 'moderate' | 'serious' | 'season';

export interface Injury {
  teamId: string;
  playerId: string;
  name: string;
  severity: InjurySeverity;
  /** For example "ankle sprain". */
  kind: string;
  /** Days before the player is over it. 0 for a knock. */
  days: number;
  /** Can be played through before it has healed. */
  playThrough: boolean;
  /** Rating points lost while playing hurt. */
  penalty: number;
  /** Days after returning in which it is likely to flare up. */
  lingerDays: number;
}

/** What a player carries into a game. */
export interface Condition {
  injury: Injury;
  /** Points off every skill. */
  penalty: number;
  /** How many times likelier he is to be hurt. */
  risk: number;
}

export interface GameInjury extends Injury {
  period: number;
  clock: number;
}

export type Side = 'home' | 'away';

export interface GameEvent {
  period: number;
  /** Seconds left in the period. */
  clock: number;
  side: Side;
  kind:
    | 'made2' | 'made3' | 'miss2' | 'miss3' | 'madeFt' | 'missFt'
    | 'offReb' | 'defReb' | 'turnover' | 'foul' | 'offFoul' | 'injury';
  playerId: string;
  /** Assister on a make, blocker on a miss, stealer on a turnover. */
  otherId?: string;
  score: [home: number, away: number];
}

export interface GameResult {
  seed: string;
  neutral: boolean;
  overtimes: number;
  home: TeamBox;
  away: TeamBox;
  injuries: GameInjury[];
  events?: GameEvent[];
}
