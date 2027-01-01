"use strict";
/* Offensive and defensive packages, matchups and lineup fit. */

const OFFENSE_TRAITS = ['spacing', 'bigSpacing', 'post', 'drive', 'finishing', 'playmaking', 'passing'];
const DEFENSE_TRAITS = ['perimeter', 'interior', 'rimProtection', 'steals', 'defRebounding', 'bigsOnPerimeter', 'guardsInside'];
const OFFENSE_BASE = { seconds: 0, threes: 0, rim: 0, turnovers: 0, offReb: 0, assists: 1, foulsDrawn: 1, fastBreaks: 1, energy: 1, stars: 1, balance: 0 };
const DEFENSE_BASE = { seconds: 0, turnovers: 0, threes: 0, rimMakes: 0, threeMakes: 0, offReb: 0, fouls: 1, fastBreaks: 1, energy: 1, balance: 0 };
const OFFENSES = {
  motion: {
    ...OFFENSE_BASE, energy: 1.03, name: 'Motion', idea: 'Passing and cutting, shots spread around',
    seconds: 0.4, turnovers: 0.02, assists: 1.08, stars: 0.7,
    suits: ['floorGeneral', 'threeAndD', 'pointForward'],
    fit: { passing: 0.5, finishing: 0.25, spacing: 0.25 },
    goodAgainst: ['man', 'zone23'], badAgainst: ['switch'], popularity: 0.18, balance: 0.016,
  },
  pickAndRoll: {
    ...OFFENSE_BASE, name: 'Pick-and-Roll', idea: 'Guard and big make the play',
    rim: 0.1, turnovers: 0.03, stars: 1.2,
    suits: ['floorGeneral', 'scoringGuard', 'rimProtector'],
    fit: { playmaking: 0.5, post: 0.3, drive: 0.2 },
    goodAgainst: ['man', 'zone131'], badAgainst: ['switch'], popularity: 0.2, balance: 0.007,
  },
  fiveOut: {
    ...OFFENSE_BASE, name: 'Five-Out', idea: 'Everyone spaces the floor',
    seconds: -0.3, threes: 0.36, rim: 0.15, offReb: -0.12,
    suits: ['sharpshooter', 'stretchFour', 'stretchBig'],
    fit: { spacing: 0.5, bigSpacing: 0.5 },
    goodAgainst: ['packLine', 'zone23'], badAgainst: ['switch'], popularity: 0.05, balance: 0.014,
  },
  postUp: {
    ...OFFENSE_BASE, energy: 0.96, name: 'Post-Up', idea: 'Play through the block',
    seconds: 0.6, threes: -0.28, rim: 0.3, turnovers: 0.05, offReb: 0.08, foulsDrawn: 1.12,
    suits: ['postScorer', 'bruiser'],
    fit: { post: 0.8, passing: 0.2 },
    goodAgainst: ['switch', 'zone131'], badAgainst: ['packLine', 'zone23'], popularity: 0, balance: -0.039,
  },
  dribbleDrive: {
    ...OFFENSE_BASE, name: 'Dribble Drive', idea: 'Attack gaps, kick out',
    seconds: -0.4, threes: 0.1, rim: 0.35, turnovers: 0.06, assists: 0.92, foulsDrawn: 1.08, stars: 1.1,
    suits: ['slasher', 'scoringGuard', 'sharpshooter'],
    fit: { drive: 0.7, spacing: 0.3 },
    goodAgainst: ['man', 'switch'], badAgainst: ['packLine', 'zone23'], popularity: 0.08, balance: -0.028,
  },
  backdoor: {
    ...OFFENSE_BASE, energy: 0.94, name: 'Backdoor Offense', idea: 'Slow and patient, cuts through a passing big',
    seconds: 1.3, threes: 0.1, rim: 0.1, turnovers: -0.1, offReb: -0.1, assists: 1.12, stars: 0.75,
    suits: ['floorGeneral', 'pointForward', 'sharpshooter', 'stretchBig'],
    fit: { passing: 0.5, bigSpacing: 0.3, spacing: 0.2 },
    goodAgainst: ['man', 'press122'], badAgainst: ['packLine', 'zone23'], popularity: -0.05, balance: -0.007,
  },
  runAndGun: {
    ...OFFENSE_BASE, name: 'Run-and-Gun', idea: 'Early shots, high pace',
    seconds: -1.4, threes: 0.08, turnovers: 0.08, fastBreaks: 1.5, energy: 1.15,
    suits: ['slasher', 'shotCreator', 'pest'],
    fit: { finishing: 0.4, drive: 0.4, spacing: 0.2 },
    goodAgainst: ['press221', 'zone131'], badAgainst: ['press122'], popularity: 0.02, balance: 0.024,
  },
};
const DEFENSES = {
  man: {
    ...DEFENSE_BASE, name: 'Man-to-Man', idea: 'Balanced',
    suits: ['twoWay', 'threeAndD'],
    fit: { perimeter: 0.6, interior: 0.4 }, popularity: 0.38, balance: 0.014,
  },
  packLine: {
    ...DEFENSE_BASE, energy: 0.97, name: 'Pack Line', idea: 'Protect the paint, allow threes',
    turnovers: -0.1, threes: 0.25, rimMakes: -0.1, threeMakes: 0.04, offReb: -0.08, fouls: 0.95,
    suits: ['rimProtector', 'bruiser', 'glassCleaner'],
    fit: { interior: 0.5, rimProtection: 0.3, defRebounding: 0.2 }, popularity: 0.25, balance: -0.006,
  },
  zone23: {
    ...DEFENSE_BASE, name: '2-3 Zone', idea: 'Hide weak defenders, weaker on the glass',
    seconds: 0.5, threes: 0.3, rimMakes: -0.08, threeMakes: 0.05, offReb: 0.12, fouls: 0.85, energy: 0.9,
    suits: ['rimProtector', 'sharpshooter'],
    fit: { rimProtection: 0.5, interior: 0.3, steals: 0.2 }, popularity: 0.1, balance: 0.004,
  },
  zone131: {
    ...DEFENSE_BASE, energy: 1.05, name: '1-3-1 Zone', idea: 'Trap for turnovers, give up corner threes and the glass',
    turnovers: 0.15, threes: 0.25, threeMakes: 0.05, offReb: 0.15, fouls: 0.95,
    suits: ['pest', 'threeAndD', 'pointForward'],
    fit: { steals: 0.6, perimeter: 0.2, rimProtection: 0.2 }, popularity: -0.1, balance: -0,
  },
  switch: {
    ...DEFENSE_BASE, name: 'Switch Everything', idea: 'Needs versatile size',
    threes: -0.15, rimMakes: 0.05, threeMakes: -0.05, offReb: 0.05,
    suits: ['twoWay', 'threeAndD', 'pointForward'],
    fit: { bigsOnPerimeter: 0.5, guardsInside: 0.5 }, popularity: 0.08, balance: -0.027,
  },
  press122: {
    ...DEFENSE_BASE, name: '1-2-2 Press', idea: 'The safer press: burns shot clock',
    seconds: 0.9, turnovers: 0.05, rimMakes: 0.02, energy: 1.1,
    suits: ['pest', 'threeAndD'],
    fit: { perimeter: 0.6, steals: 0.4 }, popularity: -0.1, balance: -0.046,
  },
  press221: {
    ...DEFENSE_BASE, name: '2-2-1 Press', idea: 'Traps for more turnovers, easy baskets when broken',
    seconds: -0.8, turnovers: 0.2, rimMakes: 0.1, fouls: 1.08, fastBreaks: 1.3, energy: 1.18,
    suits: ['pest', 'twoWay', 'rimProtector'],
    fit: { steals: 0.6, rimProtection: 0.4 }, popularity: -0.08, balance: -0.042,
  },
};
const OFFENSE_IDS = Object.keys(OFFENSES);
const DEFENSE_IDS = Object.keys(DEFENSES);
/** What the engine runs when packages are switched off. */
const PLAIN_OFFENSE = { ...OFFENSE_BASE, name: 'None', idea: '', fit: {}, goodAgainst: [], badAgainst: [], popularity: 0 };
const PLAIN_DEFENSE = { ...DEFENSE_BASE, name: 'None', idea: '', fit: {}, popularity: 0 };
/** 1 when the offense has the better matchup, -1 when the defense does, 0 when even. */
function matchup(offense, defense) {
  const o = OFFENSES[offense];
  return o.goodAgainst.includes(defense) ? 1 : o.badAgainst.includes(defense) ? -1 : 0;
}
/** What versatility adds to guarding other positions; nothing in games that don't use the rating. */
const switching = (s, usual) => (s.versatility == null ? 0 : 0.3 * (s.versatility + usual));
/** `five` must be in position order, ratings in deviations. */
function lineupTraits(five) {
  const mean = (list, f) => list.length ? list.reduce((sum, s) => sum + f(s), 0) / list.length : 0;
  const guards = five.slice(0, 2), wings = five.slice(0, 3), bigs = five.slice(-2);
  // Constants remove what is normal for those positions (see SHAPE in league.js).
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
    bigsOnPerimeter: mean(bigs, (s) => s.perimeterD + switching(s, 0.18)) + 0.37,
    guardsInside: mean(guards, (s) => s.interiorD + switching(s, 0.05)) + 0.57,
  };
}
/**
 * How well a lineup suits a package compared with what else it could run. Judged against the
 * lineup's own average, so a talented team does not "fit" everything.
 */
