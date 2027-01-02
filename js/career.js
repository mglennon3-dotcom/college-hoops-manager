"use strict";
/* A coach's career: choosing a program, orders for the team, moving through the season, and saves.
   No page access here, so tools/test can play whole careers.

   A career is plain data: {v, id, engine, coach, teamId, startYear, league, season (see Season), orders, packages,
   training (player id -> what he works on, see FOCUS), learning (player id -> a position he's practicing), tutors (ids with a tutor), redshirts (ids sitting out this
   season), inbox (messages, newest first: {id, year, day, kind, title, read, ...}),
   moods and promises (js/talks.js), plan (how to fill open spots: staff, freshmen or transfers), spring (the weeks after
   the season: {stage, list, report}),
   money (js/money.js and js/boosters.js),
   recruiting (js/recruiting.js), standing (js/character.js),
   market and alums (js/hiring.js), moves (js/realign.js),
   captain (a player id, or null for the staff's pick), decisions (player id -> {since, play}), stopForInjuries, news, history,
   book (js/history.js), past (js/stories.js), job and tree (js/jobs.js), filed (the last season written into the history)}. While you coach a game it also has
   live: {game, calls}, the game's id and every call made so far. The league is stored rather than
   rebuilt, so a later version of the game can change how leagues are made without touching old careers. */
const SAVE_VERSION = 21;
/** MIGRATIONS[n] turns a version n save into version n + 1. Add one whenever the shape of a career changes. */
const MIGRATIONS = {
  // Arenas and fan interest.
  1: c => {
    addArenas(c.league);
    c.season.crowds = {}; c.season.interest = Object.fromEntries(c.league.teams.map(t => [t.id, t.arena.support]));
    return { ...c, v: 2 };
  },
  // Weight rooms and medical centers.
  2: c => { addFacilities(c.league); return { ...c, v: 3 }; },
  // Leadership, momentum and clutch. A season already under way has no surprise in it.
  3: c => { addClutch(addLeadership(c.league)); c.season.swing = {}; c.season.momentum = {}; return { ...c, v: 4, captain: null }; },
  // Archetypes and the newer ratings. Players keep the ratings they had.
  4: c => { addSkills(c.league); return { ...c, v: 5 }; },
  // Growth, stars and practice facilities. Players keep their years and ratings.
  5: c => {
    for (const t of c.league.teams) t.facilities.practice ??= Math.round((t.facilities.weight + t.facilities.medical) / 2);
    addGrowth(c.league, false);
    return { ...c, v: 6, training: {}, redshirts: [], inbox: [] };
  },
  // What players care about, moods, promises and the spring.
  6: c => {
    addCares(c.league);
    planAhead(c.league.seed, c.league.teams.flatMap(t => t.players.filter(p => p.year === 1)));
    return { ...c, v: 7, moods: {}, promises: [], plan: "staff", spring: null };
  },
  // Finances and boosters. The books start from the games already played.
  7: c => {
    startMoney(c);
    const by = new Map(careerTeam(c).players.map(p => [p.id, p]));
    for (const x of c.spring?.list ?? []) {
      const p = by.get(x.id);
      Object.assign(x, { ask: p ? nilAsk(c, p) : 0 });
      if (x.pitch === "nil" && x.worked) x.deal = x.price; else if (p) x.price = nilPrice(p, x.projection);
    }
    return { ...c, v: 8 };
  },
  // The map, rivalries and recruiting. A class is found from today on; after the season, whoever is left decides in the spring.
  8: c => {
    addRivalries(addPlaces(c.league)); c.money.year.scouting = 0;
    const over = c.season.done, moved = c.spring?.stage === "done", list = moved ? [] : makeClass(c.league, c.id, c.startYear + 1, c.season.day);
    if (over) for (const r of list) r.day = SPRING_DAY;
    c.recruiting = freshRecruiting(list);
    if (c.plan === "staff") c.plan = "best";
    c.standing = freshStanding();
    if (moved) openSummer(c); else if (!over) welcomeClass(c);
    return { ...c, v: 9 };
  },
  // Stories, who recruits listen to, and what they hear about you.
  9: c => {
    c.standing ??= freshStanding();
    for (const list of [c.recruiting.class, c.recruiting.next]) if (list?.length && !list[0].story) addStories(c.league, list, `${c.id}|late|${c.startYear}`);
    return { ...c, v: 10 };
  },
  // Contracts, and people looking for work. What each coach knows and does stays the same.
  10: c => { startContracts(c); return { ...c, v: 11 }; },
  // Conferences that reshuffle now and then.
  11: c => { startRealign(c.league, c.startYear); return { ...c, v: 12, moves: null }; },
  // Wingspans, and comfort at every position. Games already played are shown without them.
  12: c => {
    for (const p of [...c.league.teams.flatMap(t => t.players), ...Object.values(c.season.gone ?? {}), ...(c.recruiting.class ?? []), ...(c.recruiting.next ?? [])]) addFrame(c.league.seed, p);
    return { ...c, v: 13, learning: {} };
  },
  // The record book.
  13: c => { startBook(c); return { ...c, v: 14 }; },
  // More awards, and recruits who notice them.
  14: c => { fillBook(c); return { ...c, v: 15 }; },
  // Academics. A season past the grades has nobody failing.
  15: c => {
    addAcademics(c.league); for (const p of [...Object.values(c.season.gone ?? {}), ...(c.recruiting.class ?? []), ...(c.recruiting.next ?? [])]) addGrades(c.league.seed, p);
    return { ...c, v: 16, tutors: [] };
  },
  // The pregame show, and visits for a game you pick. Both start with the next week.
  16: c => ({ ...c, v: 17, season: { ...c.season, show: null, shown: [] } }),
  // Your job. A season that's already over isn't judged.
  17: c => { c.league.coaches ??= {}; return { ...c, v: 18, job: { ...freshJob(careerTeam(c), c.history.at(-1)?.year ?? c.startYear), judged: c.spring ? c.startYear : null }, tree: [], filed: null }; },
  // November tournaments. A season under way goes on without them.
  18: c => ({ ...c, v: 19, season: { ...c.season, events: c.season.events ?? [], wishes: null } }),
  // Players who left and recruits who said no, to meet again.
  19: c => ({ ...c, v: 20, past: [] }),
  // How well teams know their offense and defense: what they've run all year. The staff adjusts your sliders until you touch them.
  20: c => {
    c.season.known = Object.fromEntries(c.league.teams.map(t => {
      const run = t.id === c.teamId ? c.packages : t.packages, r = c.season.records[t.id]; let known = usualKnown({ packages: run });
      for (let i = (r?.wins ?? 0) + (r?.losses ?? 0); i > 0; i--) known = learnPackages(t, run, known); return [t.id, known];
    }));
    return { ...c, v: 21, orders: { ...c.orders, auto: true } };
  },
};
const NEWS_KEPT = 60;

