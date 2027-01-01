import { registerWorker } from "iii-sdk";
import { register } from "./worker.mjs";

const iii = registerWorker(process.env.III_URL, {
  workerName: "@membaseai/membase",
  workerDescription: "Long-term memory in Membase: search, save, and recall before each agent turn.",
});
register(iii)
  ?.ready()
  .then(
    () => console.log("[membase] recall before each turn is on"),
    (error) => console.warn(`[membase] recall before each turn is off: ${error.message}`),
  );

for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => iii.shutdown().finally(() => process.exit(0)));
