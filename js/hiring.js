"use strict";
/* Hiring, contracts and firing. Works on a career (see js/career.js); other schools just change a few people every summer.
   A member of staff is {id, name, ratings, experience, salary} (js/staff.js). Yours also have
     years   seasons left on the contract, this one included until the season ends
     hidden  {potential}: the average rating this person could reach. Never shown; an interview gives a feel for it, see promise()
     trait   a key of TRAITS; ties = the state whose recruits know this coach; alum = true for one of your old players; interim
   c.market = {key, interviews, list: [candidate]}: a candidate is a member of staff plus {job, from: a school's id or null,
     ask, met: true once interviewed}. c.alums = players of yours who might coach one day: {name, iq, leadership, home, year}. */
const HIRING = {
  /** Candidates for each job in the spring and during the season, and how many interviews you have time for. */
  spring: 5, season: 2, interviews: { spring: 8, season: 3 },
  /** How far off a first impression is, in rating points. */
  doubt: 11,
  /** Program quality in points per 100 possessions for one deviation of level: what makeStaff expects. */
  quality: 65, spread: 0.85,
  pay: 120_000, byAbility: 0.55, byProgram: 1.95, least: 30_000,
  /** Salaries you can offer, as a share of what someone asks, and how many years. */
  offers: [0.85, 1, 1.15, 1.3, 1.5], years: [1, 2, 3, 4],
  /** Log odds of a yes: a fair offer, each 10% of pay, a step up in level, closeness to home, an old player, and leaving a school he's loyal to. */
  yes: 0.9, perPay: 7, perLevel: 3.2, home: 0.7, alum: 1.5, loyal: -1.3, perYear: 0.25,
  /** Someone far better than a program usually gets wants a bigger stage: log odds lost per deviation beyond this many above its usual. */
  tooGood: 1.5, above: 0.8,
  /** Letting someone go costs this share of what's left on the contract. */
  buyout: 0.5,
  interim: [30, 42], interimPay: 40_000,
  /** What a bigger school's offer adds to pay, and the chance each spring for someone clearly better than your usual. */
  poach: 0.22, poachMore: 1.3, retire: 34, churn: 0.11,
  /** Room to improve for someone starting out, in rating points, how it varies, and the experience by which it's usually gone. */
  room: 7, roomSpread: 5, settled: 16,
  /** Share of what's left that's learned each summer, how much quicker for a learner, and what the last years take away. */
  learns: 0.2, learner: 1.7, old: 24, fades: 0.7, summer: 1,
  /** How far off your feel for somebody's ceiling can be, in rating points. It's surer about people who've been around. */
  feel: 4,
};
/** What kind of person: how likely to be tempted away. Someone still learning gets there faster. */
const TRAITS = {
  steady: { name: 'Steady', what: 'does the job and asks for little', chance: 0.34, tempt: 1, }, loyal: { name: 'Loyal', what: 'hard to tempt away', chance: 0.18, tempt: 0.3 },
  ambitious: { name: 'Ambitious', what: 'good programs attract them, and bigger ones tempt them away', chance: 0.18, tempt: 2 }, learner: { name: 'Still learning', what: 'works at it, and improves faster', chance: 0.15, tempt: 1 },
  connected: { name: 'Well connected', what: 'recruits back home know the name', chance: 0.15, tempt: 1.1 },
};
const staffLevel = (x) => { const v = Object.values(x.ratings); return v.reduce((a, b) => a + b, 0) / v.length; };
const roundPay = (n) => Math.max(HIRING.least, Math.round(n / 5000) * 5000);
/** What someone this good costs at a program of this level. */
const staffPay = (x, level) => roundPay(HIRING.pay * exp(HIRING.byAbility * dev(staffLevel(x)) + HIRING.byProgram * level));
/** Trait and ties, the same for a person wherever they work. */
function personal(seed, x) {
  const rng = new Rng(`person|${seed}|${x.id}|${x.name}`); let roll = rng.next();
  x.trait ??= Object.keys(TRAITS).find((k) => (roll -= TRAITS[k].chance) < 0) ?? 'steady'; x.ties ??= pickState(rng); return ceiling(seed, x);
}
/** Gives a person the hidden ceiling, the same whenever it's asked for. Most of the room is in the early years. */
function ceiling(seed, x) {
  if (x.hidden) return x;
  const H = HIRING, rng = new Rng(`ceiling|${seed}|${x.id}|${x.name}`), young = Math.max(0, 1 - x.experience / H.settled);
  x.hidden = { potential: clamp(Math.round(staffLevel(x) + Math.max(0, rng.normal(H.room * young, H.roomSpread * Math.sqrt(young)))), 1, 95) }; return x;
}
/** Your feel for how much better someone could get: a word, now and then the wrong one. Yours after a season together, others after an interview. */
function promise(c, x) {
  ceiling(c.league.seed, x); const room = x.hidden.potential - staffLevel(x) + new Rng(`feel|${c.teamId}|${x.id}|${x.name}`).normal(0, HIRING.feel * clamp(1.2 - x.experience / 20, 0.2, 1));
  return room > 8 ? 'Could become one of the best' : room > 3.5 ? 'Has room to grow' : 'About as good now as they’ll get';
}
const onePerson = (rng, id, job, level) => { const x = makeStaff(rng, id, HIRING.quality * level)[job]; return { ...x, id }; };
const staffSum = (team) => Object.values(team.staff).reduce((a, x) => a + x.salary, 0);
/** Gives your staff contracts when a career starts. */
function startContracts(c) {
  const team = careerTeam(c), rng = new Rng(`contracts|${c.league.seed}|${team.id}`);
  for (const job of STAFF_JOBS) Object.assign(personal(c.league.seed, team.staff[job]), { years: rng.int(1, 3) });
  c.money.staffBill = staffSum(team); c.money.year.buyouts ??= 0; c.alums ??= []; refreshMarket(c);
}