/* ---------- starting out ---------- */
/** Everything about the programs in a league, strongest first: {team, conference, strength, rank, confRank}. */
function programList(league) {
  const conf = new Map(league.conferences.map(c => [c.id, c]));
  const list = league.teams.map(team => ({ team, conference: conf.get(team.conferenceId), strength: rosterStrength(team) })).sort((a, b) => b.strength - a.strength);
  const seen = {};
  list.forEach((p, i) => { p.rank = i + 1; p.confRank = seen[p.conference.id] = (seen[p.conference.id] ?? 0) + 1; });
  return list;
}
/** Orders and packages to start with at a school: its own style. */
function freshOrders(team) {
  const step = v => clamp(Math.round(v), -2, 2), s = team.style;
  return { orders: { starters: [], time: {}, style: { pace: step(s.pace), threes: step(s.threes), crashBoards: step(s.crashBoards), pressure: step(s.pressure) }, stars: 0, depth: 0, foulCaution: 0, foulUpThree: null, auto: true }, packages: { ...team.packages } };
}
function newCareer({ id, coach, teamId, league, startYear = 2026 }) {
  const team = league.teams.find(t => t.id === teamId); league.coaches ??= {};
  startRealign(addRivalries(league), startYear);
  setEdges(league);
  const c = {
    v: SAVE_VERSION, id, engine: ENGINE_VERSION, coach, teamId, startYear, league, season: Season.start(league, `${id}|${startYear}`),
    ...freshOrders(team), captain: null, training: {}, learning: {}, tutors: [], redshirts: [], inbox: [], moods: {}, promises: [], plan: "best", spring: null, decisions: {}, stopForInjuries: true, news: [], history: [], book: freshBook(), past: [], job: freshJob(team, startYear), tree: [], filed: null,
  };
  startMoney(c); c.standing = freshStanding();
  startContracts(c);
  c.recruiting = freshRecruiting(makeClass(league, id, startYear + 1)); startChase(league, c.recruiting.class, teamId);
  welcomeClass(c); rumors(c);
  return c;
}
/** Checks a save from disk or a file and brings it up to date. Throws with a reason a player can read. */
function loadCareer(data) {
  if (!data || typeof data !== "object" || !data.league?.teams || !data.season?.records || !data.teamId) throw new Error("That file isn’t a save from The Program.");
  if (!(data.v <= SAVE_VERSION)) throw new Error("That save is from a newer version of the game. Refresh the page and try again.");
  while (data.v < SAVE_VERSION) data = MIGRATIONS[data.v](data);
  setEdges(data.league);
  return data;
}
/** What a team has learned of each offense and defense so far. */
const knownNow = (c, t) => c.season.known?.[t.id] ?? t.known;
const careerTeam = c => c.league.teams.find(t => t.id === c.teamId);

const captainOf = c => { const t = careerTeam(c); return t.players.some(p => p.id === c.captain) ? c.captain : usualCaptain(t); };

/* ---------- playing ---------- */
/** The Season that plays this career, wired to the coach's orders and decisions. */
function careerSeason(c, state = c.season) {
  const side = f => (f.home === c.teamId ? "home" : f.away === c.teamId ? "away" : null);
  return new Season(c.league, state, {
    plan: f => {
      const s = side(f); if (!s) return null;
      const { foulUpThree, ...orders } = structuredClone(c.orders);
      const old = seniorFive(c, f, orders.starters); if (old) { orders.starters = old; orders.spots = {}; }
      if (c.live?.game === f.id) orders.calls = structuredClone(c.live.calls);
      return { packages: { [s]: { ...c.packages } }, orders: { [s]: foulUpThree === null ? orders : { ...orders, foulUpThree } } };
    },
    heat: (a, b) => heatOf(c.league, a, b), show: (f, what) => showPull(c, f, SHOW[what]) * (what === 'crowd' && c.season.seniors?.game === f.id ? STORY.seniors.crowd : 1),
    spirit: t => (t.id === c.teamId ? teamSpirit(c) : 0),
    redshirts: t => (t.id === c.teamId ? c.redshirts : null),
    captain: t => (t.id === c.teamId ? captainOf(c) : usualCaptain(t)),
    heroes: (game, players) => { if (mine(c, game) && state === c.season) for (const p of players) heroNote(c, game, p); },
    playHurt: (team, p, status, day) => (team.id === c.teamId ? playsHurt(c, p, status, day) : followTrainer(team, p, status, day)),
  });
}
/**
 * Your next game, ready to coach: {game: a paused Game, run, side}. run.next() plays to the next stop, and
 * game.call(side, ...) gives orders there. The season itself isn't touched: put the calls in c.live, and when
 * the day is played it plays the very same game. Calls already in c.live are made again on the way, up to `stop`.
 */
