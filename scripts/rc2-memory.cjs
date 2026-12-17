// Test-only preload. Only emit resource measurements, never URLs or request content.
const {
  PerformanceObserver,
  monitorEventLoopDelay,
} = require("node:perf_hooks");
const { readFileSync, existsSync } = require("node:fs");
if (process.env.APP_ENV !== "test" || process.env.CRM_V2 !== "enabled")
  throw Error("Test only");
const loop = monitorEventLoopDelay({ resolution: 20 });
loop.enable();
let gc = 0,
  ms = 0,
  pause = 0;
new PerformanceObserver((list) => {
  for (const e of list.getEntries()) {
    gc++;
    ms += e.duration;
    pause = Math.max(pause, e.duration);
  }
}).observe({ entryTypes: ["gc"] });
const root = "/sys/fs/cgroup/";
function metric(v2, v1) {
  const path = root + "memory." + v2;
  return +readFileSync(
    existsSync(path) ? path : root + "memory/memory." + v1,
    "utf8",
  );
}
function sample() {
  const mib = (b) => +(b / 1048576).toFixed(2);
  const mem = Object.fromEntries(
    Object.entries(process.memoryUsage()).map(([k, v]) => [k, mib(v)]),
  );
  console.log(
    "sample",
    JSON.stringify({
      at: Date.now(),
      ...mem,
      container: mib(metric("current", "usage_in_bytes")),
      peak: mib(metric("peak", "max_usage_in_bytes")),
      gc,
      ms: +ms.toFixed(3),
      pause: +pause.toFixed(3),
      lag: +(loop.percentile(99) / 1e6).toFixed(2),
      modules: Object.keys(require.cache).length,
    }),
  );
  gc = ms = pause = 0;
  loop.reset();
}
setInterval(sample, 5000).unref();
sample();