/* ---------- changing who's on the staff ---------- */
/** Keeps the staff as it was, so this season's games still play back the same. */
function rememberStaff(c, team) { (c.season.staffWas ??= []).push({ day: c.season.day, team: team.id, staff: structuredCopy(team.staff) }); }
const structuredCopy = (x) => JSON.parse(JSON.stringify(x));
/** Puts somebody in a job at your school. Only the rest of this season is paid at the new rate. */
function setStaff(c, job, person) {
  const team = careerTeam(c), before = staffSum(team), left = c.season.done ? 0 : 1 - Math.min(1, c.season.day / MONEY.seasonDays);
  rememberStaff(c, team); team.staff = { ...team.staff, [job]: person }; c.money.staffBill = Math.round(c.money.staffBill + left * (staffSum(team) - before));
}
function interimFor(c, job) {
  const rng = new Rng(`interim|${c.id}|${c.startYear}|${c.season.day}|${job}`), x = onePerson(rng, `i${c.startYear}-${c.season.day}-${job}`, job, 0);
  for (const k in x.ratings) x.ratings[k] = rng.int(...HIRING.interim); return Object.assign(personal(c.league.seed, x), { experience: rng.int(1, 3), salary: HIRING.interimPay, years: 1, interim: true });
}
const buyoutOf = (x) => (x.interim ? 0 : roundMoney(HIRING.buyout * x.salary * x.years));
/** When your recruiting coach goes, so do some of the friendships. */
function afterLeaving(c, job) {
  if (job === 'recruiting') for (const b of Object.values(c.recruiting.board)) b.bond = Math.max(0, Math.round(b.bond - 8));
  if (job === 'development') for (const p of roster(c)) changeMood(c, p.id, -2);
}
function letGo(c, job) {
  const x = careerTeam(c).staff[job], cost = buyoutOf(x); if (x.interim) return 'The interim is only holding the job.';
  if (cost > spendable(c)) return 'You can’t afford to pay out the contract.';
  c.money.year.buyouts = (c.money.year.buyouts ?? 0) + cost; setStaff(c, job, interimFor(c, job)); afterLeaving(c, job); closeStaffMail(c, job);
  addNews(c, `${x.name} is out as ${STAFF_LABELS[job].toLowerCase()}`); return '';
}
/** What's left for NIL next season if the staff cost this much more a year. */
const nilAfter = (c, extra) => nilMost(c) - extra;

