import { INJURY_TUNING, injuryRisk, rollInjury } from './injuries.ts';
import { clamp, exp, logistic } from './mathx.ts';
import {
  defenseFit, DEFENSES, lineupTraits, matchup, offenseFit, OFFENSES, PLAIN_DEFENSE, PLAIN_OFFENSE,
  type DefensePackage, type OffensePackage,
} from './packages.ts';
import { Rng } from './rng.ts';
import { MENS_RULES, type Rules } from './rules.ts';
import { TUNING as T } from './tuning.ts';
import type {
  Condition, GameEvent, GameInjury, GameResult, Packages, Player, PlayerLine, Side, StatLine, Team, TeamBox,
} from './types.ts';

export interface GameOptions {
  seed: string;
  neutral?: boolean;
  rules?: Rules;
  /** Record a play-by-play. Off by default because season simulation does not need it. */
  log?: boolean;
  /** Packages for this game. Anything left out is what the team usually runs. */
  packages?: Partial<Record<Side, Partial<Packages>>>;
  /** Ids of players who cannot play. */
  out?: ReadonlySet<string>;
  /** Players who start the game hurt, by id. */
  conditions?: ReadonlyMap<string, Condition>;
  /** Features to leave out, to measure what they change. */
  without?: readonly Feature[] | undefined;
}

/** Parts of the engine that can be switched off. */
export type Feature = 'packages' | 'staff' | 'injuries';

type Shot = 'rim' | 'mid' | 'three';
type Start = 'dead' | 'defReb' | 'steal' | 'offReb';

/** A player during one game: ratings in deviations from 50, plus what has happened so far. */
interface Live {
  p: Player;
  line: PlayerLine;
  energy: number;
  onFloor: boolean;
  /** Cannot play again in this game. */
  out: boolean;
  /** Seconds into the game when a player with a knock can return. */
  backAt: number;
  condition: Condition | undefined;
  /** Chance of injury per second on the floor. */
  risk: number;
  value: number;
  rim: number; mid: number; three: number; ft: number;
  handle: number; pass: number; steal: number; block: number;
  perimeterD: number; interiorD: number; offReb: number; defReb: number;
  drawFoul: number; discipline: number; usage: number;
  threeTendency: number; drain: number;
}

interface Squad {
  side: Side;
  team: Team;
  box: TeamBox;
  roster: Live[];
  floor: Live[];
  teamFouls: number;
  /** +1 at home, -1 away, 0 on a neutral floor. */
  venue: number;
  offense: OffensePackage;
  defense: DefensePackage;
  /** How well the five on the floor suit each, in deviations. */
  offenseFit: number;
  defenseFit: number;
  /** Matchup of this offense with the other defense: 1 good, -1 bad. */
  matchup: number;
  /** Staff ratings in deviations. */
  staff: Coaching;
}

interface Coaching {
  playDesign: number;
  shooting: number;
  offenseAdjust: number;
  scheme: number;
  prep: number;
  defenseAdjust: number;
  conditioning: number;
}

const dev = (r: number): number => (r - 50) / 10;

function emptyStats(): StatLine {
  return {
    pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0,
    orb: 0, drb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0,
  };
}

const AVERAGE_STAFF: Coaching = {
  playDesign: 0, shooting: 0, offenseAdjust: 0, scheme: 0, prep: 0, defenseAdjust: 0, conditioning: 0,
};

function toCoaching({ staff: s }: Team): Coaching {
  return {
    playDesign: dev(s.offense.ratings.playDesign),
    shooting: dev(s.offense.ratings.shootingInstruction),
    offenseAdjust: dev(s.offense.ratings.adjustments),
    scheme: dev(s.defense.ratings.scheme),
    prep: dev(s.defense.ratings.opponentPrep),
    defenseAdjust: dev(s.defense.ratings.adjustments),
    conditioning: dev(s.strength.ratings.conditioning),
  };
}

