// Run against a local production build with demo data: node scripts/load-local.mjs 3000 100
import { Agent, get } from "node:http";
import { setTimeout as delay } from "node:timers/promises";

const port = Number(process.argv[2] || 3000);
const rate = Number(process.argv[3] || 100);
if (!Number.isFinite(rate) || rate <= 0)
  throw Error("Expected requests per second");
const agent = new Agent({ keepAlive: true, maxSockets: 64 });
function request(path, expected) {
  return new Promise((resolve, reject) => {
    const req = get({ hostname: "127.0.0.1", port, path, agent }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (body += chunk));
      res.on("error", reject);
      res.on("end", () => {
        if (res.statusCode === 200 && body.includes(expected)) resolve();
        else
          reject(Error(`Unexpected response from ${path}: ${res.statusCode}`));
      });
    });
    req.setTimeout(15000, () => req.destroy(Error("Timeout")));
    req.on("error", reject);
  });
}

try {
  for (const [path, expected] of [
    ["/", "Coming up"],
    ["/singularity-hack", "Find your team"],
    ["/api/track-availability", "FinTech"],
  ]) {
    await request(path, expected);
    const start = performance.now();
    const times = [];
    let errors = 0;
    await Promise.all(
      Array.from({ length: 1000 }, async (_, i) => {
        const scheduled = start + (i * 1000) / rate;
        await delay(Math.max(0, scheduled - performance.now()));
        try {
          await request(path, expected);
          // Include time queued for a socket and delays in the test client.
          times.push(performance.now() - scheduled);
        } catch (error) {
          if (!errors++) console.error(error);
          process.exitCode = 1;
        }
      }),
    );
    times.sort((a, b) => a - b);
    const p95 = times[Math.ceil(times.length * 0.95) - 1];
    console.log(path, {
      rate,
      completed: times.length,
      errors,
      p95ms: Math.round(p95),
      elapsedMs: Math.round(performance.now() - start),
    });
  }
} finally {
  agent.destroy();
}