/* ---------- the market ---------- */
const marketPhase = (c) => (c.season.done ? 'spring' : 'season');
const marketKey = (c) => `${c.startYear}|${c.season.done ? 'spring' : c.season.day < 60 ? 'fall' : 'winter'}`;
/** Who's available now: people out of work, others' staff in the spring, and now and then an old player of yours. */
function refreshMarket(c) {
  const key = marketKey(c); if (c.market?.key === key) return;
  const rng = new Rng(`market|${c.id}|${key}`), phase = marketPhase(c), team = careerTeam(c), list = [], n = HIRING[phase];
  const add = (job, x, from = null) => { personal(c.league.seed, x); const level = from ? c.league.teams.find((t) => t.id === from).level : team.level; list.push({ ...structuredCopy(x), job, from, ask: staffPay(x, (team.level + level) / 2) }); };
  for (const job of STAFF_JOBS) {
    const others = phase === 'spring' ? rng.shuffle(c.league.teams.filter((t) => t.id !== c.teamId && t.level < team.level + 0.25 && t.level > team.level - 0.6)).slice(0, 2) : [];
    for (const t of others) add(job, t.staff[job], t.id);
    for (let i = others.length; i < n; i++) add(job, onePerson(rng, `m${key.replace('|', '')}-${job}-${i}`, job, team.level + rng.normal(phase === 'spring' ? 0 : -0.1, 0.25)));
  }
  if (phase === 'spring') for (const a of (c.alums ?? []).filter((x) => c.startYear - x.year >= 2).slice(0, 2)) {
    const job = rng.pick(['offense', 'defense', 'recruiting', 'development']), x = onePerson(rng, `a${a.year}-${a.name.replace(/\W/g, '')}`, job, team.level); for (const k in x.ratings) x.ratings[k] = clamp(Math.round(0.5 * a.iq + 0.3 * a.leadership + 10 + rng.normal(0, 5)), 25, 80);
    add(job, { ...x, name: a.name, experience: 1, trait: rng.chance(0.5) ? 'learner' : 'loyal', ties: a.home }); Object.assign(list.at(-1), { alum: true, ask: roundPay(0.7 * list.at(-1).ask) });
  }
  c.market = { key, interviews: HIRING.interviews[phase], list };
}
/** What you can tell about a candidate: {rating: [low, high]}, exact after an interview. */
function candidateView(c, x) {
  return Object.fromEntries(Object.entries(x.ratings).map(([k, v]) => { if (x.met) return [k, [v, v]]; const e = HIRING.doubt, at = v + e * clamp(new Rng(`first|${c.teamId}|${x.id}|${k}`).normal(0, 0.6), -0.95, 0.95); return [k, [clamp(Math.round(at - e), 1, 99), clamp(Math.round(at + e), 1, 99)]]; }));
}
function interview(c, id) {
  const M = c.market, x = M.list.find((y) => y.id === id); if (!x || x.met) return ''; if (M.interviews <= 0) return 'You have no interviews left.';
  M.interviews--; x.met = true; return '';
}
/** Chance that a candidate says yes to {pay: a share of what he asks, years}. */
function hireChance(c, x, { pay, years }) {
  const H = HIRING, team = careerTeam(c), from = x.from ? c.league.teams.find((t) => t.id === x.from).level : team.level - 0.1, T = x.trait;
  const extra = Math.max(0, dev(staffLevel(x)) - 0.025 * H.quality * team.level - H.above);
  return clamp(logistic(H.yes - (x.alum ? 0 : H.tooGood * extra) + H.perPay * (pay - 1) * (T === 'ambitious' ? 0.7 : 1) + H.perLevel * (team.level - from) * (T === 'ambitious' ? 1.7 : 1) + H.home * (x.ties === team.place.state ? 1 : 0) + (x.alum ? H.alum : 0) + (x.from && T === 'loyal' ? H.loyal : 0) + H.perYear * (years - 2)), 0.02, 0.98);
}
/** Why you can't make this offer, or "". */
function hireProblem(c, x, { pay }) {
  const now = careerTeam(c).staff[x.job], salary = roundPay(pay * x.ask), left = c.season.done ? 0 : 1 - Math.min(1, c.season.day / MONEY.seasonDays), cost = buyoutOf(now) + Math.max(0, left * (salary - now.salary));
  if (cost > spendable(c)) return 'Not enough money this season.';
  return nilAfter(c, salary - now.salary) < 0 ? 'The school won’t sign off on that salary.' : '';
}
/** Makes an offer. One try each. Returns {no: why not} or {yes: true | false}. */
function makeHire(c, id, offer) {
  const x = c.market.list.find((y) => y.id === id); if (!x) return { no: 'Too late.' };
  const no = hireProblem(c, x, offer); if (no) return { no };
  const yes = new Rng(`hire|${c.id}|${c.market.key}|${id}`).chance(hireChance(c, x, offer)); c.market.list = c.market.list.filter((y) => y !== x); if (!yes) return { yes };
  const old = careerTeam(c).staff[x.job]; c.money.year.buyouts = (c.money.year.buyouts ?? 0) + buyoutOf(old);
  const { job, from, ask: _a, met: _m, ...person } = x; setStaff(c, job, { ...person, salary: roundPay(offer.pay * x.ask), years: offer.years });
  if (!old.interim) afterLeaving(c, job); closeStaffMail(c, job);
  if (from) { const t = c.league.teams.find((y) => y.id === from); rememberStaff(c, t); t.staff = { ...t.staff, [job]: newcomer(c, t, job) }; }
  c.alums = (c.alums ?? []).filter((a) => !(x.alum && a.name === x.name)); addNews(c, `${x.name} joins you as ${STAFF_LABELS[job].toLowerCase()}`, { good: true });
  return { yes };
}
const newcomer = (c, t, job) => onePerson(new Rng(`newcomer|${c.id}|${c.startYear}|${t.id}|${job}`), `${t.id}-${job}-${c.startYear}`, job, t.level);