function toLive(p: Player, conditioning: number, risk: number, out: boolean, condition?: Condition): Live {
  const r = p.ratings;
  const dev = (rating: number): number => (rating - (condition?.penalty ?? 0) - 50) / 10;
  return {
    p,
    line: {
      playerId: p.id, name: p.name, position: p.position,
      started: false, seconds: 0, plusMinus: 0, ...emptyStats(),
    },
    energy: 1,
    onFloor: false,
    out,
    backAt: 0,
    risk: risk * (condition?.risk ?? 1),
    condition,
    value: dev(p.overall),
    rim: dev(r.rim), mid: dev(r.mid), three: dev(r.three), ft: dev(r.ft),
    handle: dev(r.handle), pass: dev(r.pass), steal: dev(r.steal), block: dev(r.block),
    perimeterD: dev(r.perimeterD), interiorD: dev(r.interiorD),
    offReb: dev(r.offReb), defReb: dev(r.defReb),
    drawFoul: dev(r.drawFoul), discipline: dev(r.discipline),
    // Hurt or not, the offense and his habits stay the same.
    usage: (r.usage - 50) / 10, threeTendency: (r.threeTendency - 50) / 10,
    drain: T.drainPerSecond * (1 - 0.12 * clamp(dev(r.stamina), -3, 3)) * (1 - T.staff.conditioning * conditioning),
  };
}

const packagesFor = (team: Team, side: Side, opts: GameOptions): Packages => ({ ...team.packages, ...opts.packages?.[side] });

function toSquad(team: Team, side: Side, neutral: boolean, opts: GameOptions): Squad {
  const useStaff = !opts.without?.includes('staff');
  const staff = useStaff ? toCoaching(team) : AVERAGE_STAFF;
  const plain = opts.without?.includes('packages') ?? false;
  const run = packagesFor(team, side, opts);
  return {
    side,
    team,
    box: {
      teamId: team.id, score: 0, byPeriod: [], possessions: 0,
      totals: emptyStats(), players: [],
    },
    roster: team.players.map((p) => toLive(
      p, staff.conditioning,
      INJURY_TUNING.perSecond * (1 + INJURY_TUNING.knocksPerInjury) * injuryRisk(p, useStaff ? team.staff : null),
      opts.out?.has(p.id) ?? false,
      opts.conditions?.get(p.id),
    )),
    floor: [],
    teamFouls: 0,
    offense: plain ? PLAIN_OFFENSE : OFFENSES[run.offense],
    defense: plain ? PLAIN_DEFENSE : DEFENSES[run.defense],
    offenseFit: 0,
    defenseFit: 0,
    matchup: 0,
    staff,
    venue: neutral ? 0 : side === 'home' ? 1 : -1,
  };
}

class Game {
  private readonly rng: Rng;
  private readonly rules: Rules;
  private readonly home: Squad;
  private readonly away: Squad;
  private readonly events: GameEvent[] | undefined;
  private readonly seed: string;
  private readonly neutral: boolean;
  /** Its own stream, so a game without injuries is the same game up to the first one. */
  private readonly injuryRng: Rng | undefined;
  private readonly useStaff: boolean;
  private readonly injuries: GameInjury[] = [];
  private elapsed = 0;
  private period = 0;
  private clock = 0;
  private nextMedia = 0;

  constructor(home: Team, away: Team, opts: GameOptions) {
    if (home.id === away.id) throw new Error('A team cannot play itself');
    this.seed = opts.seed;
    this.neutral = opts.neutral ?? false;
    this.rng = new Rng(opts.seed);
    this.injuryRng = opts.without?.includes('injuries') ? undefined : new Rng(`injuries|${opts.seed}`);
    this.useStaff = !opts.without?.includes('staff');
    this.rules = opts.rules ?? MENS_RULES;
    this.home = toSquad(home, 'home', this.neutral, opts);
    this.away = toSquad(away, 'away', this.neutral, opts);
    if (!opts.without?.includes('packages')) {
      const h = packagesFor(home, 'home', opts), a = packagesFor(away, 'away', opts);
      this.home.matchup = matchup(h.offense, a.defense);
      this.away.matchup = matchup(a.offense, h.defense);
    }
    this.events = opts.log ? [] : undefined;
  }

