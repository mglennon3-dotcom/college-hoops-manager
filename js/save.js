"use strict";
/* Saves, in the browser's IndexedDB on this device. "list" holds a line per career; each career sits under "c:<id>". */
const DB = {
  db: null,
  open() {
    return new Promise(res => {
      try {
        const r = indexedDB.open("college-hoops-manager", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("s");
        r.onsuccess = () => { DB.db = r.result; res(true); };
        r.onerror = () => res(false);
      } catch (e) { res(false); }  // private modes can refuse storage
    });
  },
  run(mode, f) {
    return new Promise((res, rej) => {
      if (!DB.db) { rej(new Error("no storage")); return; }
      const t = DB.db.transaction("s", mode), q = f(t.objectStore("s"));
      t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error);
    });
  },
  get: k => DB.run("readonly", s => s.get(k)),
  put: (k, v) => DB.run("readwrite", s => s.put(v, k)),
  del: k => DB.run("readwrite", s => s.delete(k)),
};
let SAVES = [];
const saveLine = c => {
  const t = careerTeam(c), r = c.season.records[c.teamId];
  return { id: c.id, coach: c.coach, school: t.school, nickname: t.nickname, color: t.color, year: c.startYear, day: c.season.day, record: `${r.wins}-${r.losses}`, done: c.season.done, saved: Date.now() };
};
async function loadSaves() { SAVES = (DB.db && await DB.get("list").catch(() => null)) || []; }
async function saveCareer(c) {
  try {
    await DB.put(`c:${c.id}`, c);
    SAVES = [saveLine(c), ...SAVES.filter(s => s.id !== c.id)];
    await DB.put("list", SAVES);
    return true;
  } catch (e) { return false; }
}
async function deleteCareer(id) {
  SAVES = SAVES.filter(s => s.id !== id);
  await DB.put("list", SAVES); await DB.del(`c:${id}`); await DB.del(`live:${id}`);
}
const newId = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
