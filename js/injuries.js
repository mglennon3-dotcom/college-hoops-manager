"use strict";
/* Injuries, recovery, playing hurt and the trainer's advice. */

/**
 * Rates follow NCAA injury surveillance for men's basketball: 8.9 time-loss injuries per 1,000
 * player-games (2004-05 to 2013-14), practices at about half the game rate, and roughly a
 * quarter of injuries costing 10 days or more. Sources are in docs/features.md.
 */
const INJURY_TUNING = {
  /** New time-loss injuries per second on the floor. Flare-ups bring the total to about 8.9 per 1,000 player-games. */
  perSecond: 0.0075 / (21 * 60),
  /** Knocks that cost minutes, not games, for every time-loss injury. */
  knocksPerInjury: 0.6,
  /** Per player per day between games: about 4.3 per 1,000 practices, 0.6 practices a day. */
  practicePerDay: 0.0043 * 0.6,
  /** Effect of one deviation. */
  durability: 0.25,
  prevention: 0.08,
  rehab: 0.07,
  /** Chance that an injury is misjudged and takes longer, for an average trainer. */
  setback: 0.15,
  diagnosis: 0.3,
  severity: { minor: 0.76, moderate: 0.145, serious: 0.065, season: 0.03 },
  /** Days out. A season-ending injury outlasts any season. */
  days: { knock: [0, 0], minor: [1, 7], moderate: [8, 20], serious: [21, 60], season: [200, 300] },
  /** Rating points lost while playing hurt, before healing eases it. */
  penalty: { knock: 0, minor: 5, moderate: 11, serious: 0, season: 0 },
  /** How much likelier another injury is while playing hurt, and while an old one lingers. */
  hurtRisk: 3,
  lingerRisk: 2.2,
  lingerPenalty: 2,
  /** Chance that a flare-up is a step worse than the original. */
  worsens: 0.35,
  /** Extra days of recovery for each game played hurt. */
  slowedRecovery: 1,
  /** From this day, tournament time, coaches take bigger risks. */
  urgentDay: 125,
  badAdvice: 0.2,
  /** Minutes on the bench for a knock. */
  knockMinutes: [3, 10],
  /** A team always dresses at least this many, playing its least hurt if it must. */
  fewestAvailable: 8,
};
const SEVERITIES = Object.entries(INJURY_TUNING.severity)
  .map(([severity, weight]) => ({ severity, weight }));
const KINDS = {
  knock: [
    { name: 'bruised thigh', weight: 3 }, { name: 'rolled ankle', weight: 4 }, { name: 'jammed finger', weight: 2 },
    { name: 'cut', weight: 1 }, { name: 'cramps', weight: 2 },
  ],
  minor: [
    { name: 'ankle sprain', weight: 6, lingers: true }, { name: 'bruised knee', weight: 2 }, { name: 'finger sprain', weight: 2 },
    { name: 'back spasms', weight: 1.5, lingers: true }, { name: 'groin strain', weight: 1.5, lingers: true },
  ],
  moderate: [
    { name: 'ankle sprain', weight: 4, lingers: true }, { name: 'concussion', weight: 3, noEarlyReturn: true },
    { name: 'hamstring strain', weight: 2, lingers: true }, { name: 'knee sprain', weight: 2, lingers: true }, { name: 'hip strain', weight: 1 },
  ],
  serious: [
    { name: 'high ankle sprain', weight: 3, lingers: true }, { name: 'broken hand', weight: 2 }, { name: 'knee sprain', weight: 2, lingers: true },
    { name: 'stress fracture in the foot', weight: 2, lingers: true }, { name: 'shoulder injury', weight: 1 },
  ],
  season: [
    { name: 'torn knee ligament', weight: 5 }, { name: 'broken leg', weight: 1 }, { name: 'torn Achilles', weight: 1 }, { name: 'broken foot', weight: 2 },
  ],
};
const WORSE = {
  knock: 'minor', minor: 'moderate', moderate: 'serious', serious: 'serious', season: 'season',
};
/** How likely a player is to get hurt compared with an average one. `weight` is his school's weight room rating. */
function injuryRisk(player, staff, weight = 50) {
  const trainer = staff ? dev(staff.trainer.ratings.prevention) : 0;
  return exp(-INJURY_TUNING.durability * dev(player.ratings.durability) - INJURY_TUNING.prevention * trainer - FACILITY_TUNING.injuryRisk * dev(weight));
}
function pickWeighted(rng, items) {
  let roll = rng.next() * items.reduce((s, x) => s + x.weight, 0);
  for (const x of items) {
    roll -= x.weight;
    if (roll < 0)
      return x;
  }
  return items[0];
}
/**
 * Rolls an injury. `knocks` allows ones that only cost minutes. `existing` is what the player
 * was already carrying, and `medical` the medical center's rating: then the same problem flares up, often worse than before.
 */
