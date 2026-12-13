interface RequestSample {
  route: string;
  durationMs: number;
  status: number;
  ts: number;
}

const MAX_SAMPLES = 500;

const globalMetrics = globalThis as typeof globalThis & {
  __skillswapMetrics?: {
    totalRequests: number;
    errorRequests: number;
    startedAt: number;
    samples: RequestSample[];
  };
};

function getStore() {
  if (!globalMetrics.__skillswapMetrics) {
    globalMetrics.__skillswapMetrics = {
      totalRequests: 0,
      errorRequests: 0,
      startedAt: Date.now(),
      samples: [],
    };
  }
  return globalMetrics.__skillswapMetrics;
}

export function recordApiMetric(route: string, durationMs: number, status: number): void {
  const store = getStore();
  store.totalRequests += 1;
  if (status >= 500) store.errorRequests += 1;
  store.samples.push({
    route,
    durationMs: Math.max(0.1, Number(durationMs.toFixed(2))),
    status,
    ts: Date.now(),
  });
  if (store.samples.length > MAX_SAMPLES) {
    store.samples.splice(0, store.samples.length - MAX_SAMPLES);
  }
}

export function getRuntimePerformanceStats() {
  const store = getStore();
  const mem = process.memoryUsage();
  const durations = store.samples.map((s) => s.durationMs).sort((a, b) => a - b);

  const avgMs =
    durations.length > 0
      ? Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2))
      : 0;
  const p95Ms =
    durations.length > 0
      ? durations[Math.min(durations.length - 1, Math.floor(durations.length * 0.95))]
      : 0;

  return {
    uptimeSeconds: Math.floor((Date.now() - store.startedAt) / 1000),
    totalTrackedRequests: store.totalRequests,
    serverErrors: store.errorRequests,
    avgLatencyMs: avgMs,
    p95LatencyMs: p95Ms,
    heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
    rssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
    recentSamples: store.samples.slice(-12).reverse(),
  };
}