function fit(traits, weights, all) {
  let own = 0;
  for (const k of all)
    own += traits[k] / all.length;
  let sum = 0;
  let any = false;
  for (const k of all) {
    const w = weights[k];
    if (w) {
      sum += w * (traits[k] - own);
      any = true;
    }
  }
  return any ? sum : 0;
}
const offenseFit = (t, p) => fit(t, p.fit, OFFENSE_TRAITS);
const defenseFit = (t, p) => fit(t, p.fit, DEFENSE_TRAITS);
const toSkills = (p) => {
  const d = (r) => (r - 50) / 10;
  const r = p.ratings;
  return {
    rim: d(r.rim), mid: d(r.mid), three: d(r.three), handle: d(r.handle), pass: d(r.pass),
    perimeterD: d(r.perimeterD), interiorD: d(r.interiorD), block: d(r.block), steal: d(r.steal), defReb: d(r.defReb),
    versatility: r.versatility === undefined ? null : d(r.versatility), archetype: p.archetype,
  };
};
/** Skills of the best player at each position, a fair stand-in for who will start. */
function startingSkills(players) {
  return [1, 2, 3, 4, 5].flatMap((pos) => {
    const best = players.filter((p) => p.position === pos).sort((a, b) => b.overall - a.overall)[0];
    return best ? [toSkills(best)] : [];
  });
}
/** How five players suit an offense or a defense: their skills, and having the archetypes it's made for. */
function packageFits(five) {
  const t = lineupTraits(five);
  return { offense: (id) => offenseFit(t, OFFENSES[id]) + suitFit(five, OFFENSES[id]), defense: (id) => defenseFit(t, DEFENSES[id]) + suitFit(five, DEFENSES[id]) };
}
/** Packages in the order they suit a roster, best first. */
function rankPackages(team) {
  const f = packageFits(startingSkills(team.players));
  return {
    offense: [...OFFENSE_IDS].sort((a, b) => f.offense(b) - f.offense(a)),
    defense: [...DEFENSE_IDS].sort((a, b) => f.defense(b) - f.defense(a)),
  };
}
/** What a coach would install: mostly roster fit, partly habit. `noise` is called once per package. */
function choosePackages(players, noise) {
  const f = packageFits(startingSkills(players));
  const best = (ids, score) => {
    let pick = ids[0];
    let top = -Infinity;
    for (const id of ids) {
      const s = score(id) + noise();
      if (s > top) {
        top = s;
        pick = id;
      }
    }
    return pick;
  };
  return {
    offense: best(OFFENSE_IDS, (id) => f.offense(id) + OFFENSES[id].popularity),
    defense: best(DEFENSE_IDS, (id) => f.defense(id) + DEFENSES[id].popularity),
  };
}
