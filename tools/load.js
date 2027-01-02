/* Loads the sim for Node: the scripts from js/ that don't touch the page, in the order the page loads them. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const SIM = ["util", "rules", "names", "packages", "staff", "injuries", "arena", "form", "league", "skills", "tactics", "spots", "growth", "academics", "people", "portal", "recruits", "character", "rivals", "realign", "engine", "events", "season"];
const source = [...SIM, "link", "career", "talks", "money", "boosters", "recruiting", "hiring", "history", "gameday", "jobs", "scheduling", "stories"].map(f => fs.readFileSync(path.join(__dirname, "..", "js", f + ".js"), "utf8")).join("\n");
const names = [...source.matchAll(/^(?:const|function|class) ([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
// No page, clock or other outside object is passed in, so a sim file that reached for one would fail here.
module.exports = vm.runInThisContext(`(function () { ${source}\nreturn { ${names.join(", ")} }; })`, { filename: "sim.js" })();
module.exports.SIM_FILES = SIM;