  play(): GameResult {
    const tipWinner = this.rng.chance(0.5) ? this.home : this.away;
    for (let i = 0; i < this.rules.periods; i++) {
      // Alternating possession: the tip winner starts odd periods, the other team even ones.
      const first = i % 2 === 0 ? tipWinner : this.other(tipWinner);
      this.playPeriod(this.rules.periodSeconds, first, i === 0 ? 0 : T.halftimeRest, true);
    }
    let overtimes = 0;
    while (this.home.box.score === this.away.box.score) {
      overtimes++;
      const first = this.rng.chance(0.5) ? this.home : this.away;
      this.playPeriod(this.rules.overtimeSeconds, first, T.mediaTimeoutRest, !this.rules.foulsCarryToOvertime);
    }
    for (const s of [this.home, this.away]) {
      s.box.players = s.roster.map((l) => l.line);
      for (const line of s.box.players) {
        for (const k of Object.keys(s.box.totals) as (keyof StatLine)[]) s.box.totals[k] += line[k];
      }
    }
    const result: GameResult = {
      seed: this.seed, neutral: this.neutral, overtimes, home: this.home.box, away: this.away.box,
      injuries: this.injuries,
    };
    if (this.events) result.events = this.events;
    return result;
  }

  private other(s: Squad): Squad {
    return s === this.home ? this.away : this.home;
  }

  private playPeriod(seconds: number, first: Squad, rest: number, resetFouls: boolean): void {
    this.period++;
    this.clock = seconds;
    this.nextMedia = 0;
    const marks = this.rules.mediaTimeoutsAt;
    while (this.nextMedia < marks.length && marks[this.nextMedia]! >= seconds) this.nextMedia++;
    for (const s of [this.home, this.away]) {
      if (resetFouls) s.teamFouls = 0;
      s.box.byPeriod.push(0);
      for (const l of s.roster) l.energy = Math.min(1, l.energy + rest);
      this.setLineup(s);
      if (this.period === 1) for (const l of s.floor) l.line.started = true;
    }
    let offense = first;
    let start: Start = 'dead';
    while (this.clock > 0) {
      offense.box.possessions++;
      start = this.possession(offense, start);
      offense = this.other(offense);
    }
  }

  // ---------------------------------------------------------------- possession

  /** Plays until the ball changes hands or time runs out. Returns how the next one starts. */
  private possession(off: Squad, startedBy: Start): Start {
    const def = this.other(off);
    let start = startedBy;
    let shotClock = this.rules.shotClock;

    while (this.clock > 0) {
      if (this.shouldFoulOnPurpose(off, def)) {
        this.advance(Math.min(this.clock, this.rng.int(2, 6)));
        if (this.clock <= 0) return 'dead';
        const victim = this.pickFouledHandler(off);
        const fouler = this.pickFouler(def);
        const outcome = this.nonShootingFoul(off, def, victim, fouler);
        if (outcome === 'keepBall') { start = 'dead'; shotClock = this.rules.shotClock; continue; }
        if (outcome === 'offReb') { start = 'offReb'; shotClock = this.rules.shotClockReset; continue; }
        return outcome;
      }

      const fastBreak = start !== 'offReb' && this.rng.chance(
        (start === 'steal' ? T.transitionChance.steal
          : start === 'defReb' ? T.transitionChance.defReb
          : T.transitionChance.other) * off.offense.fastBreaks * def.defense.fastBreaks,
      );
      const limit = Math.min(shotClock, this.rules.shotClock);
      const used = this.timeUsed(off, def, start, fastBreak, limit);
      let heave = false;
      if (used >= this.clock) {
        // The period ends first, unless someone gets a hurried shot off.
        const runningItOut = this.period >= this.rules.periods && off.box.score > def.box.score;
        const gotShot = !runningItOut && this.rng.chance(this.clock >= 3 ? 0.55 : 0.3);
        this.advance(this.clock);
        if (!gotShot) return 'dead';
        heave = true;
      } else {
        this.advance(used);
      }

      if (!heave) {
        // Turnover?
        const pressure = this.mean(def, 'steal') * 0.6 + this.mean(def, 'perimeterD') * 0.4;
        const handling = this.handling(off);
        const pTurnover = logistic(
          T.turnover
          + (start === 'offReb' ? T.turnoverSecondChance : 0)
          + T.turnoverSkill * (pressure - handling)
          + T.turnoverPressureStyle * def.team.style.pressure
          + off.offense.turnovers + def.defense.turnovers
          - T.homeEdge * 0.4 * off.venue,
        );
        if (this.rng.chance(pTurnover)) return this.turnover(off, def);

        // Foul away from the shot?
        const pFloor = T.floorFoul * exp(
          -T.foulSkill * this.mean(def, 'discipline')
          + T.turnoverPressureStyle * def.team.style.pressure
          - T.homeFoulEdge * def.venue,
        ) * def.defense.fouls;
        if (this.rng.chance(pFloor)) {
          const victim = this.pickShooter(off);
          const outcome = this.nonShootingFoul(off, def, victim, this.pickFouler(def));
          if (outcome === 'keepBall') {
            start = 'dead';
            shotClock = Math.max(shotClock - used, this.rules.shotClockReset);
            continue;
          }
          if (outcome === 'offReb') { start = 'offReb'; shotClock = this.rules.shotClockReset; continue; }
          return outcome;
        }
      }

      const outcome = this.shot(off, def, {
        fastBreak, heave, secondChance: start === 'offReb', late: used >= limit - 4,
      });
      if (outcome !== 'offReb') return outcome;
      start = 'offReb';
      shotClock = this.rules.shotClockReset;
    }
    return 'dead';
  }