function liveGame(c, stop = 1) {
  const f = nextGame(c), { state } = careerSeason(c);
  const copy = { ...c.season, cases: structuredClone(state.cases), lastDay: { ...state.lastDay } };
  const season = careerSeason(c, copy), record = season.prepare(f, { day: f.day, games: [], injuries: [] });
  const at = id => season.teams.get(id), game = new Game(at(f.home), at(f.away), { ...replayOptions(record), log: true, live: true }), run = game.run();
  do run.next(); while (game.stop < stop && !game.done);
  return { game, run, side: f.home === c.teamId ? "home" : "away", fixture: f, crowd: record.crowd, edge: record.edge };
}
/** Plays the days before your next game, so it's game day. */
function toGameDay(c) {
  openSeason(c);
  const season = careerSeason(c), day = nextGame(c)?.day;
  while (c.season.day < day) playCareerDay(c, season);
}
/** Word gets round when somebody takes over the end of a close game. */
function heroNote(c, game, line) {
  const us = careerTeam(c).players.some(p => p.id === line.playerId), won = (game.home === c.teamId) === (game.homeScore > game.awayScore);
  if (us !== won) return;  // only when his side won
  c.news.unshift({ day: game.day, text: `${line.name} took over late${us ? "" : " against you"}: ${line.late.pts} points at the end of a close game`, game: game.id, good: us, who: { id: line.playerId, name: line.name } });
}
/** Plays or sits a hurt player. Playing someone your trainer would sit costs you some of his trust, once per injury. */
function decideHurt(c, id, play) {
  const h = hurtList(c).find(x => x.player.id === id), since = c.season.cases[id].since, old = c.decisions[id]?.since === since ? c.decisions[id] : null;
  const against = play && h?.advice && !h.advice.play && !old?.against;
  if (against) changeMood(c, id, TALK.hurt);
  c.decisions[id] = { since, play, against: !!(old?.against || against) };
}
/** The coach's call on a hurt player, or the trainer's if he hasn't made one for this injury. */
function playsHurt(c, p, status, day) {
  const d = c.decisions[p.id], since = c.season.cases[p.id]?.since;
  return d && d.since === since ? d.play : trainerAdvice(careerTeam(c), p, status, day).play;
}
/** Your hurt players: {player, status, advice, plays, choice (true when you decided)}. */
function hurtList(c) {
  const team = careerTeam(c), day = nextGame(c)?.day ?? c.season.day, health = new HealthReport(new Map(Object.entries(c.season.cases)));
  return team.players.flatMap(player => {
    const status = health.status(player.id, day); if (!status) return [];
    const d = c.decisions[player.id];
    return [{ player, status, advice: status.canPlay ? trainerAdvice(team, player, status, day) : null,
      plays: status.canPlay && playsHurt(c, player, status, day), choice: !!d && d.since === c.season.cases[player.id].since }];
  });
}
const mine = (c, g) => g.home === c.teamId || g.away === c.teamId;
const nextGame = c => c.season.fixtures.find(f => mine(c, f)) ?? null;
const myGames = c => c.season.games.filter(g => mine(c, g));
/** Before the first day is played the calendar is empty; this fills it so you can see your schedule. */
function openSeason(c) {
  if (!c.season.ready) { careerSeason(c).setSchedule(buildSchedule(c.league, c.season.seed)); }
  openBooks(c);
}