/* ---------- contracts ---------- */
/** What one of yours wants for a new contract. */
const newPay = (c, job) => { const team = careerTeam(c), x = team.staff[job]; return Math.max(roundPay(0.95 * x.salary), roundPay(staffPay(x, team.level) * (c.money.result === 'beat' ? 1.08 : 1))); };
function extendStaff(c, job, years = 2) {
  const x = careerTeam(c).staff[job], salary = newPay(c, job); if (x.interim) return 'The interim is only holding the job.'; if (x.years > 1) return 'Not until the contract is nearly up.';
  if (nilAfter(c, salary - x.salary) < 0) return 'The school won’t sign off on that salary.';
  setStaff(c, job, { ...x, salary, years: x.years + years }); closeStaffMail(c, job, 'kept'); return '';
}
/** The season is over: contracts run down, some are up, and bigger schools call. */
function staffSpring(c) {
  const team = careerTeam(c), rng = new Rng(`staffspring|${c.id}|${c.startYear}`); rememberStaff(c, team); refreshMarket(c);
  for (const job of STAFF_JOBS) {
    const x = (team.staff[job] = { ...team.staff[job], years: team.staff[job].years - 1 }); if (x.interim) { send(c, { kind: 'staff', title: `You need ${/^[AO]/.test(STAFF_LABELS[job]) ? 'an' : 'a'} ${STAFF_LABELS[job].toLowerCase()}`, about: 'open', job, name: x.name, answer: null }); continue; }
    if (x.experience >= HIRING.retire && rng.chance(0.3)) { send(c, { kind: 'staff', title: `${x.name} is retiring`, about: 'retire', job, name: x.name, answer: 'left' }); setStaff(c, job, interimFor(c, job)); afterLeaving(c, job); continue; }
    if (x.years <= 0) { send(c, { kind: 'staff', title: `${x.name}’s contract is up`, about: 'contract', job, name: x.name, answer: null }); continue; }
    const good = (staffLevel(x) - 50) / 10 - HIRING.quality * 0.025 * team.level, bigger = c.league.teams.filter((t) => t.level > team.level + 0.12); if (!bigger.length) continue;
    if (rng.chance(clamp(HIRING.poach * (0.5 + good) * TRAITS[x.trait].tempt * (c.money.result === 'beat' ? 1.5 : 1), 0, 0.6))) { const to = rng.pick(bigger); send(c, { kind: 'staff', title: `${to.school} wants ${x.name}`, about: 'poach', job, name: x.name, to: to.id, pay: roundPay(HIRING.poachMore * Math.max(x.salary, staffPay(x, team.level))), answer: null }); }
  }
}
function closeStaffMail(c, job, answer = 'done') { for (const m of c.inbox) if (m.kind === 'staff' && m.job === job && m.answer === null) m.answer = answer; }
/** Chance to keep someone a bigger school wants: by matching the money, or just by asking. */
const keepChance = (x, option) => clamp({ match: 0.78, ask: 0.36 }[option] + (x.trait === 'loyal' ? 0.3 : x.trait === 'ambitious' ? -0.18 : 0), 0.05, 0.98);
function answerStaff(c, id, option) {
  const m = c.inbox.find((y) => y.id === id); if (!m || m.kind !== 'staff' || m.answer !== null) return '';
  const team = careerTeam(c), x = team.staff[m.job];
  if (m.about === 'contract') {
    if (option === 'go') { m.answer = 'left'; setStaff(c, m.job, interimFor(c, m.job)); afterLeaving(c, m.job); return ''; }
    return extendStaff(c, m.job, +option);
  }
  if (m.about === 'poach') {
    if (option === 'match' && nilAfter(c, m.pay - x.salary) < 0) return 'The school won’t sign off on that salary.';
    if (option !== 'go' && new Rng(`keep|${c.id}|${c.startYear}|${m.job}`).chance(keepChance(x, option))) { m.answer = 'kept'; if (option === 'match') setStaff(c, m.job, { ...x, salary: m.pay, years: Math.max(2, x.years) }); return ''; }
    leaveFor(c, m); return '';
  }
  return '';
}
function leaveFor(c, m) {
  const x = careerTeam(c).staff[m.job], to = c.league.teams.find((t) => t.id === m.to), { years: _y, ...person } = x; m.answer = 'left'; rememberStaff(c, to); to.staff = { ...to.staff, [m.job]: { ...person, salary: m.pay } };
  setStaff(c, m.job, interimFor(c, m.job)); afterLeaving(c, m.job); addNews(c, `${x.name} leaves you for ${to.school}`, { good: false });
}
/** Before the new season: anything you left open is settled, and a job nobody filled goes to someone from the market. */
function settleStaff(c) {
  for (const m of c.inbox.filter((y) => y.kind === 'staff' && y.answer === null)) {
    if (m.about === 'contract' && extendStaff(c, m.job, 2)) { m.answer = 'left'; setStaff(c, m.job, interimFor(c, m.job)); }
    if (m.about === 'poach') { if (new Rng(`silent|${c.id}|${c.startYear}|${m.job}`).chance(0.6)) leaveFor(c, m); else m.answer = 'kept'; }
    m.answer ??= 'done';
  }
  const team = careerTeam(c);
  for (const job of STAFF_JOBS) if (team.staff[job].interim) {
    const x = c.market.list.filter((y) => y.job === job && !y.from).sort((a, b) => a.ask - b.ask)[0]; if (!x || nilAfter(c, x.ask - team.staff[job].salary) < 0) continue;
    c.market.list = c.market.list.filter((y) => y !== x); const { job: _j, from: _f, ask, met: _m, ...person } = x; setStaff(c, job, { ...person, salary: ask, years: 1 });
    send(c, { kind: 'staff', title: `The school hired ${x.name}`, about: 'filled', job, name: x.name, answer: 'done' });
  }
}
/** A year older, everywhere: people move towards their ceiling or slow down, and other schools change a few. Returns how yours changed: [{job, name, before, after}]. */
function staffSummer(c) {
  const rng = new Rng(`staffsummer|${c.id}|${c.startYear}`), out = [];
  for (const t of c.league.teams) for (const job of STAFF_JOBS) {
    const mine = t.id === c.teamId, x = t.staff[job]; if (!mine && (rng.chance(HIRING.churn) || (x.experience > HIRING.retire && rng.chance(0.3)))) { t.staff = { ...t.staff, [job]: newcomer(c, t, job) }; continue; }
    ceiling(c.league.seed, x); const H = HIRING, left = Math.max(0, x.hidden.potential - staffLevel(x)), by = left * Math.min(0.6, H.learns * (x.trait === 'learner' ? H.learner : 1)) - (x.experience > H.old ? H.fades : 0), ratings = {};
    // Parts of a point are settled by chance, so slow learning still adds up.
    for (const [k, v] of Object.entries(x.ratings)) ratings[k] = clamp(Math.floor(v + by + rng.normal(0, H.summer) + rng.next()), 1, 99);
    const older = { ...x, ratings, experience: Math.min(40, x.experience + 1) }; if (mine && !x.interim) out.push({ job, name: x.name, before: Math.round(staffLevel(x)), after: Math.round(staffLevel(older)) }); t.staff = { ...t.staff, [job]: older };
  }
  return out;
}
/** Old players of yours with a head for the game, who might want a job in a few years. */
function rememberAlums(c, players) { c.alums = [...(c.alums ?? []), ...players.filter((p) => p.ratings.iq >= 56 && p.ratings.leadership >= 54).map((p) => ({ name: p.name, iq: p.ratings.iq, leadership: p.ratings.leadership, home: p.home, year: c.startYear }))].slice(-20); }
/** How warmly a recruit's state already thinks of your staff: bond at the first meeting. */
const staffTies = (c, r) => STAFF_JOBS.reduce((t, job) => { const x = careerTeam(c).staff[job]; return t + (x.ties === r.home ? (job === 'recruiting' ? 9 : 4) * (x.trait === 'connected' ? 1.6 : 1) : 0); }, 0);
