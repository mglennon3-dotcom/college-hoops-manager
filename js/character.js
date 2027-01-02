"use strict";
/* What makes recruits and the people around them different from each other: their stories, who they listen to, the clubs
   they play for, rival coaches, changes of heart, and what recruits hear about you.
   recruit.story = a key of STORIES; recruit.ear = a key of EARS; twin = the other one's id; twinAt = the school his twin picked;
   legacy = the school a parent played for. None of it stays with him once he's on a team.
   Career: c.standing = {word, develops, pros}, 1-99 each; c.recruiting.pipes[club id] = how well you know a club. */

/* ---------- stories ---------- */
/** `says` is the story, `pull` what it's worth to a school, in points of appeal (see appeal() in js/recruits.js). */
const STORIES = {
  twin: { says: (r, name) => `Has a twin brother, ${name(r.twin)}, in the same class. They want to play together.`, pull: (r, t) => (r.twinAt === t.id ? 4 : 0) },
  legacy: { says: (r, _n, school) => `One of his parents played at ${school(r.legacy)}, and he grew up in the stands.`, pull: (r, t) => (r.legacy === t.id ? 3 : 0) },
  injury: { says: () => 'Missed most of last season hurt. He wants to know he’d be taken care of: your medical center matters to him.', pull: (r, t) => 0.8 * dev(t.facilities.medical ?? 50) },
  lateStart: { says: () => 'Only picked up a basketball at 14. He wants to be taught.', pull: (r, t, f) => 5 * (f.growth - 0.5) },
  stage: { says: () => 'Lives for a packed gym and plays his best in one.', pull: (r, t) => clamp(0.9 * ln(t.arena.base / 3000), -2, 2) },
  chalk: { says: () => 'A coach’s son who loves the chalkboard. He’ll judge your offensive and defensive coaches.', pull: (r, t) => 0.5 * (dev(t.staff.offense.ratings.playDesign) + dev(t.staff.defense.ratings.scheme)) },
  grandma: { says: () => 'His grandmother raised him, and she wants to see him play.', pull: (r, t) => 5 * (closeness(r, t) - 0.4) },
  brother: { says: () => 'His older brother made it to the pros, and he expects to follow.', pull: (r, t) => clamp(3 * t.level, -2, 2.5) },
  spurt: { says: () => 'Grew four inches in a year and is still getting used to his size. Some schools may be missing something.', pull: () => 0 },
  quiet: { says: () => 'Doesn’t say much and is slow to trust people. Once he does, it counts double.', pull: (r, t, f, bond) => 3 * (bond - 50) / 50 },
  overlooked: { says: () => 'Feels overlooked by everybody. He’ll remember who offered him.', pull: () => 0, offered: 1.8 },
  family: { says: () => 'Helps pay the bills at home. Money isn’t a luxury to him.', pull: (r, t, f) => 4 * (f.money - 0.5) },
  cut: { says: () => 'Was cut from his freshman team and has never forgotten it. He wants the ball.', pull: (r, t, f) => 3 * (f.role - 0.5) },
};
/** Who has the biggest say, and the move that wins them over. */
const EARS = {
  mom: { name: 'his mom', by: 'home', chance: 0.22 }, dad: { name: 'his dad', by: 'home', chance: 0.14 }, sibling: { name: 'his older brother', by: 'home', chance: 0.08 },
  club: { name: 'his travel ball coach', by: 'coach', chance: 0.17 }, school: { name: 'his high school coach', by: 'school', chance: 0.17 }, self: { name: 'nobody but himself', by: 'official', chance: 0.22 },
};
/** What winning that person over adds to the bond at once, and to how he sees you for good. */
const EAR = { bond: 8, worth: 1.6 };
const TWINS = 6;
/** Gives a class its stories. From its own random stream, so nobody's ratings change. */
function addStories(league, list, seed) {
  const rng = new Rng(`stories|${league.seed}|${seed}`), plain = Object.keys(STORIES).filter((k) => k !== 'twin'), names = new Set(list.map((r) => r.name)), free = list.filter((r) => !r.commit && r.day >= 0);
  for (const r of list) {
    // Somebody who grew late is likelier to have grown late.
    do r.story = rng.pick(plain); while (r.story === 'spurt' && r.hidden.pace !== 'late' && rng.chance(0.6));
    let roll = rng.next(); r.ear = Object.keys(EARS).find((k) => (roll -= EARS[k].chance) < 0) ?? 'self';
    if (r.story === 'legacy') r.legacy = league.teams.map((t) => [t.id, closeness(r, t) * (0.2 + rng.next())]).sort((a, b) => b[1] - a[1])[0][0];
  }
  for (let i = 0; i < TWINS && free.length > 50; i++) {
    const a = rng.pick(free); if (a.twin) continue;
    const b = free.filter((x) => x !== a && !x.twin && Math.abs(x.hidden.look - a.hidden.look) < 4 && x.position !== a.position && Math.abs(x.heightInches - a.heightInches) <= 4)[0]; if (!b) continue;
    const name = `${b.name.split(' ')[0]} ${a.name.split(' ').slice(1).join(' ')}`; if (names.has(name)) continue;
    names.add(name); b.name = name; b.home = a.home; a.twin = b.id; b.twin = a.id; a.story = b.story = 'twin'; b.ear = a.ear; delete a.legacy; delete b.legacy;
  }
  return list;
}
const storyPull = (r, t, parts, bond) => (r.story ? STORIES[r.story].pull(r, t, parts, bond) : 0);
/** Tells a twin where his brother is going, or that he isn't any more. */
function tellTwin(list, r) { if (r.twin) { const t = list.find((x) => x.id === r.twin); if (t) { if (r.commit) t.twinAt = r.commit; else delete t.twinAt; } } }