const phaseOf = c => {
  const s = c.season, left = s.fixtures.filter(f => mine(c, f));
  return s.done ? "over" : s.selection ? "national" : s.standings ? "conferenceTournament" : left.some(f => f.kind === "nonconference") ? "nonconference" : "conference";
};
/** Where you can sim to right now: [id, label, what it does]. */
function simOptions(c) {
  const s = c.season, phase = phaseOf(c), list = [];
  if (phase === "over") return list;
  if (nextGame(c)) list.push(["coach", "Coach next game", "Live, from the bench"], ["game", "Sim next game", "Up to and including your next game"]);
  // With nothing of yours to play, the next milestone is the useful button.
  else list.push(s.selection ? ["end", "Sim to the end of the season", "Plays out every tournament"] : ["national", "Sim to the national tournament", "Stops when the brackets are out"], ["day", "Next day with games", "One day of everyone else’s games"]);
  list.push(["week", "Sim a week", "Seven days"], ["month", "Sim a month", "Thirty days"]);
  if (phase === "nonconference") list.push(["nonconference", "Sim non-conference", "Until your first conference game"]);
  if (phase === "conference" && nextGame(c)) list.push(["conference", "Sim conference play", "Until your regular season is over"]);
  if (!s.standings) list.push(["conferenceTournament", "Sim to conference tournament", "Stops before it starts"]);
  if (!nextGame(c)) return list;
  if (!s.selection) list.push(["national", "Sim to the national tournament", "Stops when the brackets are out"]);
  else list.push(["end", "Sim to the end of the season", "Plays out every tournament"]);
  return list;
}
/** Plays one day for a career and notes the news. Returns {games, hurt}: your results and new injuries. */
function playCareerDay(c, season) {
  const before = { standings: !!c.season.standings, selection: !!c.season.selection, done: c.season.done };
  if (c.season.day % 7 === 0 && !c.season.standings) chooseShow(c);
  const at = c.season.fixtures.some(f => f.day === c.season.day && f.home === c.teamId) ? rankIndex(c) : new Map();
  const today = season.playDay(), games = today.games.filter(g => mine(c, g));
  if (games.length) delete c.live;
  for (const g of games) bookGame(c, g);
  const grown = GROWTH.checks.includes(today.day) ? seasonGrowth(c.league, c.season, c.learning) : {};
  const note = (text, more = {}) => { c.news.unshift({ day: today.day, text, ...more }); c.news.length = Math.min(c.news.length, NEWS_KEPT); };
  const name = id => c.league.teams.find(t => t.id === id).school;
  const better = careerTeam(c).players.filter(p => grown[p.id] > 0), worse = careerTeam(c).players.filter(p => grown[p.id] < 0);
  const learned = Object.entries((GROWTH.checks.includes(today.day) && c.season.growth.at(-1).spots) || {}).flatMap(([id, x]) => { const p = roster(c).find(y => y.id === id); return p ? Object.entries(x).filter(([pos, n]) => n >= 2 || c.learning[id] === +pos).map(([pos]) => ({ id, name: p.name, pos: +pos, now: comfortAt(p, +pos) })) : []; });
  if (better.length || worse.length || learned.length) send(c, { kind: "progress", learned, title: today.day === GROWTH.checks[0] ? "Early-season progress" : "Late-season progress", changes: [...better, ...worse].map(p => ({ id: p.id, name: p.name, position: p.position, before: p.overall - grown[p.id], after: p.overall })) });
  for (const g of games) {
    const home = g.home === c.teamId, us = home ? g.homeScore : g.awayScore, them = home ? g.awayScore : g.homeScore, opp = name(home ? g.away : g.home);
    note(`${us > them ? "Beat" : "Lost to"} ${opp} ${us}–${them}${g.overtimes ? " in overtime" : ""}${g.round ? ` (${cupName(c, g.cup ?? g.event)}, ${g.round})` : ""}`, { game: g.id, good: us > them });
  }
  eventDay(c); afterShow(c, today.games); storyDay(c, today.day, today.games, at); visitDay(c, today.day, today.games);
  recruitingDay(c, today.day);
  const grades = schoolDay(c, today.day); jobTalk(c, today.day);
  if (c.season.day === 60) refreshMarket(c);
  for (const g of today.games) careerRivalry(c, g);
  const hurt = today.injuries.filter(i => i.teamId === c.teamId);
  for (const i of hurt) note(`${i.name} is hurt: ${i.kind}, ${i.severity === "season" ? "out for the season" : `about ${i.days} ${i.days === 1 ? "day" : "days"}`}${i.practice ? " (in practice)" : ""}`, { good: false });
  for (const cup of Object.values(c.season.cups)) {
    if (!cup.champion || cup.noted) continue;
    cup.noted = true;
    if (cup.champion === c.teamId) note(`You won the ${cup.name}!`, { good: true });
    else if (cup.kind !== "conferenceTournament" || cup.id === careerTeam(c).conferenceId) note(`${name(cup.champion)} won the ${cup.name}`);
  }
  if (!before.standings && c.season.standings) note(`You finished ${ordinal(c.season.standings[careerTeam(c).conferenceId].indexOf(c.teamId) + 1)} in the conference. The conference tournament is next`);
  if (!before.selection && c.season.selection) {
    const cup = myCup(c);
    note(cup ? `You’re in the ${cup.name} as a No. ${cup.field.find(e => e.teamId === c.teamId).seed} seed` : "No postseason tournament picked you", { good: !!cup });
  }
  if (!c.season.done && c.season.day % TALK.every === 0) { checkPlayers(c); boosterMoods(c); }
  if (c.season.done && !before.done) openSpring(c);
  return { games, hurt, grades };
}
const cupName = (c, id) => c.season.cups[id]?.name ?? c.season.events?.find(e => e.id === id)?.name ?? "Tournament";
/** The postseason tournament you're in, if any. */
const myCup = c => Object.values(c.season.cups).find(k => k.field?.some(e => e.teamId === c.teamId)) ?? null;
const ordinal = n => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/**
 * A step-by-step sim towards a target from simOptions. step() plays a day and returns null to carry on,
 * or why it stopped: {reason: "arrived" | "injury" | "grades" | "over", player, text}.
 */
function simulation(c, target) {
  openSeason(c);
  const season = careerSeason(c), s = c.season, from = s.day, left = kind => s.fixtures.some(f => f.kind === kind && mine(c, f));
  const arrived = result => ({
    game: () => result.games.length > 0, day: () => s.fixtures[0]?.day !== undefined && s.day > from && s.games.at(-1)?.day === s.day - 1,
    week: () => s.day >= from + 7, month: () => s.day >= from + 30,
    nonconference: () => !left("nonconference"), conference: () => !left("nonconference") && !left("conference"),
    conferenceTournament: () => !!s.standings, national: () => !!s.selection, end: () => false,
  }[target]());
  return {
    step() {
      if (s.done) return { reason: "over" };
      const result = playCareerDay(c, season);
      if (s.done) return { reason: "over" };
      // Only injuries that cost real time to someone you lean on are worth stopping for.
      const key = c.stopForInjuries && target !== "game" ? result.hurt.find(i => i.days >= 8 && isRegular(c, i.playerId)) : null;
      if (key) return { reason: "injury", player: key };
      if (c.stopForInjuries && target !== "game" && result.grades) return { reason: "grades", text: result.grades };
      if (arrived(result)) return { reason: "arrived" };
      // Nothing of yours is left to wait for.
      if (target === "game" && !nextGame(c) && s.selection) return { reason: "arrived" };
      return null;
    },
  };
}
const isRegular = (c, id) => [...careerTeam(c).players].sort((a, b) => b.overall - a.overall).slice(0, 8).some(p => p.id === id);