  private timeUsed(off: Squad, def: Squad, start: Start, fastBreak: boolean, limit: number): number {
    const lead = off.box.score - def.box.score;
    const last = this.period >= this.rules.periods;
    const c = this.clock;
    if (c <= limit && (!last || (lead <= 0 && lead >= -2)) && start !== 'offReb' && c > 5) {
      // Hold for the last shot.
      if (this.rng.chance(last && lead < 0 ? 0.5 : 0.85)) return Math.max(1, c - this.rng.int(1, 5));
    }
    if (last && lead > 0 && c <= limit) return c; // run it out
    if (fastBreak) return clamp(Math.round(this.rng.normal(T.transitionSeconds, 1.5)), 2, 9);
    let mean = start === 'offReb'
      ? T.secondChanceSeconds
      : T.possessionSeconds - T.paceSeconds * (off.team.style.pace * 1.3 + def.team.style.pace * 0.7)
        + off.offense.seconds + def.defense.seconds;
    let spread = start === 'offReb' ? 4.5 : T.possessionSpread;
    if (last && c < 240) {
      if (lead < -3 * (c / 60) || (lead < 0 && c < 60)) { mean *= lead >= -3 && c > 20 ? 0.75 : 0.5; spread *= 0.6; }
      else if (lead > 0 && lead > 3 * (c / 60)) { mean = Math.max(mean, limit * 0.8); spread *= 0.6; }
    }
    return clamp(Math.round(this.rng.normal(mean, spread)), 1, limit);
  }

  // ------------------------------------------------------------------- shooting