/* ---------- clubs ---------- */
const CLUB_WORDS = [['Redline', 'Northfork', 'Blue Ember', 'Ironworks', 'Full Tilt', 'Backcourt', 'Tenfold', 'Groundswell', 'Nightshift', 'Longshore', 'Highwire', 'Overtime', 'Cornerstone', 'Wildwood', 'Switchback', 'Downhill'], ['Elite', 'Select', 'Hoops', 'Ballers', 'Academy', 'Basketball Club']];
/** The travel ball club a player comes from: {id, name}. Bigger states have more of them. */
function clubOf(league, p) {
  const n = Math.max(1, Math.min(6, Math.round(STATES[p.home][3] / 4))), i = new Rng(`club|${league.seed}|${p.id}`).int(0, n - 1), id = `${p.home}${i}`, rng = new Rng(`clubname|${league.seed}|${id}`);
  return { id, name: `${rng.pick(CLUB_WORDS[0])} ${rng.pick(CLUB_WORDS[1])}` };
}
/** What knowing a club is worth: to the first meeting with its next player, and to how he sees you; what's left of it after a year. */
const PIPE = { bond: 8, worth: 0.6, most: 2.5, keeps: 0.75 };
const pipeline = (c, p) => Math.min(PIPE.most, c.recruiting.pipes?.[clubOf(c.league, p).id] ?? 0);