/** Writes this season into your history. */
function fileYear(c, books) {
  const r = c.season.records[c.teamId], conf = careerTeam(c).conferenceId, cup = myCup(c);
  c.history.unshift({
    year: c.startYear, teamId: c.teamId, conf: conf, wins: r.wins, losses: r.losses, confWins: r.confWins, confLosses: r.confLosses,
    place: c.season.standings[conf].indexOf(c.teamId) + 1, confChampion: c.season.cups[conf].champion === c.teamId,
    tournament: cup ? { name: cup.name, seed: cup.field.find(e => e.teamId === c.teamId).seed, result: cupResult(cup, c.teamId) } : null,
    champion: c.season.cups.national.champion, reputation: reputation(careerTeam(c)), crowd: averageCrowd(c.season, c.teamId), books,
  });
}
/** Files the finished season in the career's history, then a summer passes: seniors leave, players grow, a new class arrives. */
function nextSeason(c) {
  if (c.spring?.stage !== "done") { if (!c.spring) openSpring(c); closeSpring(c); }
  settleSeason(c); settleStaff(c);
  const books = closeBooks(c), signed = newDeals(c); if (c.filed !== c.startYear) fileYear(c, books);
  coolRivalries(c.league, c.startYear); const staffGrew = staffSummer(c);
  c.startYear++;
  // Summer: fan interest drifts most of the way back, buildings wear, and building work gets done.
  const last = c.season, keep = ARENA_TUNING.overSummer, team = careerTeam(c);
  const interest = Object.fromEntries(c.league.teams.map(t => [t.id, t.arena.support + keep * (last.interest[t.id] - t.arena.support)]));
  const built = arenaSummer(team, interest[team.id], c.startYear);
  otherArenas(c.league, last, team.id, new Rng(`summer|${c.id}|${c.startYear}`));
  c.lastCrowds = last.crowds[team.id] ?? null;
  const net = powerRatings(c.league.teams.map(t => t.id), last.games).net;
  const reports = summerRosters(c.league, last, c.startYear, (t, p) => (t.id === c.teamId ? c.training[p.id] : null) ?? "balanced", net, { team: c.teamId, ids: c.redshirts }, true, c.recruiting.class.length ? c.recruiting.class : null), report = reports[team.id];
  yearStanding(c, reports, c.spring.picks ?? 0);
  summerPackages(c.league, `${c.id}|${c.startYear}`, c.teamId);
  // Forget anyone who has left.
  const here = new Set(team.players.map(p => p.id)), keepHere = o => Object.fromEntries(Object.entries(o).filter(([id]) => here.has(id)));
  const by = id => team.players.find(p => p.id === id);
  const summer = { staff: staffGrew, reputation: report.reputation, left: report.left, arrived: report.arrived.map(by).map(p => ({ id: p.id, name: p.name, position: p.position, overall: p.overall, stars: p.stars, movedUp: !!p.movedUp, oneAndDone: !!p.oneAndDone })),
    grew: report.grew.map(([id, before, after, changes, redshirt]) => ({ id, name: by(id).name, position: by(id).position, before, after, changes, redshirt })) };
  const back = [...c.spring.list.filter(x => x.choice === "stay" && here.has(x.id)), ...signed.filter(x => x.deal !== null && here.has(x.id))];
  const moved = movesSummer(c, c.startYear - 1);
  for (const p of team.players) { const pos = c.learning[p.id]; if (pos && learnSpots(p, { practicing: pos, teaching: team.staff.development.ratings.positionTraining, summer: true })[pos]) (summer.learned ??= []).push({ id: p.id, name: p.name, pos, now: comfortAt(p, pos) }); }
  c.learning = keepHere(c.learning); if (Object.keys(c.orders.spots ?? {}).some(id => !here.has(id))) c.orders.spots = {};
  c.tutors = c.tutors.filter(id => here.has(id)); c.training = keepHere(c.training); c.redshirts = []; c.spring = null;
  c.moods = Object.fromEntries(Object.entries(keepHere(c.moods)).map(([id, m]) => [id, { v: m.v / 2, patience: 0 }]));
  // Promises made in the spring start now.
  c.promises = c.promises.filter(x => x.next && here.has(x.id)).map(x => ({ ...x, next: false }));
  c.orders.starters = c.orders.starters.filter(id => here.has(id)); c.orders.time = keepHere(c.orders.time);
  if (!here.has(c.captain)) c.captain = null;
  setEdges(c.league);
  Object.assign(c, { season: Season.start(c.league, `${c.id}|${c.startYear}`, interest), decisions: {}, news: [], engine: ENGINE_VERSION });
  springGrades(c);
  // The schedule comes first: the school's goal depends on it.
  careerSeason(c).setSchedule(buildSchedule(c.league, c.season.seed, [...homecoming(c), ...rivalDates(c.league, c.startYear)]));
  openRecruiting(c); refreshMarket(c);
  openYear(c, back);
  for (const x of signed) {
    const p = by(x.id), role = roleId(x.promise); if (!p) continue;
    if (x.plan) c.training[p.id] = x.plan;
    if (role && !p.sits) { makePromise(c, p, role === "star" ? "role" : "minutes", true, ROLES[role].target); c.promises.at(-1).next = false; }
  }
  welcomeClass(c);
  rumors(c);
  if (moved) send(c, moved);
  send(c, { kind: "summer", title: "Summer report", ...summer });
  if (built) c.news.unshift({ day: 0, text: ARENA_PROJECTS[built].room ? `The new ${FACILITY_NAMES[ARENA_PROJECTS[built].room].toLowerCase()} is open` : built === "fresh" ? `${team.arena.name} opens: ${team.arena.seats.toLocaleString("en-US")} seats` : `Work on ${team.arena.name} is finished: ${ARENA_PROJECTS[built].name.toLowerCase()}`, good: true });
}
/* ---------- your arena ---------- */
const averageCrowd = (season, id) => { const x = season.crowds[id]; return x ? Math.round(x.total / x.games) : null; };
/** What the school weighs before it builds: {arena, facilities, interest, fill}. Early in a season, last year's crowds count. */
function arenaState(c) {
  const now = c.season.crowds[c.teamId], x = now?.games >= 5 ? now : c.lastCrowds ?? null;
  return { arena: careerTeam(c).arena, facilities: careerTeam(c).facilities, interest: c.season.interest[c.teamId], fill: x ? x.total / x.seats : null };
}
/** Starts a project if the school agrees. Returns why not, or "". */
function startProject(c, kind) {
  const x = arenaState(c); if (x.arena.project) return "One project at a time.";
  const no = ARENA_PROJECTS[kind].needs(x); if (no) return no;
  const paid = payForBuilding(c, buildCost(c, kind).yours); if (!paid) return "You can’t afford your share yet.";
  x.arena.project = { kind, summers: ARENA_PROJECTS[kind].summers, started: false, paid };
  return "";
}
function cancelProject(c) { const a = careerTeam(c).arena; if (a.project && !a.project.started) { refundBuilding(c, a.project.paid); a.project = null; } }
/** How far a team got: "Champions", "Lost in the Second Round", or "Still in it". */
function cupResult(cup, teamId) {
  if (cup.champion === teamId) return "Champions";
  const out = cup.games.find(g => g.winner !== teamId && (g.a.teamId === teamId || g.b.teamId === teamId));
  return out ? `Lost in the ${out.round}` : "Still in it";
}

