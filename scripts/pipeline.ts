/**
 * Lance le pipeline une fois, hors serveur web.
 * Utile pour un planificateur système (Planificateur de tâches Windows, cron, GitHub Actions).
 *
 *   npm run pipeline
 */
import { runPipeline } from "../src/lib/pipeline";

async function main() {
  const run = await runPipeline("cli");
  console.log(`\nRun #${run.id} : ${run.status} — ${run.log.length} étapes, coût IA ${run.usage.costUsd.toFixed(3)} $`);
  process.exit(run.status === "success" ? 0 : 1);
}

void main();