/* ---------- rival coaches ---------- */
/** `target` is the bond they usually reach with a recruit. */
const COACH_STYLES = {
  steady: { name: 'Steady', what: 'does things by the book', chance: 0.38, target: () => 48 }, grinder: { name: 'Never stops calling', what: 'outworks everybody', chance: 0.17, target: () => 60 },
  closer: { name: 'Strong finisher', what: 'comes on late, right before a recruit decides', chance: 0.15, target: () => 47 }, talker: { name: 'Badmouths rivals', what: 'talks other schools down, yours included', chance: 0.15, target: () => 48 },
  stargazer: { name: 'Only chases stars', what: 'goes all in on four- and five-stars and forgets the rest', chance: 0.15, target: (r) => (r.stars >= 4 ? 64 : 41) },
};
function rivalCoach(league, teamId) {
  const all = rivalCoach.league === league.seed ? rivalCoach.all : new Map(); rivalCoach.league = league.seed; rivalCoach.all = all;
  const now = league.coaches?.[teamId], key = now ? `${teamId}|${now.n}|${now.name ?? ''}` : teamId;
  if (!all.has(key)) { const rng = new Rng(`headcoach|${league.seed}|${teamId}${now ? `|${now.n}` : ''}`), drawn = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`, name = now?.name ?? drawn; let roll = rng.next(); all.set(key, { name, style: Object.keys(COACH_STYLES).find((k) => (roll -= COACH_STYLES[k].chance) < 0) ?? 'steady' }); }
  return all.get(key);
}
/** Bond a strong finisher gains each week in the last two before a decision, and what a talker costs you each week. */
const LATE_PUSH = 8, BADMOUTH = 1.6;

/* ---------- changes of heart ---------- */
/** Chance each week that someone who has committed thinks again: always, for a school having a bad year, and each reason of yours. */
const WOBBLE = { usual: 0.004, yours: 0.012, losing: 0.008, streak: 0.012, crowded: 0.025, word: 0.01, bond: 0.008, last: 112, days: 10 };
/** Other schools' recruits who change their minds this week. They look around again for a couple of weeks. */
function rivalWobbles(league, list, season, day, mine) {
  if (day > WOBBLE.last) return [];
  const rng = new Rng(`wobble|${league.seed}|${season.seed}|${day}`), out = [];
  for (const r of list) {
    if (!r.commit || r.commit === mine) continue;
    const x = season.records[r.commit], n = x.wins + x.losses, twin = r.twinAt && r.twinAt !== r.commit ? 0.05 : 0;
    if (rng.chance(WOBBLE.usual + twin + (n >= 8 && x.wins / n < 0.35 ? WOBBLE.losing : 0))) { r.left = r.commit; reopen(list, r, day); out.push(r); }
  }
  return out;
}
function reopen(list, r, day) { r.commit = null; r.day = day + 14 > RECRUIT.last ? SPRING_DAY : day + 14; tellTwin(list, r); }

/* ---------- yours: what recruits hear about you ---------- */
const STANDING = { kept: 5, broken: -10, grown: 5, mostGrown: 8, pick: 7, fades: 0.1, word: 1.5, develops: 0.15, pros: 1.4 };
const freshStanding = () => ({ word: 50, develops: 50, pros: 50 });
const STANDING_NAMES = { word: ['Keeps promises', 'Promises to players you’ve kept and broken'], develops: ['Makes players better', 'How much your players improve each summer, against other schools'], pros: ['Sends players to the draft', 'Players drafted from your program'] };
function moveStanding(c, key, by) { c.standing[key] = Math.round(clamp(c.standing[key] + by, 1, 99)); }
/** After the summer: what your players became, and a little of everything is forgotten. `reports` is every school's summer. */
function yearStanding(c, reports, picks) {
  const S = STANDING, gain = (r) => r.grew.reduce((t, x) => t + x[2] - x[1], 0) / Math.max(1, r.grew.length), all = Object.values(reports).map(gain), mean = all.reduce((a, b) => a + b, 0) / all.length;
  for (const k of Object.keys(c.standing)) moveStanding(c, k, S.fades * (50 - c.standing[k]));
  if (reports[c.teamId].grew.length) moveStanding(c, 'develops', clamp(S.grown * (gain(reports[c.teamId]) - mean), -S.mostGrown, S.mostGrown));
  moveStanding(c, 'pros', S.pick * picks - (picks ? 0 : 2));
}
/** Everything about you, rather than your school, that counts with a recruit. */
function personalPull(c, r, b) {
  const s = c.standing, S = STANDING;
  return rumorPull(c) + (b.ear ? EAR.worth : 0) + PIPE.worth * pipeline(c, r) + (b.offer && r.story ? STORIES[r.story].offered ?? 0 : 0)
    + S.word * (s.word - 50) / 50 * (r.cares === 'loyal' ? 1.6 : 1) + S.pros * (s.pros - 50) / 50 * (r.oneAndDone || r.story === 'brother' ? 1.8 : r.cares === 'title' || r.cares === 'growth' ? 1 : 0.5);
}

/* ---------- yours: finding out ---------- */
const knowsStory = (c, r) => { const b = onBoard(c, r.id); return !!(b?.done?.school || b?.done?.home) || (b?.bond ?? 0) >= 45; };
const knowsEar = (c, r) => { const b = onBoard(c, r.id); return !!(b?.done?.school || b?.done?.home || b?.done?.coach) || (b?.bond ?? 0) >= 40; };
function storyText(c, r) { return r.story ? STORIES[r.story].says(r, (id) => findRecruit(c, id)?.name ?? 'who plays too', (id) => (id === c.teamId ? 'your school' : c.league.teams.find((t) => t.id === id).school)) : ''; }

/* ---------- yours: second thoughts ---------- */
const lossStreak = (c) => { let n = 0; for (const g of myGames(c).reverse()) { if ((g.home === c.teamId) === (g.homeScore > g.awayScore)) break; n++; } return n; };
/** Why a recruit of yours might think again, worst first: [chance, what he says]. */
function doubts(c, r, b) {
  const W = WOBBLE, x = c.season.records[c.teamId], n = x.wins + x.losses, streak = lossStreak(c), better = c.recruiting.class.find((y) => y !== r && y.commit === c.teamId && y.position === r.position && (onBoard(c, y.id)?.joined ?? 0) > (b.joined ?? 0) && y.hidden.look > r.hidden.look);
  return [[better ? W.crowded : 0, better && `You signed ${better.name} at his position after him.`], [r.twinAt && r.twinAt !== c.teamId ? 0.05 : 0, 'His twin picked another school.'], [clamp(streak - 3, 0, 3) * W.streak, `You’ve lost ${streak} in a row.`], [n >= 8 && x.wins / n < 0.35 ? W.losing : 0, 'Your season isn’t what he expected.'],
    [c.standing.word < 40 ? W.word : 0, 'He’s heard you don’t always keep your word.'], [W.yours, "Another school keeps calling him."]].filter((y) => y[0] > 0).sort((p, q) => q[0] - p[0]);
}
function myWobbles(c, day) {
  if (c.recruiting.staff) return;
  for (const r of c.recruiting.class) {
    const b = onBoard(c, r.id); if (r.commit !== c.teamId || !b || b.calm) continue;
    if (b.wobble) { if (day - b.wobble >= WOBBLE.days) { const m = c.inbox.find((x) => x.kind === 'wobble' && x.recruit === r.id && !x.answer); if (m) m.answer = 'ignored'; delete b.wobble; if (new Rng(`ignored|${c.id}|${r.id}`).chance(0.6)) decommit(c, r); else b.calm = true; } continue; }
    if (day > WOBBLE.last) continue;
    const why = doubts(c, r, b), chance = why.reduce((t, x) => t + x[0], 0) - WOBBLE.bond * b.bond / 100; if (!new Rng(`mine|${c.id}|${r.id}|${day}`).chance(chance)) continue;
    b.wobble = day; send(c, { kind: 'wobble', title: `${r.name} is having second thoughts`, recruit: r.id, name: r.name, why: why[0][1], answer: null });
  }
}
const WOBBLE_ANSWERS = { call: 'Call him and listen', visit: 'Go and see him', role: 'Offer him a bigger role', go: 'Let him go' };
function answerWobble(c, id, option) {
  const m = c.inbox.find((x) => x.id === id), r = m && findRecruit(c, m.recruit), b = r && onBoard(c, r.id); if (!m || m.answer || !b?.wobble || r.commit !== c.teamId) return '';
  if (option === 'visit' && !payRecruiting(c, moveCost(c, r, 'home'))) return 'There’s no money for it.';
  m.answer = option; delete b.wobble;
  const chance = { call: 0.45 + b.bond / 300, visit: 0.62 + b.bond / 300, role: 0.85, go: 0 }[option] + (c.standing.word - 50) / 250; m.stays = new Rng(`answer|${c.id}|${r.id}|${m.day}`).chance(clamp(chance, 0, 0.97)) && option !== 'go';
  if (m.stays) { b.calm = true; if (option === 'role') b.promise = roleId(b.promise) === 'starter' || roleId(b.promise) === 'star' ? 'star' : 'starter'; } else decommit(c, r);
  return '';
}
function decommit(c, r) {
  const b = onBoard(c, r.id); delete b.deal; delete b.joined; b.bond = Math.max(5, Math.round(b.bond - 15)); reopen(c.recruiting.class, r, c.season.day);
  addNews(c, `${r.name} has changed his mind and is looking around again`, { good: false });
}

/* ---------- yours: decision day ---------- */
const REASONS = { minutes: 'the minutes he’d get', role: 'the part he’d play in the offense', title: 'the chance to win', growth: 'how much better he’d get', money: 'the money', home: 'how close it is to home', academics: 'the education he’d get', bond: 'how well he knows the coach', stage: 'the size of the program', story: 'his own story', you: 'you, and what he’s heard about you' };
/** Who was on the table and what settled it, from your side: {hats: [team ids], why: a key of REASONS}. */
function decisionDay(c, r) {
  const b = onBoard(c, r.id) ?? { bond: SCOUT.start, nil: 0.75, promise: null, done: {} }, teams = new Map(c.league.teams.map((t) => [t.id, t])), was = r.commit, list = c.recruiting.class;
  const side = (id, bond) => { const t = teams.get(id), parts = id === c.teamId ? myFit(c, r, b) : fitParts(r, t, nextRoster(t, list).filter((p) => p !== r), { nil: rivalNil(r, id) }); return { id, bond, parts, you: id === c.teamId ? personalPull(c, r, b) : 0, story: storyPull(r, t, parts, bond), score: appeal(r, t, parts, bond) + (id === c.teamId ? personalPull(c, r, b) : 0) + taste(r, id) }; };
  r.commit = null; const all = r.after.filter(([id]) => id !== c.teamId).map(([id, bond]) => side(id, bond)), mine = side(c.teamId, b.bond); r.commit = was;
  const won = was === c.teamId, others = all.sort((x, y) => y.score - x.score), winner = won ? mine : others.find((x) => x.id === was) ?? others[0], next = won ? others[0] : mine; if (!winner || !next) return { hats: [was], why: null };
  const R = RECRUIT, gap = { bond: R.bond * (winner.bond - next.bond) / 50 * (r.cares === 'loyal' ? R.loyalBond : 1), stage: stage(r) * (teams.get(winner.id).level - teams.get(next.id).level), story: winner.story - next.story, you: winner.you - next.you };
  for (const k of ['minutes', 'role', 'title', 'growth', 'money', 'home', 'academics']) gap[k] = R.weigh * (k === r.cares ? R.cares : k === r.second ? R.second : R.other) * (winner.parts[k] - next.parts[k]);
  const hats = [was, ...[...others.map((x) => x.id), ...(b.offer || won ? [c.teamId] : [])].filter((id) => id !== was)]; if (!won && b.offer && hats.indexOf(c.teamId) > 2) hats.splice(2, 0, c.teamId);
  return { hats: [...new Set(hats)].slice(0, 3), why: Object.entries(gap).sort((x, y) => y[1] - x[1])[0][0] };
}