  private shot(
    off: Squad, def: Squad,
    ctx: { fastBreak: boolean; heave: boolean; secondChance: boolean; late: boolean },
  ): Start {
    const lead = off.box.score - def.box.score;
    const last = this.period >= this.rules.periods;
    const shooter = this.pickShooter(off);
    const needThree = last && this.clock < 15 && lead === -3;
    const forTheWin = last && this.clock <= 6 && lead === 0;
    const chasing = last && this.clock < 150 && lead < -3;

    let type: Shot;
    const pThree = logistic(
      T.threeShare + 0.62 * shooter.threeTendency + T.threeStyle * off.team.style.threes
      + off.offense.threes + def.defense.threes
      + (chasing ? 0.7 : 0) + (needThree ? 2.6 : 0) + (ctx.heave ? 1 : 0)
      - (ctx.secondChance ? 0.45 : 0) - (ctx.fastBreak ? 0.45 : 0),
    );
    if (this.rng.chance(pThree)) type = 'three';
    else {
      const pRim = ctx.fastBreak ? 0.9 : logistic(
        0.3 + (T.rimShareOfTwos - 0.57) * 4
        + 0.35 * (shooter.rim - shooter.mid) + off.offense.rim + (ctx.secondChance ? 0.7 : 0) - (ctx.late ? 0.6 : 0),
      );
      type = this.rng.chance(pRim) ? 'rim' : 'mid';
    }
    const isThree = type === 'three';
    const defender = this.defenderOf(off, def, shooter);

    const shooterSkill = shooter[type] - this.tired(shooter);
    const onBall = type === 'rim' ? defender.interiorD : defender.perimeterD;
    const help = type === 'rim' ? this.mean(def, 'interiorD') : this.mean(def, 'perimeterD');
    const defenseSkill = 0.5 * onBall + 0.5 * help - this.tired(defender);
    const pMake = logistic(
      T.make[type]
      + T.shooterSkill[type] * shooterSkill
      - T.defenderSkill[type] * defenseSkill
      + T.passingSkill * this.mean(off, 'pass')
      + (ctx.fastBreak ? T.transitionBonus : 0)
      + (ctx.secondChance ? T.secondChanceBonus : 0)
      - (ctx.late ? T.lateClockPenalty : 0)
      - (ctx.heave ? T.heavePenalty : 0)
      - (forTheWin ? T.lastShotPenalty : 0)
      + this.packageEdge(off, def, type)
      + this.coaching(off, def, type)
      + T.homeEdge * off.venue
      - T.leadDrag * clamp(lead, -T.leadDragCap, T.leadDragCap),
    );

    const pFoul = T.shootingFoul[type] * exp(
      T.foulSkill * (shooter.drawFoul - defender.discipline) + T.homeFoulEdge * off.venue,
    ) * off.offense.foulsDrawn * def.defense.fouls * (ctx.heave ? 0.3 : 1) * (forTheWin ? T.lastShotFouls : 1);
    if (this.rng.chance(pFoul)) {
      const good = this.rng.chance(pMake * T.andOne);
      if (good) this.scoreShot(off, def, shooter, type, this.pickAssister(off, shooter, type));
      const fouler = this.rng.chance(0.65) ? defender : this.pickFouler(def);
      this.foul(def, fouler, shooter);
      return this.freeThrows(off, def, shooter, good ? 1 : isThree ? 3 : 2, false);
    }

    const pBlock = T.block[type] * exp(
      T.blockSkill * (0.6 * this.mean(def, 'block') + 0.4 * defender.block) - 0.1 * shooter[type],
    );
    if (this.rng.chance(pBlock)) {
      const blocker = this.weighted(def.floor, (l) => exp(0.85 * l.block + (l === defender ? 0.5 : 0)));
      blocker.line.blk++;
      this.missShot(off, shooter, isThree, blocker);
      return this.rebound(off, def, 0);
    }
    // pMake is the make rate before blocks are taken out.
    if (this.rng.chance(pMake)) {
      this.scoreShot(off, def, shooter, type, this.pickAssister(off, shooter, type));
      return 'dead';
    }
    this.missShot(off, shooter, isThree);
    return this.rebound(off, def, 0);
  }

  /** What the two packages add to this shot, before the shot mix they already changed. */
  private packageEdge(off: Squad, def: Squad, type: Shot): number {
    const d = def.defense;
    return off.offense.balance - d.balance
      + T.packages.matchup * off.matchup
      + T.packages.fit * (off.offenseFit - def.defenseFit)
      + (type === 'rim' ? d.rimMakes : type === 'three' ? d.threeMakes : 0);
  }

  /** What the two staffs add to this shot. */
  private coaching(off: Squad, def: Squad, type: Shot): number {
    const o = off.staff, d = def.staff, S = T.staff;
    const secondHalf = this.period > this.rules.periods / 2;
    return S.playDesign * o.playDesign - S.scheme * d.scheme
      + (type === 'rim' ? 0 : S.shootingInstruction[type] * o.shooting)
      + (secondHalf ? S.adjustments * (o.offenseAdjust - d.defenseAdjust) : -S.opponentPrep * d.prep);
  }

  private scoreShot(off: Squad, def: Squad, shooter: Live, type: Shot, assister: Live | undefined): void {
    const s = shooter.line;
    s.fga++; s.fgm++;
    if (type === 'three') { s.tpa++; s.tpm++; }
    if (assister) assister.line.ast++;
    this.addPoints(off, def, shooter, type === 'three' ? 3 : 2);
    this.record(off, type === 'three' ? 'made3' : 'made2', shooter, assister);
  }

  private missShot(off: Squad, shooter: Live, isThree: boolean, blocker?: Live): void {
    shooter.line.fga++;
    if (isThree) shooter.line.tpa++;
    this.record(off, isThree ? 'miss3' : 'miss2', shooter, blocker);
  }

  private addPoints(off: Squad, def: Squad, scorer: Live, points: number): void {
    scorer.line.pts += points;
    off.box.score += points;
    off.box.byPeriod[this.period - 1]! += points;
    for (const l of off.floor) l.line.plusMinus += points;
    for (const l of def.floor) l.line.plusMinus -= points;
  }

