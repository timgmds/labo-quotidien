/**
 * Vérifie l'intégration Claude : conversion des schémas JSON, puis (si une clé est présente) un appel minuscule.
 *
 *   npm run check:ai
 */
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { aiAvailable, aiPing, SCHEMAS } from "../src/lib/ai";
import { getSettings } from "../src/lib/settings";

async function main() {
  for (const [name, schema] of Object.entries(SCHEMAS)) {
    const fmt = betaZodOutputFormat(schema);
    console.log(`✔ schéma « ${name} » converti (${JSON.stringify(fmt.schema).length} caractères)`);
  }
  if (!aiAvailable()) {
    console.log("\n! Aucune clé : ajoute ANTHROPIC_API_KEY dans .env.local pour activer le mode IA.");
    return;
  }
  const settings = getSettings();
  const res = await aiPing(settings);
  console.log(`\n✔ ${res.model} répond (ok=${res.ok}, coût ${res.costUsd.toFixed(5)} $)`);
}

main().catch((err) => {
  console.error("✖", err instanceof Error ? err.message : err);
  process.exit(1);
});
