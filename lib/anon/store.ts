// lib/anon/store.ts
// ----------------------------------------------------------------------------
// Persistence for anonymous quota + job state.
//
// Two interchangeable drivers behind one interface:
//
//   supabase  (default when SUPABASE_SERVICE_ROLE_KEY is present)
//             Durable and correct across multiple instances / serverless.
//             Requires the migration in supabase/migrations.
//
//   memory    (fallback / ANON_STORE_DRIVER=memory)
//             Process-local. Valid for single-instance deployments (this app
//             builds with output: "standalone") and for local development.
//             Quota is NOT shared between instances — documented limitation.
//
// The store is the ONLY place that knows how quota is recorded, so the
// authorization layer above it stays driver-agnostic.
// ----------------------------------------------------------------------------
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type AnonJobStatus = "processing" | "succeeded" | "failed";

export interface AnonJob {
  id: string;
  anonId: string;
  status: AnonJobStatus;
  resultUrl: string | null;
  errorCode: string | null;
  /** Epoch ms. */
  createdAt: number;
  /** Epoch ms. */
  updatedAt: number;
}

export interface StoredResult {
  body: Buffer;
  contentType: string;
}

export interface AnonStore {
  readonly driver: "supabase" | "memory";
  /** Number of consumed free restorations matching either quota key. */
  countUsage(
    keys: { anonId: string; ipHash: string },
    since: Date,
  ): Promise<number>;
  /**
   * Total consumed free restorations across ALL identities since `since`.
   * Backs the global hourly/daily budget that caps total anonymous spend.
   */
  countGlobalUsage(since: Date): Promise<number>;
  /** Reserve (pre-charge) one free restoration for this job. */
  reserveUsage(input: {
    jobId: string;
    anonId: string;
    ipHash: string;
  }): Promise<void>;
  /** Give the allowance back — used when OUR pipeline fails. */
  releaseUsage(jobId: string): Promise<void>;
  /**
   * Atomically claim a job id. `claimed: false` means this exact request was
   * already submitted (idempotency hit) and `existing` is the live job.
   */
  claimJob(input: {
    jobId: string;
    anonId: string;
    ipHash: string;
  }): Promise<{ claimed: boolean; existing: AnonJob | null }>;
  getJob(jobId: string): Promise<AnonJob | null>;
  updateJob(
    jobId: string,
    patch: { status: AnonJobStatus; resultUrl?: string; errorCode?: string },
  ): Promise<void>;
  /** Most recent still-running job for this identity, if any. */
  findActiveJob(anonId: string, since: Date): Promise<AnonJob | null>;
  /** Persist the finished image and return a URL the browser can fetch. */
  putResult(
    jobId: string,
    body: Buffer,
    contentType: string,
  ): Promise<string>;
  /** Only implemented by the memory driver (results are served by our route). */
  readResult?(jobId: string): Promise<StoredResult | null>;
}

const USAGE_TABLE = "anonymous_usage";
const JOBS_TABLE = "anonymous_jobs";
const RESULT_BUCKET = "restored_images";
const RESULT_PREFIX = "anonymous";

// ---------------------------------------------------------------------------
// Supabase driver
// ---------------------------------------------------------------------------

interface JobRow {
  id: string;
  anon_id: string;
  status: string;
  result_url: string | null;
  error_code: string | null;
  created_at: string;
  updated_at: string;
}

function rowToJob(row: JobRow): AnonJob {
  return {
    id: row.id,
    anonId: row.anon_id,
    status: (row.status as AnonJobStatus) ?? "processing",
    resultUrl: row.result_url,
    errorCode: row.error_code,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at ?? row.created_at).getTime(),
  };
}

class SupabaseAnonStore implements AnonStore {
  readonly driver = "supabase" as const;

  constructor(private readonly client: SupabaseClient) {}

  async countUsage(
    keys: { anonId: string; ipHash: string },
    since: Date,
  ): Promise<number> {
    const { count, error } = await this.client
      .from(USAGE_TABLE)
      .select("job_id", { count: "exact", head: true })
      .gte("created_at", since.toISOString())
      .or(`anon_id.eq.${keys.anonId},ip_hash.eq.${keys.ipHash}`);

    if (error) throw new Error(`usage lookup failed: ${error.message}`);
    return count ?? 0;
  }