  private pickAssister(off: Squad, shooter: Live, type: Shot): Live | undefined {
    const p = clamp(T.assist[type] * off.offense.assists * (1 + 0.1 * this.mean(off, 'pass')), 0, 0.95);
    if (!this.rng.chance(p) || off.floor.length < 2) return undefined;
    return this.weighted(off.floor, (l) => (l === shooter ? 0 : exp(T.assisterSkill * l.pass)));
  }

  private freeThrows(off: Squad, def: Squad, shooter: Live, shots: number, oneAndOne: boolean): Start {
    const p = logistic(T.ftMake + T.ftSkill * shooter.ft + T.staff.shootingInstruction.ft * off.staff.shooting);
    for (let i = 0; i < shots; i++) {
      const good = this.rng.chance(p);
      shooter.line.fta++;
      if (good) {
        shooter.line.ftm++;
        this.addPoints(off, def, shooter, 1);
      }
      this.record(off, good ? 'madeFt' : 'missFt', shooter);
      if (!good && (i === shots - 1 || oneAndOne)) {
        return this.clock > 0 ? this.rebound(off, def, T.offRebOnFreeThrow) : 'dead';
      }
    }
    return 'dead';
  }

  private rebound(off: Squad, def: Squad, shift: number): Start {
    // A shot at the horn ends the period; nobody is credited with the rebound.
    if (this.clock <= 0) return 'dead';
    const pOff = logistic(
      T.offReb + shift
      + T.rebSkill * (this.mean(off, 'offReb') - this.mean(def, 'defReb')) * 1.6
      + T.crashStyle * off.team.style.crashBoards
      + off.offense.offReb + def.defense.offReb,
    );
    const offensive = this.rng.chance(pOff);
    const side = offensive ? off : def;
    const key = offensive ? 'offReb' : 'defReb';
    const who = this.weighted(side.floor, (l) => exp(T.rebounderSkill * l[key]));
    if (offensive) who.line.orb++; else who.line.drb++;
    this.record(side, key, who);
    return offensive ? 'offReb' : 'defReb';
  }

  // ---------------------------------------------------------- turnovers and fouls

  private turnover(off: Squad, def: Squad): Start {
    const who = this.weighted(off.floor, (l) => exp(0.35 * l.usage + 0.3 * l.pass - 0.35 * l.handle));
    who.line.tov++;
    const roll = this.rng.next();
    if (roll < T.stealShare) {
      const thief = this.weighted(def.floor, (l) => exp(0.6 * l.steal));
      thief.line.stl++;
      this.record(off, 'turnover', who, thief);
      return 'steal';
    }
    if (roll < T.stealShare + T.offensiveFoulShare) {
      // Counts against the player and the team, but never sends anyone to the line.
      this.record(off, 'offFoul', who);
      who.line.pf++;
      off.teamFouls++;
    } else {
      this.record(off, 'turnover', who);
    }
    this.stoppage();
    return 'dead';
  }

  private nonShootingFoul(off: Squad, def: Squad, victim: Live, fouler: Live): Start | 'keepBall' {
    this.foul(def, fouler, victim);
    const n = def.teamFouls;
    if (n >= this.rules.doubleBonusAt) return this.freeThrows(off, def, victim, 2, false);
    if (this.rules.oneAndOneAt !== null && n >= this.rules.oneAndOneAt) {
      return this.freeThrows(off, def, victim, 2, true);
    }
    return 'keepBall';
  }

  /** Charges the foul, then lets both coaches substitute. The fouled player stays in to shoot. */
  private foul(def: Squad, fouler: Live, victim: Live): void {
    fouler.line.pf++;
    def.teamFouls++;
    this.record(def, 'foul', fouler, victim);
    this.stoppage(victim);
    // stoppage() only substitutes while time remains; a disqualification always does.
    if (this.clock <= 0 && fouler.line.pf >= this.rules.foulLimit) this.setLineup(def);
  }

  private shouldFoulOnPurpose(off: Squad, def: Squad): boolean {
    if (this.period < this.rules.periods) return false;
    const lead = off.box.score - def.box.score;
    const c = this.clock;
    if (lead <= 0) return lead === -3 && c >= 2 && c <= 8 ? this.rng.chance(0.25) : false;
    if (c < 1 || lead > 14) return false;
    if (lead <= 3) return c <= this.rules.shotClock + 2;
    if (lead <= 6) return c <= 50;
    return c <= 65 && lead <= 10 && this.rng.chance(0.8);
  }

