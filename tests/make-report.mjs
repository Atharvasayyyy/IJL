// Builds ../TEST_REPORT.md from results/results.json, results/extra.json (mismatches, permission
// table, TEST- orders) and report-notes.md (bugs, gaps, fix order — written by hand after the run).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib.mjs";

const results = JSON.parse(readFileSync(join(ROOT, "results", "results.json"), "utf8"));
const extra = existsSync(join(ROOT, "results", "extra.json")) ? JSON.parse(readFileSync(join(ROOT, "results", "extra.json"), "utf8")) : {};
const notes = readFileSync(join(ROOT, "report-notes.md"), "utf8");
const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ").replace(/</g, "&lt;");
const icon = (s) => (s === true ? "✅ Pass" : s === false ? "❌ Fail" : "⚪ Not tested");

const NAMES = {
  "Part 0": "0. Pre-flight",
  setup: "Setup (test backend)",
  "Part 1": "1. Login & users",
  "Part 2": "2. Masters & settings",
  "Part 3": "3. Booking (as Counter)",
  "Part 4": "4. Supabase",
  "Part 5": "5. Job card & QR",
  "Part 6": "6. Full production flow",
  "Part 7": "7. Exceptions",
  "Part 8": "8. Delays",
  "Part 9": "9. Dashboards",
  "Part 10": "10. Lists and reports",
  "Part 11": "11. Permissions",
  "Part 12": "12. Robustness",
  "Part 13": "13. Mobile",
  "Part 14": "14. Cleanup",
  restore: "Settings restore (end of run)",
};
const order = Object.keys(NAMES);
const parts = [...new Set(results.map((r) => r.part))].sort((a, b) => order.indexOf(a) - order.indexOf(b));
const tot = { pass: 0, fail: 0, skip: 0 };
for (const r of results) tot[r.status === true ? "pass" : r.status === false ? "fail" : "skip"]++;

let md = notes.replace("{{TOTALS}}", `**${results.length} checks: ${tot.pass} passed, ${tot.fail} failed, ${tot.skip} not tested** (${Math.round((tot.pass / (tot.pass + tot.fail)) * 100)}% of the checks that ran passed).`);

let partSummary = "| Part | Pass | Fail | Not tested |\n|---|---|---|---|\n";
for (const p of parts) {
  const rs = results.filter((r) => r.part === p);
  partSummary += `| ${NAMES[p] ?? p} | ${rs.filter((r) => r.status === true).length} | ${rs.filter((r) => r.status === false).length} | ${rs.filter((r) => r.status === null).length} |\n`;
}
md = md.replace("{{PART_SUMMARY}}", partSummary);

let tables = "";
for (const p of parts) {
  tables += `\n### ${NAMES[p] ?? p}\n\n| Test | Expected | Actual | Status | Screenshot |\n|---|---|---|---|---|\n`;
  for (const r of results.filter((r) => r.part === p))
    tables += `| ${esc(r.test)} | ${esc(r.expected)} | ${esc(r.actual)} | ${icon(r.status)} | ${r.shot ? `[png](${r.shot})` : ""} |\n`;
}
md = md.replace("{{PART_TABLES}}", tables);

let mm = "| Where | Number | Database | Screen |\n|---|---|---|---|\n";
for (const m of extra.mismatches ?? []) mm += `| ${esc(m.where)} | ${esc(m.metric)} | ${m.db} | ${m.ui} |\n`;
if (!(extra.mismatches ?? []).length) mm += "| — | No mismatches found | | |\n";
md = md.replace("{{MISMATCHES}}", mm);

const roles = ["Admin", "Counter", "Workshop", "Viewer"];
let perm = `| Action | ${roles.join(" | ")} |\n|---|${roles.map(() => "---").join("|")}|\n`;
const actions = [...new Set((extra.permissionTable ?? []).map((t) => t.action))];
for (const a of actions)
  perm += `| ${a} | ${roles
    .map((r) => {
      const t = extra.permissionTable.find((x) => x.action === a && x.role === r);
      return t ? `${t.got ? "allowed" : "refused"}${t.got === t.expected ? "" : " ❌ (expected " + (t.expected ? "allowed" : "refused") + ")"}` : "—";
    })
    .join(" | ")} |\n`;
md = md.replace("{{PERMISSIONS}}", perm);
md = md.replace("{{TEST_ORDERS}}", (extra.testOrders ?? []).map((o) => "- " + o).join("\n") || "- (none listed)");
writeFileSync(join(ROOT, "..", "TEST_REPORT.md"), md);
console.log("TEST_REPORT.md written:", results.length, "checks");
