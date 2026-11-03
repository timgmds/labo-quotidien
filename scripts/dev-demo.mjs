// Lance le serveur de développement sur la base de démonstration (multi-plateforme).
import { spawn } from "node:child_process";
import path from "node:path";

const env = { ...process.env, LABO_DB_PATH: path.join(process.cwd(), "data", "demo.db"), LABO_SCHEDULER: "off" };
const child = spawn("npx", ["next", "dev", ...process.argv.slice(2)], { stdio: "inherit", env, shell: true });
child.on("exit", (code) => process.exit(code ?? 0));