  // ------------------------------------------------------------- picking players

  private weighted(list: Live[], weight: (l: Live) => number): Live {
    let total = 0;
    const w: number[] = [];
    for (const l of list) { const x = weight(l); w.push(x); total += x; }
    let roll = this.rng.next() * total;
    for (let i = 0; i < list.length; i++) {
      roll -= w[i]!;
      if (roll < 0) return list[i]!;
    }
    // Rounding can leave a sliver; the last player with any weight takes it.
    for (let i = list.length - 1; i >= 0; i--) if (w[i]! > 0) return list[i]!;
    return list[0]!;
  }

  private pickShooter(off: Squad): Live {
    return this.weighted(off.floor, (l) => exp(T.usageSkill * off.offense.stars * l.usage));
  }

  /** The offense gets the ball to its best free-throw shooters when it expects a foul. */
  private pickFouledHandler(off: Squad): Live {
    return this.weighted(off.floor, (l) => exp(0.9 * l.ft + 0.3 * l.handle));
  }

  private pickFouler(def: Squad): Live {
    return this.weighted(def.floor, (l) => exp(-0.3 * l.discipline - 0.45 * l.line.pf));
  }

  /** Lineups are kept in position order, so the same slot guards the same slot. */
  private defenderOf(off: Squad, def: Squad, shooter: Live): Live {
    const i = off.floor.indexOf(shooter);
    return def.floor[Math.min(i, def.floor.length - 1)]!;
  }

  private tired(l: Live): number {
    return T.fatigueCost * (1 - l.energy);
  }

  private mean(s: Squad, key: 'steal' | 'perimeterD' | 'interiorD' | 'discipline' | 'pass' | 'block' | 'offReb' | 'defReb'): number {
    let sum = 0;
    for (const l of s.floor) sum += l[key] - T.fatigueCost * (1 - l.energy) * 0.5;
    return sum / s.floor.length;
  }

  /** Ball security, counting the players who have the ball most. */
  private handling(s: Squad): number {
    let sum = 0;
    let w = 0;
    for (const l of s.floor) {
      const k = exp(0.4 * l.usage + 0.3 * l.pass);
      sum += k * (l.handle - T.fatigueCost * (1 - l.energy) * 0.5);
      w += k;
    }
    return sum / w;
  }

  // ------------------------------------------------------- clock and substitutions

  private advance(seconds: number): void {
    this.clock -= seconds;
    this.elapsed += seconds;
    for (const s of [this.home, this.away]) {
      const effort = seconds * s.offense.energy * s.defense.energy;
      for (const l of s.roster) {
        if (l.onFloor) {
          l.line.seconds += seconds;
          l.energy = Math.max(0.2, l.energy - l.drain * effort);
        } else {
          l.energy = Math.min(1, l.energy + T.restPerSecond * seconds);
        }
      }
    }
    this.checkInjuries(seconds);
  }

  /** Checks the ten on the floor for injuries, and replaces anyone hurt at once. */
  private checkInjuries(seconds: number): void {
    const rng = this.injuryRng;
    if (!rng) return;
    let total = 0;
    for (const s of [this.home, this.away]) for (const l of s.floor) total += l.risk;
    let roll = rng.next() / seconds;
    if (roll >= total) return;
    for (const s of [this.home, this.away]) {
      for (const l of s.floor) {
        roll -= l.risk;
        if (roll >= 0) continue;
        const injury = rollInjury(rng, s.team, l.p, { knocks: true, useStaff: this.useStaff, existing: l.condition?.injury });
        if (injury.severity === 'knock') {
          const [lo, hi] = INJURY_TUNING.knockMinutes;
          l.backAt = this.elapsed + 60 * rng.int(lo, hi);
        } else {
          l.out = true;
        }
        this.injuries.push({ ...injury, period: this.period, clock: this.clock });
        this.record(s, 'injury', l);
        this.setLineup(s);
        return;
      }
    }
  }