function rollInjury(rng, team, player, { knocks, useStaff, existing, medical = 50 }) {
  const t = INJURY_TUNING;
  let severity;
  if (existing) {
    severity = rng.chance(t.worsens) ? WORSE[existing.severity] : existing.severity;
  }
  else if (knocks && rng.chance(t.knocksPerInjury / (1 + t.knocksPerInjury))) {
    severity = 'knock';
  }
  else {
    severity = pickWeighted(rng, SEVERITIES).severity;
  }
  const kind = (existing && KINDS[severity].find((k) => k.name === existing.kind)) || pickWeighted(rng, KINDS[severity]);
  const [lo, hi] = t.days[severity];
  let days = rng.int(lo, hi);
  const rehab = useStaff ? dev(team.staff.trainer.ratings.rehab) : 0;
  const diagnosis = useStaff ? dev(team.staff.trainer.ratings.diagnosis) : 0;
  const setback = rng.chance(t.setback * exp(-t.diagnosis * diagnosis - FACILITY_TUNING.setback * dev(medical)));
  const stretch = rng.range(1.3, 1.8);
  const lingerDays = kind.lingers ? rng.int(7, 28) : 0;
  const healing = clamp(1 - t.rehab * rehab - FACILITY_TUNING.recovery * dev(medical), 0.5, 1.5);
  if (severity !== 'knock' && severity !== 'season')
    days = Math.max(1, Math.round(days * healing * (setback ? stretch : 1)));
  return {
    teamId: team.id, playerId: player.id, name: player.name, severity, kind: kind.name, days,
    playThrough: (severity === 'minor' || severity === 'moderate') && !kind.noEarlyReturn,
    penalty: t.penalty[severity],
    lingerDays: Math.round(lingerDays * healing),
  };
}
/** What a sensible staff does: risks him only when he is still clearly better than his replacement. */
const cautiousCoach = (team, player, status, day) => {
  if (status.lingering)
    return true;
  if (status.injury.severity === 'moderate' && day < INJURY_TUNING.urgentDay)
    return false;
  const others = team.players.filter((p) => p !== player && Math.abs(p.position - player.position) <= 1)
    .map((p) => p.overall).sort((a, b) => b - a);
  return player.overall - status.penalty > (others[2] ?? 0) + 2;
};
/**
 * The trainer's advice on a player who could go. An average trainer gives the wrong call about
 * one time in five; a good diagnosis rating makes that rarer and the risk estimate closer.
 */
function trainerAdvice(team, player, status, day) {
  const rng = new Rng(`advice|${player.id}|${status.injury.kind}|${day}`);
  const skill = dev(team.staff.trainer.ratings.diagnosis);
  const right = cautiousCoach(team, player, status, day);
  const wrong = rng.chance(INJURY_TUNING.badAdvice * exp(-0.5 * skill));
  const truth = INJURY_TUNING.perSecond * 25 * 60 * status.risk * injuryRisk(player, team.staff);
  return { play: wrong ? !right : right, risk: truth * exp(rng.normal(0, 0.35 * exp(-0.4 * skill))) };
}
/** What computer-run teams do. */
const followTrainer = (team, player, status, day) => trainerAdvice(team, player, status, day).play;
/** Who is hurt over a season. Days are counted from the first day of the season. */
class HealthReport {
  constructor(cases = new Map()) {
    this.cases = new Map([...cases].map(([id, c]) => [id, { ...c }]));
  }
  add(injury, day) {
    if (injury.days > 0)
      this.cases.set(injury.playerId, { injury, since: day, backOn: day + injury.days });
  }
  status(playerId, day) {
    const c = this.cases.get(playerId);
    if (!c || day >= c.backOn + c.injury.lingerDays)
      return null;
    const t = INJURY_TUNING;
    if (day >= c.backOn) {
      return {
        injury: c.injury, canPlay: true, lingering: true, daysLeft: 0,
        penalty: t.lingerPenalty, risk: t.lingerRisk,
      };
    }
    const daysLeft = c.backOn - day;
    // A moderate injury has to be at least half healed first.
    const healed = (day - c.since) / (c.backOn - c.since);
    return {
      injury: c.injury, lingering: false, daysLeft,
      canPlay: c.injury.playThrough && (c.injury.severity === 'minor' || healed >= 0.5),
      penalty: Math.max(2, Math.round(c.injury.penalty * (1 - 0.5 * healed))),
      risk: t.hurtRisk,
    };
  }
  /** Who sits and who plays at less than full strength. Playing hurt slows recovery. */
  availability(team, day, playHurt) {
    const conditions = new Map();
    const sitting = [];
    for (const p of team.players) {
      const status = this.status(p.id, day);
      if (!status)
        continue;
      if (status.canPlay && playHurt(team, p, status, day)) {
        conditions.set(p.id, { injury: status.injury, penalty: status.penalty, risk: status.risk });
        if (!status.lingering)
          this.cases.get(p.id).backOn += INJURY_TUNING.slowedRecovery;
      }
      else {
        sitting.push({ id: p.id, daysLeft: status.daysLeft });
      }
    }
    sitting.sort((a, b) => b.daysLeft - a.daysLeft);
    const most = Math.max(0, team.players.length - INJURY_TUNING.fewestAvailable);
    return { out: new Set(sitting.slice(0, most).map((s) => s.id)), conditions };
  }
  /** Practice injuries in the days before a game. */
  practice(rng, team, from, to, useStaff, rooms = {}) {
    const found = [];
    const days = Math.min(to - from, 14);
    for (const p of team.players) {
      const status = this.status(p.id, from);
      if (status && !status.lingering)
        continue;
      const risk = injuryRisk(p, useStaff ? team.staff : null, rooms.weight) * (status?.risk ?? 1);
      if (!rng.chance(INJURY_TUNING.practicePerDay * days * risk))
        continue;
      const injury = rollInjury(rng, team, p, { knocks: false, useStaff, existing: status?.injury, medical: rooms.medical });
      this.add(injury, from + rng.int(0, Math.max(0, days - 1)));
      found.push(injury);
    }
    return found;
  }
}
/**
 * The injuries a team might be carrying on an ordinary midseason day, for a single game outside
 * a season. Built by running the days before it, so it follows the same rates.
 */
function midseasonReport(team, seed) {
  const rng = new Rng(`report|${seed}|${team.id}`);
  const report = new HealthReport();
  // Game injuries happen at about the practice rate per day, so double the exposure.
  for (let day = -45; day < 0; day += 3) {
    for (let i = 0; i < 2; i++)
      report.practice(rng, team, day, day + 3, true);
  }
  return report;
}