  async countGlobalUsage(since: Date): Promise<number> {
    const { count, error } = await this.client
      .from(USAGE_TABLE)
      .select("job_id", { count: "exact", head: true })
      .gte("created_at", since.toISOString());

    if (error) throw new Error(`global usage lookup failed: ${error.message}`);
    return count ?? 0;
  }

  async reserveUsage(input: {
    jobId: string;
    anonId: string;
    ipHash: string;
  }): Promise<void> {
    const { error } = await this.client.from(USAGE_TABLE).insert({
      job_id: input.jobId,
      anon_id: input.anonId,
      ip_hash: input.ipHash,
    });
    // 23505 = already reserved by the same (idempotent) request — not an error.
    if (error && error.code !== "23505") {
      throw new Error(`usage reservation failed: ${error.message}`);
    }
  }

  async releaseUsage(jobId: string): Promise<void> {
    await this.client.from(USAGE_TABLE).delete().eq("job_id", jobId);
  }

  async claimJob(input: {
    jobId: string;
    anonId: string;
    ipHash: string;
  }): Promise<{ claimed: boolean; existing: AnonJob | null }> {
    const { error } = await this.client.from(JOBS_TABLE).insert({
      id: input.jobId,
      anon_id: input.anonId,
      ip_hash: input.ipHash,
      status: "processing",
    });

    if (!error) return { claimed: true, existing: null };

    if (error.code === "23505") {
      return { claimed: false, existing: await this.getJob(input.jobId) };
    }
    throw new Error(`job claim failed: ${error.message}`);
  }

  async getJob(jobId: string): Promise<AnonJob | null> {
    const { data, error } = await this.client
      .from(JOBS_TABLE)
      .select("*")
      .eq("id", jobId)
      .maybeSingle();

    if (error) throw new Error(`job lookup failed: ${error.message}`);
    return data ? rowToJob(data as JobRow) : null;
  }

  async updateJob(
    jobId: string,
    patch: { status: AnonJobStatus; resultUrl?: string; errorCode?: string },
  ): Promise<void> {
    const { error } = await this.client
      .from(JOBS_TABLE)
      .update({
        status: patch.status,
        result_url: patch.resultUrl ?? null,
        error_code: patch.errorCode ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", jobId);

    if (error) throw new Error(`job update failed: ${error.message}`);
  }

  async findActiveJob(anonId: string, since: Date): Promise<AnonJob | null> {
    const { data, error } = await this.client
      .from(JOBS_TABLE)
      .select("*")
      .eq("anon_id", anonId)
      .eq("status", "processing")
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) throw new Error(`active job lookup failed: ${error.message}`);
    const row = data?.[0] as JobRow | undefined;
    return row ? rowToJob(row) : null;
  }

  async putResult(
    jobId: string,
    body: Buffer,
    contentType: string,
  ): Promise<string> {
    const path = `${RESULT_PREFIX}/${jobId}.png`;
    const { error } = await this.client.storage
      .from(RESULT_BUCKET)
      .upload(path, body, { contentType, upsert: true });

    if (error) throw new Error(`result upload failed: ${error.message}`);

    const { data } = this.client.storage.from(RESULT_BUCKET).getPublicUrl(path);
    return data.publicUrl;
  }
}

// ---------------------------------------------------------------------------
// Memory driver
// ---------------------------------------------------------------------------

interface MemoryState {
  usage: Map<string, { anonId: string; ipHash: string; createdAt: number }>;
  jobs: Map<string, AnonJob>;
  results: Map<string, { body: Buffer; contentType: string; createdAt: number }>;
}

const MEMORY_KEY = Symbol.for("phixl.anon.memoryStore");

function memoryState(): MemoryState {
  const globalScope = globalThis as Record<symbol, unknown>;
  if (!globalScope[MEMORY_KEY]) {
    globalScope[MEMORY_KEY] = {
      usage: new Map(),
      jobs: new Map(),
      results: new Map(),
    } satisfies MemoryState;
  }
  return globalScope[MEMORY_KEY] as MemoryState;
}

const MEMORY_RESULT_TTL_MS = 86_400_000; // 24h ceiling for in-process results
const MEMORY_MAX_RESULTS = 200;

class MemoryAnonStore implements AnonStore {
  readonly driver = "memory" as const;