  private stoppage(pinned?: Live): void {
    if (this.clock <= 0) return;
    const marks = this.rules.mediaTimeoutsAt;
    if (this.nextMedia < marks.length && this.clock < marks[this.nextMedia]!) {
      while (this.nextMedia < marks.length && this.clock < marks[this.nextMedia]!) this.nextMedia++;
      for (const s of [this.home, this.away]) {
        for (const l of s.roster) l.energy = Math.min(1, l.energy + T.mediaTimeoutRest);
      }
    }
    this.setLineup(this.home, pinned);
    this.setLineup(this.away, pinned);
  }

  /** How much the coach wants this player on the floor right now. */
  private wanted(s: Squad, l: Live): number {
    const lead = s.box.score - this.other(s).box.score;
    const last = this.period >= this.rules.periods;
    const c = this.clock;
    const clutch = last && c < 240 && Math.abs(lead) <= 10;
    let score = l.value
      + (l.onFloor ? T.stayOnFloor : 0)
      - T.energyWeight * (clutch ? 0.35 : 1) * (1 - l.energy);
    // Foul trouble: sit a player who is ahead of a sensible foul pace.
    if (!clutch) {
      const left = this.rules.foulLimit - l.line.pf;
      const total = this.rules.periods * this.rules.periodSeconds;
      const gone = (this.period - 1) * this.rules.periodSeconds + (this.rules.periodSeconds - c);
      const share = clamp(gone / total, 0, 1);
      if (left === 1 && share < 0.85) score -= 2.5;
      else if (left === 2 && share < 0.6) score -= 1.8;
      else if (left === 3 && share < 0.5) score -= 1.2;
    }
    // Empty the bench when the game is decided.
    if (last) {
      const margin = Math.abs(lead);
      if ((margin >= 15 && c < 120) || (margin >= 20 && c < 300) || (margin >= 28 && c < 600)) {
        score -= 2.2 * l.value;
      }
    }
    return score;
  }

  /**
   * Picks the five the coach most wants, keeping at least two guards (positions 1-2),
   * at least one big (4-5) and at most three of either.
   */
  private setLineup(s: Squad, pinned?: Live): void {
    const pool: { l: Live; w: number }[] = [];
    for (const l of s.roster) {
      if (l.out || l.line.pf >= this.rules.foulLimit || l.backAt > this.elapsed) continue;
      pool.push({ l, w: l === pinned ? 1e6 : this.wanted(s, l) });
    }
    // With almost nobody left, a player with a knock comes back early.
    if (pool.length < 5) {
      for (const l of s.roster) {
        if (!l.out && l.line.pf < this.rules.foulLimit && l.backAt > this.elapsed) pool.push({ l, w: -10 });
      }
    }
    pool.sort((a, b) => b.w - a.w);
    const five: Live[] = [];
    let guards = 0, bigs = 0;
    for (const { l } of pool) {
      if (five.length === 5) break;
      const open = 5 - five.length;
      const guard = l.p.position <= 2, big = l.p.position >= 4;
      const needGuards = Math.max(0, 2 - guards - (guard ? 1 : 0));
      const needBigs = Math.max(0, 1 - bigs - (big ? 1 : 0));
      if (needGuards + needBigs > open - 1) continue;
      if ((guard && guards === 3) || (big && bigs === 3)) continue;
      five.push(l);
      if (guard) guards++;
      if (big) bigs++;
    }
    // Foul-outs can make the shape impossible; then anyone eligible plays.
    for (const { l } of pool) {
      if (five.length === 5) break;
      if (!five.includes(l)) five.push(l);
    }
    for (const l of s.floor) l.onFloor = false;
    for (const l of five) l.onFloor = true;
    five.sort((a, b) => a.p.position - b.p.position || a.p.heightInches - b.p.heightInches);
    s.floor = five;
    const traits = lineupTraits(five);
    s.offenseFit = offenseFit(traits, s.offense);
    s.defenseFit = defenseFit(traits, s.defense);
  }

  private record(s: Squad, kind: GameEvent['kind'], who: Live, other?: Live): void {
    if (!this.events) return;
    const e: GameEvent = {
      period: this.period, clock: this.clock, side: s.side, kind, playerId: who.p.id,
      score: [this.home.box.score, this.away.box.score],
    };
    if (other) e.otherId = other.p.id;
    this.events.push(e);
  }
}

/** Plays one game. The same teams, options and seed always give the same result. */
export function simulateGame(home: Team, away: Team, opts: GameOptions): GameResult {
  return new Game(home, away, opts).play();
}