/* ---------- inbox ---------- */
const INBOX_KEPT = 40;
function send(c, message) {
  const id = 1 + Math.max(0, ...c.inbox.map(m => m.id));
  c.inbox.unshift({ id, year: c.startYear, day: c.season.day, read: false, ...message }); c.inbox.length = Math.min(c.inbox.length, INBOX_KEPT);
}
/* ---------- school ---------- */
/** Your players' odds this term, worst first: [{player, chance, tutor}]. Nobody who's sitting for his grades already. */
const classroom = c => careerTeam(c).players.filter(p => !sittingFor(c, p)).map(p => ({ player: p, chance: failChance(careerTeam(c), p, c.tutors.includes(p.id)), tutor: c.tutors.includes(p.id) })).sort((a, b) => b.chance - a.chance);
/** When he can play again if he's failing: a day, or null. */
const sittingFor = (c, p) => { const day = nextGame(c)?.day ?? c.season.day; return cantPlay(c.season, p.id, day) ? c.season.failed[p.id] : null; };
/** Gives a player a tutor, or takes him away. Returns why not, or "". */
function setTutor(c, id, on) {
  if (!on) { c.tutors = c.tutors.filter(x => x !== id); return ""; }
  if (c.tutors.length >= ACADEMICS.tutors) return `You have ${ACADEMICS.tutors} tutors.`;
  if (!c.tutors.includes(id)) c.tutors.push(id); return "";
}
/** Warnings before the fall grades, and the grades themselves. Returns what's worth stopping for, or "". */
function schoolDay(c, day) {
  const A = ACADEMICS, team = careerTeam(c);
  if (day === A.warn) {
    const list = classroom(c).filter(x => x.chance >= A.shaky && !x.tutor); if (!list.length) return "";
    send(c, { kind: "classes", title: "Grades are coming", list: list.map(x => ({ id: x.player.id, name: x.player.name, danger: x.chance >= A.danger })) });
    return list.some(x => x.chance >= A.danger) ? `${list[0].player.name} is at risk of failing. A tutor would help` : "";
  }
  if (day !== A.grades) return "";
  const failed = termGrades(c.league, c.season.seed, "fall", c.tutors, c.season.failed), ours = team.players.filter(p => p.id in failed), back = team.players.filter(p => c.season.failed?.[p.id] === A.grades);
  c.season.failed = { ...c.season.failed, ...failed };
  if (ours.length || back.length) send(c, { kind: "grades", title: ours.length ? `${ours.map(p => p.name).join(" and ")} failed ${ours.length === 1 ? "his" : "their"} classes` : "Back in good standing", list: ours.map(p => ({ id: p.id, name: p.name, until: failed[p.id] })), back: back.map(p => ({ id: p.id, name: p.name })) });
  for (const p of ours) c.news.unshift({ day, text: `${p.name} failed his classes and can’t play`, good: false });
  return ours.length ? `${ours.map(p => p.name).join(" and ")} failed ${ours.length === 1 ? "his" : "their"} classes and can’t play` : "";
}
/** Spring grades, which count from the next season's first game. Freshmen haven't had any. */
function springGrades(c) {
  const failed = termGrades(c.league, c.season.seed, "spring", c.tutors), ours = careerTeam(c).players, new_ = new Set(c.league.teams.flatMap(t => t.players).filter(p => !p.past.length).map(p => p.id));
  c.season.failed = Object.fromEntries(Object.entries(failed).filter(([id]) => !new_.has(id)));
  const mine = ours.filter(p => p.id in c.season.failed); if (mine.length) send(c, { kind: "grades", title: `${mine.map(p => p.name).join(" and ")} failed ${mine.length === 1 ? "his" : "their"} spring classes`, list: mine.map(p => ({ id: p.id, name: p.name, until: ACADEMICS.grades })), back: [] });
}
/* ---------- redshirts ---------- */
/** Why a player can't redshirt this season, or "". Once in a career, and only if he hasn't played, or is out for the season after a few games. */
function redshirtProblem(c, p) {
  const gp = c.season.stats[p.id]?.gp ?? 0, hurt = c.season.cases[p.id]?.injury.severity === "season";
  return p.redshirted ? "He has already used his redshirt." : gp && !(hurt && gp <= GROWTH.medicalGames) ? "He has played this season."
    : c.redshirts.length >= GROWTH.mostRedshirts ? `You can redshirt ${GROWTH.mostRedshirts} players a season, so there are enough left to play.` : "";
}
function setRedshirt(c, id, on) {
  const p = careerTeam(c).players.find(x => x.id === id);
  // Good or older players, and anyone who came to play, don't want one. Calling it off makes up for it.
  const wanted = p.cares !== "minutes" && p.year < 4 && roster(c).filter(x => x.overall > p.overall).length >= 8, hard = wanted || (c.season.cases[id]?.injury.severity === "season") ? 0 : TALK.redshirt;
  if (!on) { c.redshirts = c.redshirts.filter(x => x !== id); changeMood(c, id, -hard); return ""; }
  const no = redshirtProblem(c, p); if (no) return no;
  c.redshirts.push(id); changeMood(c, id, hard); c.orders.starters = c.orders.starters.filter(x => x !== id);
  return "";
}

/* ---------- potential ---------- */
/** What your scouts think a player can become: {low, high}, or null for a senior. Never the truth. */
const potentialOf = (c, p) => potentialView(careerTeam(c), p, careerTeam(c).players.some(x => x.id === p.id));
/** What lineup presets need to know besides the five: your packages, and your scouts' view of a player. */
const lineupContext = c => ({ ...c.packages, comfort: rememberComfort(), view: p => { const v = potentialOf(c, p); return v ? (v.low + v.high) / 2 : p.overall; } });

