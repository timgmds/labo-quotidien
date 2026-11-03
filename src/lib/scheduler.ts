import { startPipeline } from "./pipeline";
import { runningRun, successfulRunForDay } from "./repo";
import { getSettings } from "./settings";
import { dayOf, hourOf } from "./utils";

declare global {
  var __laboScheduler: NodeJS.Timeout | undefined;
}

/**
 * Pilote automatique : vérifie chaque minute s'il faut lancer le pipeline du jour.
 * Rattrape automatiquement un jour manqué si l'app était éteinte à l'heure prévue.
 */
export function startScheduler() {
  if (globalThis.__laboScheduler || process.env.LABO_SCHEDULER === "off") return;
  const tick = () => {
    try {
      const s = getSettings();
      if (!s.autopilot) return;
      if (hourOf() < s.runHour) return;
      const day = dayOf();
      if (successfulRunForDay(day) || runningRun()) return;
      // Pas plus d'une tentative automatique par heure en cas d'échec répété.
      const lastAttempt = globalThis.__laboLastAttempt ?? 0;
      if (Date.now() - lastAttempt < 60 * 60_000) return;
      globalThis.__laboLastAttempt = Date.now();
      const id = startPipeline("cron");
      console.log(`[labo] Pilote automatique : pipeline #${id} lancé pour le ${day}.`);
    } catch (err) {
      console.error("[labo] Pilote automatique :", err);
    }
  };
  globalThis.__laboScheduler = setInterval(tick, 60_000);
  setTimeout(tick, 15_000);
  console.log("[labo] Pilote automatique armé (vérification chaque minute).");
}

declare global {
  var __laboLastAttempt: number | undefined;
}