  private sweep() {
    const state = memoryState();
    const now = Date.now();
    for (const [key, value] of state.results) {
      if (now - value.createdAt > MEMORY_RESULT_TTL_MS) state.results.delete(key);
    }
    while (state.results.size > MEMORY_MAX_RESULTS) {
      const oldest = state.results.keys().next().value;
      if (oldest === undefined) break;
      state.results.delete(oldest);
    }
    // Usage rows older than 7 days can never matter to any rolling window.
    for (const [key, value] of state.usage) {
      if (now - value.createdAt > 7 * 86_400_000) state.usage.delete(key);
    }
  }

  async countUsage(
    keys: { anonId: string; ipHash: string },
    since: Date,
  ): Promise<number> {
    this.sweep();
    let total = 0;
    for (const row of memoryState().usage.values()) {
      if (row.createdAt < since.getTime()) continue;
      if (row.anonId === keys.anonId || row.ipHash === keys.ipHash) total++;
    }
    return total;
  }

  async countGlobalUsage(since: Date): Promise<number> {
    this.sweep();
    let total = 0;
    for (const row of memoryState().usage.values()) {
      if (row.createdAt >= since.getTime()) total++;
    }
    return total;
  }

  async reserveUsage(input: {
    jobId: string;
    anonId: string;
    ipHash: string;
  }): Promise<void> {
    memoryState().usage.set(input.jobId, {
      anonId: input.anonId,
      ipHash: input.ipHash,
      createdAt: Date.now(),
    });
  }

  async releaseUsage(jobId: string): Promise<void> {
    memoryState().usage.delete(jobId);
  }

  async claimJob(input: {
    jobId: string;
    anonId: string;
    ipHash: string;
  }): Promise<{ claimed: boolean; existing: AnonJob | null }> {
    const state = memoryState();
    const existing = state.jobs.get(input.jobId);
    if (existing) return { claimed: false, existing };

    const now = Date.now();
    state.jobs.set(input.jobId, {
      id: input.jobId,
      anonId: input.anonId,
      status: "processing",
      resultUrl: null,
      errorCode: null,
      createdAt: now,
      updatedAt: now,
    });
    return { claimed: true, existing: null };
  }

  async getJob(jobId: string): Promise<AnonJob | null> {
    return memoryState().jobs.get(jobId) ?? null;
  }

  async updateJob(
    jobId: string,
    patch: { status: AnonJobStatus; resultUrl?: string; errorCode?: string },
  ): Promise<void> {
    const state = memoryState();
    const job = state.jobs.get(jobId);
    if (!job) return;
    state.jobs.set(jobId, {
      ...job,
      status: patch.status,
      resultUrl: patch.resultUrl ?? null,
      errorCode: patch.errorCode ?? null,
      updatedAt: Date.now(),
    });
  }

  async findActiveJob(anonId: string, since: Date): Promise<AnonJob | null> {
    let latest: AnonJob | null = null;
    for (const job of memoryState().jobs.values()) {
      if (job.anonId !== anonId) continue;
      if (job.status !== "processing") continue;
      if (job.createdAt < since.getTime()) continue;
      if (!latest || job.createdAt > latest.createdAt) latest = job;
    }
    return latest;
  }

  async putResult(
    jobId: string,
    body: Buffer,
    contentType: string,
  ): Promise<string> {
    this.sweep();
    memoryState().results.set(jobId, {
      body,
      contentType,
      createdAt: Date.now(),
    });
    return `/api/restore/anonymous/result/${jobId}`;
  }

  async readResult(jobId: string): Promise<StoredResult | null> {
    const entry = memoryState().results.get(jobId);
    if (!entry) return null;
    return { body: entry.body, contentType: entry.contentType };
  }
}

// ---------------------------------------------------------------------------
// Driver selection
// ---------------------------------------------------------------------------

let cached: AnonStore | null = null;

export function getAnonStore(): AnonStore {
  if (cached) return cached;

  const forced = process.env.ANON_STORE_DRIVER?.toLowerCase();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (forced !== "memory" && serviceKey && url) {
    cached = new SupabaseAnonStore(
      createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    );
  } else {
    if (forced !== "memory") {
      console.warn(
        "[anon/store] SUPABASE_SERVICE_ROLE_KEY not set — falling back to the " +
          "in-memory driver. Anonymous quota will not be shared across instances.",
      );
    }
    cached = new MemoryAnonStore();
  }

  return cached;
}