/* ---------- lineups ---------- */
const avgOf = (five, f) => five.reduce((t, p) => t + f(p), 0) / five.length;
/** Their skills in the order they'd line up, less what being out of position costs. */
const fiveSkills = (five, pins, comfort = comfortOf) => lineUp(five, pins, comfort).map((p, k) => { const s = { ...toSkills(p), who: p.name }, less = five.length === 5 ? spotCost(comfort(p)[k]) / 10 : 0; if (less) for (const key of SPOT_KEYS) if (s[key] !== undefined) s[key] -= less; return s; });
const schemeFit = (five, packages, pins) => {
  const s = fiveSkills(five, pins, packages.comfort), f = packageFits(s), c = chemistry(s);
  return f.offense(packages.offense) + f.defense(packages.defense) + c.offense + c.defense;
};
/** One-tap lineups: [id, name, what it looks for, score of a five]. Higher is better. */
const LINEUP_PRESETS = [
  ["overall", "Best overall", "Highest overall ratings", five => avgOf(five, p => p.overall)],
  ["anywhere", "Best at any position", "Highest rating for the position each would play, natural or not", Object.assign(five => avgOf(lineUp(five).map((p, k) => playsLike(p, k + 1)), x => x), { anywhere: true })],
  ["potential", "Best potential", "Your scouts’ estimates", (five, k) => avgOf(five, p => k.view?.(p) ?? p.overall)],
  ["three", "Best three-point shooters", "Three-point shooting", five => avgOf(five, p => p.ratings.three)],
  ["defense", "Best defense", "Perimeter and interior defense", five => avgOf(five, p => (p.ratings.perimeterD + p.ratings.interiorD) / 2)],
  ["chemistry", "Best chemistry", "How well the five suit your offense and defense", (five, k) => 50 + 10 * schemeFit(five, k) + 0.15 * avgOf(five, p => p.overall)],
  ["rebounding", "Best rebounding", "Both boards", five => avgOf(five, p => (p.ratings.offReb + p.ratings.defReb) / 2)],
  ["security", "Ball security", "Handling and passing", five => avgOf(five, p => 0.6 * p.ratings.handle + 0.4 * p.ratings.pass)],
  ["freeThrows", "Best free throw shooters", "For protecting a late lead", five => avgOf(five, p => p.ratings.ft)],
  ["fastest", "Fastest", "Speed, and a little athleticism", five => avgOf(five, p => 0.8 * p.ratings.speed + 0.2 * p.ratings.athleticism)],
  ["closing", "Closing lineup", "Ability, free throws and a cool head", five => avgOf(five, p => 0.7 * p.overall + 0.2 * p.ratings.ft + 0.1 * p.ratings.iq)],
  ["biggest", "Biggest", "Height", five => avgOf(five, p => p.heightInches)],
  ["small", "Small ball", "Quick and skilled, one big", five => avgOf(five, p => p.overall - 4 * (p.heightInches - 76))],
];
/** The best five by a preset among players who can go: two or three guards and one to three bigs. */
function pickFive(players, score, packages) {
  if (score.anywhere) return bestAnywhere(players);
  let best = null, top = -Infinity;
  const go = (from, five) => {
    if (five.length === 5) {
      const guards = five.filter(p => p.position <= 2).length, bigs = five.filter(p => p.position >= 4).length;
      if (guards < 2 || guards > 3 || bigs < 1 || bigs > 3) return;
      const s = score(five, packages); if (s > top) { top = s; best = [...five]; }
      return;
    }
    for (let i = from; i <= players.length - (5 - five.length); i++) { five.push(players[i]); go(i + 1, five); five.pop(); }
  };
  go(0, []);
  return best && lineUp(best);
}
/** Puts somebody at a position in the starting five: he swaps with whoever is there, or comes in for him. */
function setSpot(c, pos, id) {
  const all = roster(c), mineNow = c.orders.starters.map(x => all.find(p => p.id === x)).filter(Boolean), five = (mineNow.length === 5 ? lineUp(mineNow, c.orders.spots) : pickFive(availablePlayers(c), LINEUP_PRESETS[0][3], c.packages))?.map(p => p.id); if (!five) return;
  const at = five.indexOf(id); if (at >= 0) five[at] = five[pos - 1]; five[pos - 1] = id;
  c.orders.starters = five; c.orders.spots = Object.fromEntries(five.map((x, k) => [x, k + 1]));
}
/** Why a player can't practice another position, or "". */
function learnPosition(c, id, pos) {
  if (!pos) { delete c.learning[id]; return ""; }
  if (c.learning[id] === undefined && Object.keys(c.learning).length >= SPOTS.practicing) return `${SPOTS.practicing} players at a time can learn a new position.`;
  c.learning[id] = pos; return "";
}
/** Why a player can't make another position his own yet, or "". Only before your first game, so the season's games stay as they were. */
function switchProblem(c, p, pos) {
  return comfortAt(p, pos) < SWITCH_AT ? `He needs a comfort of ${SWITCH_AT} there first.` : c.season.games.length ? "You can change it before the next season starts." : "";
}
const SWITCH_AT = 80;
function switchPosition(c, id, pos) { const p = roster(c).find(x => x.id === id), no = switchProblem(c, p, pos); if (no) return no; movePosition(p, pos); delete c.learning[id]; c.orders.spots = {}; return ""; }
/** Who can play the next game, allowing for injuries and your calls on them. */
const availablePlayers = c => { const out = new Set([...c.redshirts, ...roster(c).filter(p => p.sits || sittingFor(c, p)).map(p => p.id), ...hurtList(c).filter(h => !h.plays).map(h => h.player.id)]); return careerTeam(c).players.filter(p => !out.has(p.id)); };

