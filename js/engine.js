"use strict";
/* Plays one game, possession by possession. */

function emptyStats() {
  return {
    pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0,
    orb: 0, drb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0,
  };
}
const AVERAGE_STAFF = {
  playDesign: 0, shooting: 0, offenseAdjust: 0, scheme: 0, prep: 0, defenseAdjust: 0, conditioning: 0,
};
function toCoaching({ staff: s }) {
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
/** In toLive, dev() also allows for an injury; this one doesn't. */
const dev50 = (rating) => (rating - 50) / 10;
/** What being out of place takes away from. Where he shoots from and how fast he is stay the same. */
const SPOT_KEYS = ['rim', 'mid', 'three', 'handle', 'pass', 'steal', 'block', 'perimeterD', 'interiorD', 'offReb', 'defReb', 'discipline'];
function toLive(p, skills, spots, clutch, conditioning, weight, risk, out, condition) {
  const r = p.ratings;
  const dev = (rating) => (rating - (condition?.penalty ?? 0) - 50) / 10;
  const live = {
    p,
    line: {
      playerId: p.id, name: p.name, position: p.position,
      started: false, seconds: 0, plusMinus: 0, ...emptyStats(),
      /** At the end of a close game. */
      late: { pts: 0, fgm: 0, fga: 0 },
    },
    clutch,
    archetype: skills ? p.archetype : null,
    strength: skills ? dev(r.strength) : 0, athleticism: skills ? dev(r.athleticism) : 0, speed: skills ? dev(r.speed) : 0,
    iq: skills ? dev50(r.iq) : 0, versatility: skills ? dev50(r.versatility) : null,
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
    drain: TUNING.drainPerSecond * (1 - 0.12 * clamp(dev(r.stamina), -3, 3)) * (1 - TUNING.staff.conditioning * conditioning) * (1 - FACILITY_TUNING.stamina * dev50(weight)),
  };
  if (spots) {
    live.comfort = null; live.spot = p.position;
    live.own = Object.fromEntries(SPOT_KEYS.map((k) => [k, live[k]]));
  }
  return live;
}
/** Comfort at each position, worked out the first time it's needed. */
function comfortNow(l) { if (!l.comfort) { l.comfort = comfortOf(l.p); l.cost = l.comfort.map(spotCost); } return l.comfort; }
/** Puts a player at a position, with what that costs him. */
function playAt(l, pos) {
  if (l.spot === pos) return;
  l.spot = pos; comfortNow(l); const less = l.cost[pos - 1] / 10;
  for (const k of SPOT_KEYS) l[k] = l.own[k] - less;
}
const packagesFor = (team, side, opts) => ({ ...team.packages, ...opts.packages?.[side] });
function toSquad(team, side, neutral, opts) {
  const useStaff = !opts.without?.includes('staff');
  const staff = useStaff ? toCoaching(team) : AVERAGE_STAFF;
  const orders = { ...opts.orders?.[side] };
  const plain = opts.without?.includes('packages') ?? false;
  const run = packagesFor(team, side, opts);
  const [weight = 50, medical = 50] = opts.rooms?.[side === 'home' ? 0 : 1] ?? [], rooms = { weight, medical };
  return {
    side,
    team,
    box: {
      teamId: team.id, score: 0, byPeriod: [], possessions: 0,
      totals: emptyStats(), players: [],
    },
    roster: team.players.map((p) => toLive(p, opts.skills, opts.spots, opts.clutch ? dev(p.hidden.clutch) : 0, staff.conditioning, rooms.weight, INJURY_TUNING.perSecond * (1 + INJURY_TUNING.knocksPerInjury) * injuryRisk(p, useStaff ? team.staff : null, rooms.weight), opts.out?.has(p.id) ?? false, opts.conditions?.get(p.id))),
    /** Points per 100 possessions above or below the roster, from js/form.js. */
    form: opts.form?.[side === 'home' ? 0 : 1] ?? 0,
    rooms,
    floor: [],
    run,
    teamFouls: 0,
    offense: plain ? PLAIN_OFFENSE : OFFENSES[run.offense],
    defense: plain ? PLAIN_DEFENSE : DEFENSES[run.defense],
    offenseFit: 0,
    defenseFit: 0,
    matchup: 0,
    staff,
    style: { ...team.style, ...orders.style },
    dials: { pace: 0, pressure: 0, crashBoards: 0, threes: 0, stars: 0 },
    /** Rival coaches set their sliders for the matchup, and so does your staff if you let it. */
    adjusts: !opts.orders?.[side] || !!orders.auto,
    knows: opts.known?.[side === 'home' ? 0 : 1],
    orders,
    /** Calls made from the bench during the game, as [stop, call]. See Game.call. */
    calls: [...(orders.calls ?? [])],
    nextCall: 0,
    /** The five the coach wants, or null while the staff handles substitutions. */
    five: null,
    timeouts: 0,
    wantsTimeout: false,
    /** 1 for an ordinary home crowd, more for a loud one. The road team gets the same against it. */
    venue: neutral ? 0 : (side === 'home' ? 1 : -1) * (opts.edge ?? 1),
  };
}
/**
 * One game. play() runs it to the end. To coach it live, pass {live: true} and step through run():
 * it pauses at every stop (before tip-off and each period, at each change of possession, and when play
 * restarts after a foul), and call() takes orders there. Calls are kept with the number of the stop they
 * came at, so handing them back as orders[side].calls plays exactly the same game again.
 */
class Game {
  constructor(home, away, opts) {
    this.injuries = [];
    this.elapsed = 0;
    this.period = 0;
    this.clock = 0;
    this.nextMedia = 0;
    if (home.id === away.id)
      throw new Error('A team cannot play itself');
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
    /** Archetypes and the newer ratings count. Games saved before they existed are played again without. */
    this.skills = opts.skills ?? false;
    /** Players have a comfort at every position. Older games are played again without. */
    this.spots = opts.spots ?? false;
    /** Defenses load up on a star, so the ball spreads out more. Older games are played again without. */
    this.share = opts.share ?? false;
    /** Player types count when it comes to who can handle the ball. */
    this.roles = opts.roles ?? false;
    /** The sliders count by how they suit the two fives, and teams play a style better the more they know it. */
    this.tactics = opts.tactics ?? false;
    this.events = opts.log ? [] : undefined;
    this.live = opts.live ?? false;
    this.done = false;
    this.overtimes = 0;
    /** Stops so far. */
    this.stop = 0;
    /** Whose ball it is next. */
    this.ball = null;
    /** True from a whistle until the clock runs again: substitutes may come on. */
    this.whistle = false;
    /** True before a period starts. */
    this.between = false;
    /** Why this stop is worth a look: 'media', or the side that called a timeout. */
    this.pause = null;
    for (const s of [this.home, this.away]) s.timeouts = this.rules.timeouts;
  }
  play() {
    const run = this.run();
    while (!run.next().done);
    return this.result();
  }
  *run() {
    const tipWinner = this.rng.chance(0.5) ? this.home : this.away;
    for (let i = 0; i < this.rules.periods; i++) {
      // Alternating possession: the tip winner starts odd periods, the other team even ones.
      const first = i % 2 === 0 ? tipWinner : this.other(tipWinner);
      yield* this.playPeriod(this.rules.periodSeconds, first, i === 0 ? 0 : TUNING.halftimeRest, true);
    }
    while (this.home.box.score === this.away.box.score) {
      this.overtimes++;
      for (const s of [this.home, this.away]) s.timeouts += this.rules.overtimeTimeouts;
      const first = this.rng.chance(0.5) ? this.home : this.away;
      yield* this.playPeriod(this.rules.overtimeSeconds, first, TUNING.mediaTimeoutRest, !this.rules.foulsCarryToOvertime);
    }
    this.done = true;
  }
  /** The box score so far, or the final one. */
  result() {
    for (const s of [this.home, this.away]) {
      s.box.players = s.roster.map((l) => l.line);
      s.box.totals = emptyStats();
      for (const line of s.box.players) {
        for (const k of Object.keys(s.box.totals))
          s.box.totals[k] += line[k];
      }
    }
    const result = {
      seed: this.seed, neutral: this.neutral, overtimes: this.overtimes, home: this.home.box, away: this.away.box,
      injuries: this.injuries,
    };
    if (this.events)
      result.events = this.events;
    return result;
  }
  // ---------------------------------------------------------------- calls from the bench
  /** Play has stopped with `ball` to have it next: old calls are made again here, then a live coach gets a turn. */
  atStop(ball) {
    this.stop++;
    this.ball = ball;
    for (const s of [this.home, this.away]) {
      if (s.wantsTimeout) this.tryTimeout(s);
      while (s.nextCall < s.calls.length && s.calls[s.nextCall][0] === this.stop) this.apply(s, s.calls[s.nextCall++][1]);
    }
  }
  /**
   * Makes a call at this stop. A call can hold: five (ids to play, or null for the staff to sub), starters
   * (before tip-off), offense or defense (package ids), style and orders (settings to change; orders.foul is
   * 1 to foul on purpose, 0 never to, null for the usual), and timeout (true). Substitutes wait for a whistle,
   * and a timeout waits until it's allowed. Everything else counts at once.
   */
  call(side, call) {
    const s = this[side];
    s.calls.push([this.stop, call]);
    s.nextCall++;
    this.apply(s, call);
  }
  apply(s, call) {
    if (call.starters && this.elapsed === 0) s.orders.starters = call.starters;
    if (call.five !== undefined) s.five = call.five;
    Object.assign(s.style, call.style);
    Object.assign(s.orders, call.orders);
    if (call.offense) s.offense = OFFENSES[s.run.offense = call.offense];
    if (call.defense) s.defense = DEFENSES[s.run.defense = call.defense];
    if (call.offense || call.defense) {
      for (const x of [this.home, this.away]) x.matchup = matchup(x.run.offense, this.other(x).run.defense);
      this.fit(s);
    }
    if (call.timeout) { s.wantsTimeout = true; this.tryTimeout(s); }
    else if (this.whistle) this.setLineup(s);
  }
  /** A coach can stop play when his team has the ball or the whistle has gone. */
  tryTimeout(s) {
    if (s.timeouts < 1) { s.wantsTimeout = false; return; }
    if (this.between || this.done || !(this.whistle || this.ball === s)) return;
    s.wantsTimeout = false;
    s.timeouts--;
    this.pause = s.side;
    this.whistle = true;
    this.rest(TUNING.timeoutRest);
    this.record(s, 'timeout');
    this.setLineup(this.home);
    this.setLineup(this.away);
  }
  rest(amount) {
    for (const s of [this.home, this.away])
      for (const l of s.roster)
        l.energy = Math.min(1, l.energy + amount);
  }
  other(s) {
    return s === this.home ? this.away : this.home;
  }
  *playPeriod(seconds, first, rest, resetFouls) {
    this.period++;
    this.clock = seconds;
    this.nextMedia = 0;
    const marks = this.rules.mediaTimeoutsAt;
    while (this.nextMedia < marks.length && marks[this.nextMedia] >= seconds)
      this.nextMedia++;
    for (const s of [this.home, this.away]) {
      if (resetFouls)
        s.teamFouls = 0;
      s.box.byPeriod.push(0);
      for (const l of s.roster)
        l.energy = Math.min(1, l.energy + rest);
      if (this.period === this.rules.periods / 2 + 1)
        s.timeouts = Math.min(s.timeouts, this.rules.timeoutsAfterHalf);
      this.setLineup(s);
    }
    this.whistle = this.between = true;
    this.pause = null;
    this.atStop(first);
    if (this.live) yield;
    this.between = false;
    if (this.period === 1)
      for (const s of [this.home, this.away])
        for (const l of s.floor)
          l.line.started = true;
    let offense = first;
    let start = 'dead';
    while (this.clock > 0) {
      offense.box.possessions++;
      start = yield* this.possession(offense, start);
      offense = this.other(offense);
      if (this.clock > 0) {
        this.atStop(offense);
        if (this.live) yield;
        this.pause = null;
      }
    }
  }
  // ---------------------------------------------------------------- possession
  /** Plays until the ball changes hands or time runs out. Returns how the next one starts. */
  *possession(off, startedBy) {
    const def = this.other(off);
    let start = startedBy;
    let shotClock = this.rules.shotClock;
    while (this.clock > 0) {
      if (this.shouldFoulOnPurpose(off, def)) {
        this.advance(Math.min(this.clock, this.rng.int(2, 6)));
        if (this.clock <= 0)
          return 'dead';
        const victim = this.pickFouledHandler(off);
        const fouler = this.pickFouler(def);
        const outcome = this.nonShootingFoul(off, def, victim, fouler);
        if (outcome === 'keepBall') {
          if (this.clock > 0) {
            this.atStop(off);
            if (this.live) yield;
            this.pause = null;
          }
          start = 'dead';
          shotClock = this.rules.shotClock;
          continue;
        }
        if (outcome === 'offReb') {
          start = 'offReb';
          shotClock = this.rules.shotClockReset;
          continue;
        }
        return outcome;
      }
      const fastBreak = start !== 'offReb' && this.rng.chance((start === 'steal' ? TUNING.transitionChance.steal
        : start === 'defReb' ? TUNING.transitionChance.defReb
          : TUNING.transitionChance.other) * off.offense.fastBreaks * def.defense.fastBreaks
        // Sending players to the offensive glass leaves nobody back when it fails.
        * (this.skills ? exp(TUNING.skills.speedBreak * (this.average(off, 'speed') - this.average(def, 'speed'))) : 1)
        * (start === 'defReb' ? Math.max(0.2, 1 + TUNING.crashExposure * def.style.crashBoards) : 1));
      const limit = Math.min(shotClock, this.rules.shotClock);
      const used = this.timeUsed(off, def, start, fastBreak, limit);
      let heave = false;
      if (used >= this.clock) {
        // The period ends first, unless someone gets a hurried shot off.
        const runningItOut = this.period >= this.rules.periods && off.box.score > def.box.score;
        const gotShot = !runningItOut && this.rng.chance(this.clock >= 3 ? 0.55 : 0.3);
        this.advance(this.clock);
        if (!gotShot)
          return 'dead';
        heave = true;
      }
      else {
        this.advance(used);
      }
      if (!heave) {
        // Turnover?
        const pressure = this.mean(def, 'steal') * 0.6 + this.mean(def, 'perimeterD') * 0.4;
        const handling = this.handling(off);
        const pTurnover = logistic(TUNING.turnover
          + (start === 'offReb' ? TUNING.turnoverSecondChance : 0)
          + TUNING.turnoverSkill * (pressure - handling)
          + TUNING.turnoverPressureStyle * def.style.pressure + (this.tactics ? TUNING.tactics.base.turnover + TUNING.tactics.pressure * def.style.pressure * def.dials.pressure : 0)
          + off.offense.turnovers + def.defense.turnovers
          - TUNING.skills.iqTurnover * (this.average(off, 'iq') - this.average(def, 'iq'))
          - TUNING.homeEdge * 0.4 * off.venue);
        if (this.rng.chance(pTurnover))
          return this.turnover(off, def);
        // Foul away from the shot?
        const pFloor = TUNING.floorFoul * exp(-TUNING.foulSkill * this.mean(def, 'discipline')
          + TUNING.foulPressureStyle * def.style.pressure
          - TUNING.homeFoulEdge * def.venue) * def.defense.fouls;
        if (this.rng.chance(pFloor)) {
          const victim = this.pickShooter(off);
          const outcome = this.nonShootingFoul(off, def, victim, this.pickFouler(def));
          if (outcome === 'keepBall') {
            if (this.clock > 0) {
              this.atStop(off);
              if (this.live) yield;
              this.pause = null;
            }
            start = 'dead';
            shotClock = Math.max(shotClock - used, this.rules.shotClockReset);
            continue;
          }
          if (outcome === 'offReb') {
            start = 'offReb';
            shotClock = this.rules.shotClockReset;
            continue;
          }
          return outcome;
        }
      }
      const outcome = this.shot(off, def, {
        fastBreak, heave, secondChance: start === 'offReb', late: used >= limit - 4,
      });
      if (outcome !== 'offReb')
        return outcome;
      start = 'offReb';
      shotClock = this.rules.shotClockReset;
    }
    return 'dead';
  }
  timeUsed(off, def, start, fastBreak, limit) {
    const lead = off.box.score - def.box.score;
    const last = this.period >= this.rules.periods;
    const c = this.clock;
    if (c <= limit && (!last || (lead <= 0 && lead >= -2)) && start !== 'offReb' && c > 5) {
      // Hold for the last shot.
      if (this.rng.chance(last && lead < 0 ? 0.5 : 0.85))
        return Math.max(1, c - this.rng.int(1, 5));
    }
    if (last && lead > 0 && c <= limit)
      return c; // run it out
    if (fastBreak)
      return clamp(Math.round(this.rng.normal(TUNING.transitionSeconds, 1.5)), 2, 9);
    let mean = start === 'offReb'
      ? TUNING.secondChanceSeconds
      : TUNING.possessionSeconds - TUNING.paceSeconds * (off.style.pace * 1.3 + def.style.pace * 0.7)
        + off.offense.seconds + def.defense.seconds;
    let spread = start === 'offReb' ? 4.5 : TUNING.possessionSpread;
    if (last && c < 240) {
      if (lead < -3 * (c / 60) || (lead < 0 && c < 60)) {
        mean *= lead >= -3 && c > 20 ? 0.75 : 0.5;
        spread *= 0.6;
      }
      else if (lead > 0 && lead > 3 * (c / 60)) {
        mean = Math.max(mean, limit * 0.8);
        spread *= 0.6;
      }
    }
    return clamp(Math.round(this.rng.normal(mean, spread)), 1, limit);
  }
  // ------------------------------------------------------------------- shooting
  shot(off, def, ctx) {
    const lead = off.box.score - def.box.score;
    const last = this.period >= this.rules.periods;
    const shooter = this.pickShooter(off);
    const needThree = last && this.clock < 15 && lead === -3;
    const forTheWin = last && this.clock <= 6 && lead === 0;
    const chasing = last && this.clock < 150 && lead < -3;
    let type;
    const pThree = logistic(TUNING.threeShare + (this.tactics ? TUNING.tactics.threeHabit : 0.62) * shooter.threeTendency + TUNING.threeStyle * off.style.threes
      + off.offense.threes + def.defense.threes
      + (chasing ? 0.7 : 0) + (needThree ? 2.6 : 0) + (ctx.heave ? 1 : 0)
      - (ctx.secondChance ? 0.45 : 0) - (ctx.fastBreak ? 0.45 : 0));
    if (this.rng.chance(pThree))
      type = 'three';
    else {
      const pRim = ctx.fastBreak ? 0.9 : logistic(0.3 + (TUNING.rimShareOfTwos - 0.57) * 4
        + 0.35 * (shooter.rim - shooter.mid) + off.offense.rim + (ctx.secondChance ? 0.7 : 0) - (ctx.late ? 0.6 : 0));
      type = this.rng.chance(pRim) ? 'rim' : 'mid';
    }
    const isThree = type === 'three';
    const defender = this.defenderOf(off, def, shooter);
    const shooterSkill = shooter[type] - this.tired(shooter);
    const onBall = type === 'rim' ? defender.interiorD : defender.perimeterD;
    const help = type === 'rim' ? this.mean(def, 'interiorD') : this.mean(def, 'perimeterD');
    const defenseSkill = 0.5 * onBall + 0.5 * help - this.tired(defender);
    const pMake = logistic(TUNING.make[type]
      + TUNING.shooterSkill[type] * shooterSkill
      - TUNING.defenderSkill[type] * defenseSkill
      + TUNING.passingSkill * this.mean(off, 'pass')
      + (ctx.fastBreak ? TUNING.transitionBonus : 0)
      + (ctx.secondChance ? TUNING.secondChanceBonus : 0)
      - (ctx.late ? TUNING.lateClockPenalty : 0)
      - (ctx.heave ? TUNING.heavePenalty : 0)
      - (forTheWin ? TUNING.lastShotPenalty : 0)
      + (type === 'rim' ? TUNING.pressureOpenings * def.style.pressure : 0)
      + this.packageEdge(off, def, type)
      + (this.tactics ? this.tacticsEdge(off, def) : 0)
      - TUNING.orders.starCost * (off.orders.stars ?? 0)
      + this.coaching(off, def, type)
      + TUNING.homeEdge * off.venue
      + (this.skills ? this.bodyEdge(off, def, shooter, defender, type, ctx) : 0)
      + (this.isLate() ? TUNING.clutch.shot * shooter.clutch : 0)
      + TUNING.formShot * (off.form - def.form)
      - (TUNING.leadDrag + (this.skills ? TUNING.skills.leadDrag : 0) + (this.spots ? TUNING.spots.leadDrag : 0)) * clamp(lead, -TUNING.leadDragCap, TUNING.leadDragCap));
    const pFoul = TUNING.shootingFoul[type] * exp(TUNING.foulSkill * (shooter.drawFoul - defender.discipline) + TUNING.homeFoulEdge * off.venue) * off.offense.foulsDrawn * def.defense.fouls * (ctx.heave ? 0.3 : 1) * (forTheWin ? TUNING.lastShotFouls : 1);
    if (this.rng.chance(pFoul)) {
      const good = this.rng.chance(pMake * TUNING.andOne);
      if (good)
        this.scoreShot(off, def, shooter, type, this.pickAssister(off, shooter, type));
      const fouler = this.rng.chance(0.65) ? defender : this.pickFouler(def);
      this.foul(def, fouler, shooter);
      return this.freeThrows(off, def, shooter, good ? 1 : isThree ? 3 : 2, false);
    }
    const pBlock = TUNING.block[type] * exp(TUNING.blockSkill * (0.6 * this.mean(def, 'block') + 0.4 * defender.block) - 0.1 * shooter[type]);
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
  /** What strength, speed, athleticism and basketball IQ add to this shot. */
  bodyEdge(off, def, shooter, defender, type, ctx) {
    const K = TUNING.skills, rim = type === 'rim';
    return K.base + K.iqShot * (this.average(off, 'iq') - this.average(def, 'iq'))
      + (ctx.fastBreak || ctx.secondChance ? K.athleticFinish * (shooter.athleticism - this.average(def, 'athleticism'))
        : rim ? K.strengthRim * (shooter.strength - defender.strength) + K.speedRim * (shooter.speed - defender.speed) : 0);
  }
  /** A lineup's plain average, tired or not. */
  average(s, key) {
    let sum = 0;
    for (const l of s.floor)
      sum += l[key];
    return sum / s.floor.length;
  }
  /** What the two packages add to this shot, before the shot mix they already changed. */
  packageEdge(off, def, type) {
    const d = def.defense;
    return off.offense.balance - d.balance
      + TUNING.packages.matchup * off.matchup
      + TUNING.packages.fit * (off.offenseFit - def.defenseFit)
      + (type === 'rim' ? d.rimMakes : type === 'three' ? d.threeMakes : 0);
  }
  /** What the sliders, and knowing their styles, add to this shot. */
  tacticsEdge(off, def) {
    const T = TUNING.tactics, d = off.dials;
    return T.base.shot + T.pace * off.style.pace * d.pace + T.stars * (off.orders.stars ?? 0) * d.stars + T.threes * off.style.threes * d.threes
      + T.known * (this.known(off, 'offense') - this.known(def, 'defense')) / 100;
  }
  /** How well a side knows what it's running; an ordinary amount when nobody kept track. */
  known(s, kind) { const k = s.knows; return !k ? KNOWING.usual : Array.isArray(k) ? k[kind === 'offense' ? 0 : 1] : k[kind][s.run[kind]] ?? KNOWING.fresh; }
  /** How the sliders suit the ten on the floor. Before tip-off a coach who adjusts to the matchup moves his towards it. */
  setDials() {
    const a = this.home, b = this.away; if (a.floor.length !== 5 || b.floor.length !== 5) return;
    for (const [us, them] of [[a, b], [b, a]]) {
      us.dials = dialFits(us.floor, them.floor);
      if (!us.adjusts) continue;
      for (const k of DIAL_KEYS) { const at = k === 'stars' ? us.orders : us.style; at[k] = clamp((us.orders.auto ? 0 : at[k] ?? 0) + DIAL_LEAN[k] * us.dials[k], -2.5, 2.5); }
      us.adjusts = false;
    }
  }
  /** What the two staffs add to this shot. */
  coaching(off, def, type) {
    const o = off.staff, d = def.staff, S = TUNING.staff;
    const secondHalf = this.period > this.rules.periods / 2;
    return S.playDesign * o.playDesign - S.scheme * d.scheme
      + (type === 'rim' ? 0 : S.shootingInstruction[type] * o.shooting)
      + (secondHalf ? S.adjustments * (o.offenseAdjust - d.defenseAdjust) : -S.opponentPrep * d.prep);
  }
  scoreShot(off, def, shooter, type, assister) {
    const s = shooter.line;
    s.fga++;
    s.fgm++;
    if (this.isLate()) {
      s.late.fga++;
      s.late.fgm++;
    }
    if (type === 'three') {
      s.tpa++;
      s.tpm++;
    }
    if (assister)
      assister.line.ast++;
    this.addPoints(off, def, shooter, type === 'three' ? 3 : 2);
    this.record(off, type === 'three' ? 'made3' : 'made2', shooter, assister);
  }
  missShot(off, shooter, isThree, blocker) {
    shooter.line.fga++;
    if (this.isLate())
      shooter.line.late.fga++;
    if (isThree)
      shooter.line.tpa++;
    this.record(off, isThree ? 'miss3' : 'miss2', shooter, blocker);
  }
  addPoints(off, def, scorer, points) {
    if (this.isLate())
      scorer.line.late.pts += points;
    scorer.line.pts += points;
    off.box.score += points;
    off.box.byPeriod[this.period - 1] += points;
    for (const l of off.floor)
      l.line.plusMinus += points;
    for (const l of def.floor)
      l.line.plusMinus -= points;
  }
  pickAssister(off, shooter, type) {
    const p = clamp(TUNING.assist[type] * off.offense.assists * (1 + 0.1 * this.mean(off, 'pass')), 0, 0.95);
    if (!this.rng.chance(p) || off.floor.length < 2)
      return undefined;
    return this.weighted(off.floor, (l) => (l === shooter ? 0 : exp(TUNING.assisterSkill * l.pass)));
  }
  freeThrows(off, def, shooter, shots, oneAndOne) {
    const p = logistic(TUNING.ftMake + TUNING.ftSkill * shooter.ft + TUNING.staff.shootingInstruction.ft * off.staff.shooting
      + (this.isLate() ? TUNING.clutch.ft * shooter.clutch : 0));
    for (let i = 0; i < shots; i++) {
      const good = this.rng.chance(p);
      shooter.line.fta++;
      if (good) {
        shooter.line.ftm++;
        this.addPoints(off, def, shooter, 1);
      }
      this.record(off, good ? 'madeFt' : 'missFt', shooter);
      if (!good && (i === shots - 1 || oneAndOne)) {
        return this.clock > 0 ? this.rebound(off, def, TUNING.offRebOnFreeThrow) : 'dead';
      }
    }
    return 'dead';
  }
  rebound(off, def, shift) {
    // A shot at the horn ends the period; nobody is credited with the rebound.
    if (this.clock <= 0)
      return 'dead';
    const pOff = logistic(TUNING.offReb + shift
      + TUNING.rebSkill * (this.mean(off, 'offReb') - this.mean(def, 'defReb')) * 1.6
      + TUNING.crashStyle * off.style.crashBoards + (this.tactics ? TUNING.tactics.base.boards + TUNING.tactics.crashBoards * off.style.crashBoards * off.dials.crashBoards : 0)
      + TUNING.skills.strengthBoards * (this.average(off, 'strength') - this.average(def, 'strength'))
      + off.offense.offReb + def.defense.offReb);
    const offensive = this.rng.chance(pOff);
    const side = offensive ? off : def;
    const key = offensive ? 'offReb' : 'defReb';
    const who = this.weighted(side.floor, (l) => exp(TUNING.rebounderSkill * l[key]));
    if (offensive)
      who.line.orb++;
    else
      who.line.drb++;
    this.record(side, key, who);
    return offensive ? 'offReb' : 'defReb';
  }
  // ---------------------------------------------------------- turnovers and fouls
  turnover(off, def) {
    const who = this.weighted(off.floor, (l) => exp(0.35 * this.wantsBall(l) + 0.3 * l.pass - 0.35 * l.handle));
    who.line.tov++;
    const roll = this.rng.next();
    if (roll < TUNING.stealShare) {
      const thief = this.weighted(def.floor, (l) => exp(0.6 * l.steal));
      thief.line.stl++;
      this.record(off, 'turnover', who, thief);
      return 'steal';
    }
    if (roll < TUNING.stealShare + TUNING.offensiveFoulShare) {
      // Counts against the player and the team, but never sends anyone to the line.
      this.record(off, 'offFoul', who);
      who.line.pf++;
      off.teamFouls++;
    }
    else {
      this.record(off, 'turnover', who);
    }
    this.stoppage();
    return 'dead';
  }
  nonShootingFoul(off, def, victim, fouler) {
    this.foul(def, fouler, victim);
    const n = def.teamFouls;
    if (n >= this.rules.doubleBonusAt)
      return this.freeThrows(off, def, victim, 2, false);
    if (this.rules.oneAndOneAt !== null && n >= this.rules.oneAndOneAt) {
      return this.freeThrows(off, def, victim, 2, true);
    }
    return 'keepBall';
  }
  /** Charges the foul, then lets both coaches substitute. The fouled player stays in to shoot. */
  foul(def, fouler, victim) {
    fouler.line.pf++;
    def.teamFouls++;
    this.record(def, 'foul', fouler, victim);
    this.stoppage(victim);
    // stoppage() only substitutes while time remains; a disqualification always does.
    if (this.clock <= 0 && fouler.line.pf >= this.rules.foulLimit)
      this.setLineup(def);
  }
  shouldFoulOnPurpose(off, def) {
    // The coach's own call, when he has made one.
    if (typeof def.orders.foul === 'number') {
      // Not when the team is short of fouls: ordinary play needs the rest to finish with five.
      const spare = def.roster.reduce((n, l) => n + (l.out ? 0 : Math.max(0, this.rules.foulLimit - l.line.pf)), 0);
      return def.orders.foul === 1 && this.clock >= 1 && spare >= TUNING.foulsToKeep;
    }
    if (this.period < this.rules.periods)
      return false;
    const lead = off.box.score - def.box.score;
    const c = this.clock;
    if (lead <= 0)
      return lead === -3 && c >= 2 && c <= 8 ? this.rng.chance(def.orders.foulUpThree ?? 0.25) : false;
    if (c < 1 || lead > 14)
      return false;
    if (lead <= 3)
      return c <= this.rules.shotClock + 2;
    if (lead <= 6)
      return c <= 50;
    return c <= 65 && lead <= 10 && this.rng.chance(0.8);
  }
  // ------------------------------------------------------------- picking players
  weighted(list, weight) {
    let total = 0;
    const w = [];
    for (const l of list) {
      const x = weight(l);
      w.push(x);
      total += x;
    }
    let roll = this.rng.next() * total;
    for (let i = 0; i < list.length; i++) {
      roll -= w[i];
      if (roll < 0)
        return list[i];
    }
    // Rounding can leave a sliver; the last player with any weight takes it.
    for (let i = list.length - 1; i >= 0; i--)
      if (w[i] > 0)
        return list[i];
    return list[0];
  }
  /** The last five minutes, or overtime, of a game within five points. */
  isLate() {
    return this.period >= this.rules.periods && this.clock <= TUNING.clutch.seconds
      && Math.abs(this.home.box.score - this.away.box.score) <= TUNING.clutch.margin;
  }
  /** How much a player looks for his shot. Above average, each step counts for less than the one before. */
  wantsBall(l) { const u = l.usage; return this.share && u > 0 ? TUNING.usageMost * (1 - exp(-u / TUNING.usageMost)) : u; }
  pickShooter(off) {
    const ball = this.isLate() ? TUNING.clutch.ball : 0;
    return this.weighted(off.floor, (l) => exp(ball * l.clutch + TUNING.usageSkill * off.offense.stars * (1 + TUNING.orders.starFocus * (off.orders.stars ?? 0)) * this.wantsBall(l)));
  }
  /** The offense gets the ball to its best free-throw shooters when it expects a foul. */
  pickFouledHandler(off) {
    return this.weighted(off.floor, (l) => exp(0.9 * l.ft + 0.3 * l.handle));
  }
  pickFouler(def) {
    return this.weighted(def.floor, (l) => exp(-0.3 * l.discipline - 0.45 * l.line.pf));
  }
  /** Lineups are kept in position order, so the same slot guards the same slot. */
  defenderOf(off, def, shooter) {
    const i = off.floor.indexOf(shooter);
    return def.floor[Math.min(i, def.floor.length - 1)];
  }
  tired(l) {
    return TUNING.fatigueCost * (1 - l.energy);
  }
  mean(s, key) {
    let sum = 0;
    for (const l of s.floor)
      sum += l[key] - TUNING.fatigueCost * (1 - l.energy) * 0.5;
    return sum / s.floor.length;
  }
  /** Ball security, counting the players who have the ball most. */
  handling(s) {
    let sum = 0;
    let w = 0;
    for (const l of s.floor) {
      const k = exp(0.4 * l.usage + 0.3 * l.pass);
      sum += k * (l.handle - TUNING.fatigueCost * (1 - l.energy) * 0.5);
      w += k;
    }
    return sum / w;
  }
  // ------------------------------------------------------- clock and substitutions
  advance(seconds) {
    this.clock -= seconds;
    this.elapsed += seconds;
    this.whistle = false;
    for (const s of [this.home, this.away]) {
      const effort = seconds * s.offense.energy * s.defense.energy
        * Math.max(0.5, 1 + TUNING.paceEffort * s.style.pace + TUNING.pressureEffort * s.style.pressure);
      for (const l of s.roster) {
        if (l.onFloor) {
          l.line.seconds += seconds;
          if (this.spots && l.spot !== l.p.position) (l.line.at ??= {})[l.spot] = (l.line.at[l.spot] ?? 0) + seconds;
          l.energy = Math.max(0.2, l.energy - l.drain * effort);
        }
        else {
          l.energy = Math.min(1, l.energy + TUNING.restPerSecond * seconds);
        }
      }
    }
    this.checkInjuries(seconds);
  }
  /** Checks the ten on the floor for injuries, and replaces anyone hurt at once. */
  checkInjuries(seconds) {
    const rng = this.injuryRng;
    if (!rng)
      return;
    let total = 0;
    for (const s of [this.home, this.away])
      for (const l of s.floor)
        total += l.risk;
    let roll = rng.next() / seconds;
    if (roll >= total)
      return;
    for (const s of [this.home, this.away]) {
      for (const l of s.floor) {
        roll -= l.risk;
        if (roll >= 0)
          continue;
        const injury = rollInjury(rng, s.team, l.p, { knocks: true, useStaff: this.useStaff, existing: l.condition?.injury, medical: s.rooms.medical });
        if (injury.severity === 'knock') {
          const [lo, hi] = INJURY_TUNING.knockMinutes;
          l.backAt = this.elapsed + 60 * rng.int(lo, hi);
        }
        else {
          l.out = true;
        }
        this.injuries.push({ ...injury, period: this.period, clock: this.clock });
        this.record(s, 'injury', l);
        this.setLineup(s);
        return;
      }
    }
  }
  stoppage(pinned) {
    if (this.clock <= 0)
      return;
    this.whistle = true;
    const marks = this.rules.mediaTimeoutsAt;
    if (this.nextMedia < marks.length && this.clock < marks[this.nextMedia]) {
      while (this.nextMedia < marks.length && this.clock < marks[this.nextMedia])
        this.nextMedia++;
      this.pause = 'media';
      this.rest(TUNING.mediaTimeoutRest);
    }
    this.setLineup(this.home, pinned);
    this.setLineup(this.away, pinned);
  }
  /** How much the coach wants this player on the floor right now. */
  wanted(s, l) {
    const lead = s.box.score - this.other(s).box.score;
    const last = this.period >= this.rules.periods;
    const c = this.clock;
    const clutch = last && c < 240 && Math.abs(lead) <= 10;
    const o = s.orders;
    let score = l.value
      + TUNING.orders.time[(o.time?.[l.p.id] ?? 0) + 2]
      + (this.elapsed === 0 && o.starters?.includes(l.p.id) ? 100 : 0)
      + (l.onFloor ? TUNING.stayOnFloor : 0)
      - TUNING.energyWeight * (1 + TUNING.orders.depth * (o.depth ?? 0)) * (clutch ? 0.35 : 1) * (1 - l.energy);
    // Foul trouble: sit a player who is ahead of a sensible foul pace.
    if (!clutch) {
      const caution = 1 + TUNING.orders.caution * (o.foulCaution ?? 0);
      const left = this.rules.foulLimit - l.line.pf;
      const total = this.rules.periods * this.rules.periodSeconds;
      const gone = (this.period - 1) * this.rules.periodSeconds + (this.rules.periodSeconds - c);
      const share = clamp(gone / total, 0, 1);
      if (left === 1 && share < 0.85)
        score -= 2.5 * caution;
      else if (left === 2 && share < 0.6)
        score -= 1.8 * caution;
      else if (left === 3 && share < 0.5)
        score -= 1.2 * caution;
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
  setLineup(s, pinned) {
    const starting = this.elapsed === 0 && s.orders.starters;
    const asked = s.five ?? (starting || null);
    const pool = [];
    for (const l of s.roster) {
      if (l.out || l.line.pf >= this.rules.foulLimit || l.backAt > this.elapsed)
        continue;
      pool.push({ l, w: l === pinned ? 1e6 : s.five?.includes(l.p.id) ? 1000 + (l.onFloor ? 1 : 0) : this.wanted(s, l) });
    }
    // With almost nobody left, a player with a knock comes back early.
    if (pool.length < 5) {
      for (const l of s.roster) {
        if (!l.out && l.line.pf < this.rules.foulLimit && l.backAt > this.elapsed)
          pool.push({ l, w: -10 });
      }
    }
    // If everyone is gone, the game still has to finish: those who fouled out come back.
    if (!pool.length)
      for (const l of s.roster) if (!l.out) pool.push({ l, w: -20 });
    pool.sort((a, b) => b.w - a.w);
    const five = [];
    let guards = 0, bigs = 0;
    for (const { l } of pool) {
      if (five.length === 5)
        break;
      // Where the coach wants him counts as his position.
      const open = 5 - five.length, pos = (this.spots && s.orders.spots?.[l.p.id]) || l.p.position;
      // The coach's starters, or the five he sends on, play whatever shape they make.
      if (asked?.includes(l.p.id)) {
        five.push(l);
        if (pos <= 2) guards++;
        if (pos >= 4) bigs++;
        continue;
      }
      // Somebody who can play the wing doesn't make the team too small or too big.
      const wing = this.spots && (guards === 3 || bigs === 3) && pos !== 3 && comfortNow(l)[2] >= SPOTS.ready, guard = pos <= 2 && !(wing && guards === 3), big = pos >= 4 && !(wing && bigs === 3);
      const needGuards = Math.max(0, 2 - guards - (guard ? 1 : 0));
      const needBigs = Math.max(0, 1 - bigs - (big ? 1 : 0));
      if (needGuards + needBigs > open - 1)
        continue;
      if ((guard && guards === 3) || (big && bigs === 3))
        continue;
      five.push(l);
      if (guard)
        guards++;
      if (big)
        bigs++;
    }
    // Foul-outs can make the shape impossible; then anyone eligible plays.
    for (const { l } of pool) {
      if (five.length === 5)
        break;
      if (!five.includes(l))
        five.push(l);
    }
    for (const l of s.floor)
      l.onFloor = false;
    for (const l of five)
      l.onFloor = true;
    five.sort((a, b) => a.p.position - b.p.position || a.p.heightInches - b.p.heightInches);
    s.floor = this.spots && five.length === 5 ? this.placeFive(s, five) : five;
    // Someone who can't come back hands his place to whoever replaced him.
    if (s.five) {
      const gone = (id) => { const l = s.roster.find((x) => x.p.id === id); return l.out || l.line.pf >= this.rules.foulLimit; };
      if (s.five.some(gone)) {
        const spare = five.filter((l) => l !== pinned && !s.five.includes(l.p.id));
        s.five = s.five.map((id) => (gone(id) && spare.length ? spare.shift().p.id : id));
      }
    }
    this.fit(s);
  }
  /** Sends five players to the positions that cost the least, after any the coach has chosen. */
  placeFive(s, five) {
    const pins = s.orders.spots ?? {}, key = five.map((l) => `${l.p.id}${pins[l.p.id] ?? ''}`).join();
    const known = (s.placed ??= new Map()); if (!s.orders.spots && five.every((l, k) => l.p.position === k + 1)) { five.forEach((l, k) => playAt(l, k + 1)); return five; }
    if (!known.has(key)) known.set(key, bestSpots(five.map((l) => { comfortNow(l); return l.cost.map((c, k) => c + (pins[l.p.id] ? (pins[l.p.id] === k + 1 ? -50 : 50) : 0)); })));
    const list = known.get(key).map((i) => five[i]); list.forEach((l, k) => playAt(l, k + 1)); return list;
  }
  fit(s) {
    const traits = lineupTraits(s.floor);
    s.offenseFit = offenseFit(traits, s.offense);
    s.defenseFit = defenseFit(traits, s.defense);
    if (this.skills) {
      const c = chemistry(s.floor, this.roles);
      s.offenseFit += c.offense + suitFit(s.floor, s.offense);
      s.defenseFit += c.defense + suitFit(s.floor, s.defense);
    }
    if (this.tactics) this.setDials();
  }
  record(s, kind, who, other) {
    if (!this.events)
      return;
    const e = {
      period: this.period, clock: this.clock, side: s.side, kind, playerId: who?.p.id,
      score: [this.home.box.score, this.away.box.score],
    };
    if (other)
      e.otherId = other.p.id;
    this.events.push(e);
  }
}
/** Plays one game. The same teams, options and seed always give the same result. */
function simulateGame(home, away, opts) {
  return new Game(home, away, opts).play();
}
