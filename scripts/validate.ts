// Validates the data folder and exits 1 on any error.
import { loadGraph } from "../src/lib/graph/load";
import { validateGraph } from "../src/lib/graph/validate";

const problems = validateGraph(loadGraph("data"));
for (const p of problems) console.log(`${p.level} ${p.id ?? ""}: ${p.message}`);
const errors = problems.filter((p) => p.level === "error").length;
console.log(`${problems.length} problems (${errors} errors)`);
process.exit(errors > 0 ? 1 : 0);