/* ---------- ratings and stats ---------- */
/** Current strength of every team, best first: {id, net}. Starts from the rosters and leans on results as they come in. */
function rankings(c) {
  // Rosters as they were on opening day.
  const was = c.season.strength ??= Object.fromEntries(c.league.teams.map(t => [t.id, rosterStrength(t)]));
  const list = c.league.teams.map(team => ({ team, strength: was[team.id] })), mean = list.reduce((t, p) => t + p.strength, 0) / list.length;
  const net = c.season.games.length ? powerRatings(c.league.teams.map(t => t.id), c.season.games).net : new Map();
  return list.map(({ team, strength }) => {
    const r = c.season.records[team.id], n = r.wins + r.losses, preseason = (strength - mean) * LEAGUE_TUNING.pointsPerDeviation / 10;
    return { id: team.id, net: (8 * preseason + n * (net.get(team.id) ?? 0)) / (8 + n) };
  }).sort((a, b) => b.net - a.net);
}
/** Team id -> rank on opening day, from rosters alone. */
function preseasonRanks(c) {
  const s = c.season.strength ??= Object.fromEntries(c.league.teams.map(t => [t.id, rosterStrength(t)]));
  return new Map(Object.entries(s).sort((a, b) => b[1] - a[1]).map(([id], i) => [id, i + 1]));
}
/** Both teams in a game from this season, as they were that day. */
function teamsIn(c, g) {
  // After the spring, players have moved on, so they're looked up wherever they are now.
  const all = c.season.rosters && new Map([...c.league.teams.flatMap(t => t.players), ...Object.values(c.season.gone)].map(p => [p.id, p]));
  return [g.home, g.away].map(id => teamAt(c.league.teams.find(t => t.id === id), c.season, g.day, all && (x => all.get(x))));
}
/** Every team's rank before the season, from rosters alone, and how far it has moved: {id, before, now, moved}. */
function surprises(c) {
  const before = preseasonRanks(c);
  return rankings(c).map((x, i) => ({ id: x.id, before: before.get(x.id), now: i + 1, moved: before.get(x.id) - i - 1 }));
}
/** Regular and advanced numbers for a player, or null if he hasn't played. Rates use team totals, as box scores allow. */
function playerStats(season, player, teamId) {
  const x = season.stats[player.id], t = season.teamStats[teamId]; if (!x) return null;
  const min = x.sec / 60, per = k => x[k] / x.gp, games = season.records[teamId].wins + season.records[teamId].losses;
  const share = min / (40 * games), used = s => s.fga + 0.44 * s.fta + s.tov, div = (a, b) => (b ? a / b : null);
  const floor = (min * 5) / (200 * games);  // about how much of the team's play he was on the floor for
  return {
    late: x.late?.pts ?? 0, lateShots: x.late ? `${x.late.fgm}-${x.late.fga}` : "0-0",
    gp: x.gp, gs: x.gs, min: min / x.gp, pts: per("pts"), reb: (x.orb + x.drb) / x.gp, orb: per("orb"), ast: per("ast"), stl: per("stl"), blk: per("blk"), tov: per("tov"), pf: per("pf"),
    fg: div(x.fgm, x.fga), tp: div(x.tpm, x.tpa), ft: div(x.ftm, x.fta), pm: x.pm / x.gp, total: x,
    ts: div(x.pts, 2 * (x.fga + 0.44 * x.fta)), efg: div(x.fgm + 0.5 * x.tpm, x.fga), usg: div(used(x), used(t.us) * floor),
    orbp: div(x.orb, (t.us.orb + t.them.drb) * floor), drbp: div(x.drb, (t.us.drb + t.them.orb) * floor), astp: div(x.ast, t.us.fgm * floor - x.fgm),
    stlp: div(x.stl, t.poss * floor), blkp: div(x.blk, (t.them.fga - t.them.tpa) * floor), tovp: div(x.tov, used(x)), share,
  };
}
/** What a player does in his minutes, in one number per 40 minutes: scoring, boards, passing and defense, less misses and turnovers. */
const workRate = (x, sec) => (sec ? 2400 / sec * (x.pts + 0.7 * (x.orb + x.drb) + 0.9 * x.ast + 1.2 * x.stl + x.blk - x.tov - 0.7 * (x.fga - x.fgm) - 0.4 * (x.fta - x.ftm)) : 0);
/**
 * Who's hot and cold: player id -> {last, usual, change}, his work rate over your last five games against his season, for
 * anyone with 40 minutes in them. Plays those games again, so keep the answer.
 */
function recentForm(c, n = 5) {
  const games = myGames(c), last = games.slice(-n), sum = new Map(), out = new Map(); if (games.length < n + 2) return out;
  for (const g of last) { const r = simulateGame(...teamsIn(c, g), replayOptions(g)), side = g.home === c.teamId ? r.home : r.away; for (const p of side.players) { const x = sum.get(p.playerId) ?? { seconds: 0, ...Object.fromEntries(STAT_KEYS.map(k => [k, 0])) }; x.seconds += p.seconds; for (const k of STAT_KEYS) x[k] += p[k]; sum.set(p.playerId, x); } }
  for (const [id, x] of sum) { const s = c.season.stats[id]; if (!s || x.seconds < 2400) continue; const a = workRate(x, x.seconds), b = workRate(s, s.sec); out.set(id, { last: a, usual: b, change: a - b }); }
  return out;
}
/** A team's season in the numbers that decide games. */
function teamSeason(season, teamId) {
  const t = season.teamStats[teamId], r = season.records[teamId], n = r.wins + r.losses; if (!t) return null;
  const u = t.us, o = t.them;
  return { games: n, pts: u.pts / n, opp: o.pts / n, pace: t.poss / n, ortg: 100 * u.pts / t.poss, drtg: 100 * o.pts / t.poss, efg: (u.fgm + 0.5 * u.tpm) / u.fga, oppEfg: (o.fgm + 0.5 * o.tpm) / o.fga,
    tov: u.tov / t.poss, oppTov: o.tov / t.poss, orb: u.orb / (u.orb + o.drb), drb: u.drb / (u.drb + o.orb), ftr: u.fta / u.fga, threes: u.tpa / u.fga, tp: u.tpm / u.tpa, ft: u.ftm / u.fta };
}
