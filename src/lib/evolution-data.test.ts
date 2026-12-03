import { describe, it, expect, beforeEach, vi } from "vitest";

// ---- minimal browser globals ----
const mem: Record<string, string> = {};
const ls = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = String(v); }, removeItem: (k: string) => { delete mem[k]; } };
const et = new EventTarget();
(globalThis as any).localStorage = ls;
(globalThis as any).__EVO_NO_AUTO_CLOUD__ = true;
(globalThis as any).window = Object.assign(et, { localStorage: ls, addEventListener: et.addEventListener.bind(et), dispatchEvent: et.dispatchEvent.bind(et), removeEventListener: et.removeEventListener.bind(et) });
(globalThis as any).document = { addEventListener() {}, visibilityState: "visible" };

// ---- mock cloud: per-user rows, scriptable failures ----
const cloud: Record<string, any> = {};
let failReads = 0, failWrites = 0, readDelay: Promise<void> | null = null;
let holdWrites = false, reads = 0;
const held: { resolve: (fail?: boolean) => void }[] = [];
const uploads: { uid: string; data: any }[] = [];
let stamp = 0;
const ts: Record<string, string> = {};
async function heldGate(): Promise<boolean> {
  if (holdWrites) { const fail = await new Promise<boolean | undefined>((r) => held.push({ resolve: r })); if (fail) return true; }
  if (failWrites > 0) { failWrites--; return true; }
  return false;
}
function commit(uid: string, data: any) { cloud[uid] = data; ts[uid] = `t${++stamp}`; uploads.push({ uid, data }); }
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    from: () => ({
      select: () => ({ eq: (_c: string, uid: string) => ({ maybeSingle: async () => {
        reads++;
        if (readDelay) await readDelay;
        if (failReads > 0) { failReads--; return { data: null, error: { message: "boom" } }; }
        if (cloud[uid] && !ts[uid]) ts[uid] = `t${++stamp}`;
        return { data: cloud[uid] ? { data: JSON.parse(JSON.stringify(cloud[uid])), updated_at: ts[uid] } : null, error: null };
      } }) }),
      update: ({ data }: any) => ({ eq: (_c: string, uid: string) => ({ eq: (_c2: string, at: string) => ({ select: async () => {
        if (await heldGate()) return { data: null, error: { message: "offline" } };
        if (!cloud[uid] || ts[uid] !== at) return { data: [], error: null }; // lost the race
        commit(uid, data); return { data: [{ updated_at: ts[uid] }], error: null };
      } }) }) }),
      insert: async ({ user_id, data }: any) => {
        if (await heldGate()) return { error: { message: "offline" } };
        if (cloud[user_id]) return { error: { code: "23505", message: "dup" } };
        commit(user_id, data); return { error: null };
      },
    }),
  },
}));
const mod = await import("./evolution-data");
const { __cloudTest, loadEvolutionData, saveEvolutionData, defaultData } = mod;
const KEY = "evolution:data:v2";
const task = (id: string, text: string) => ({ id, text, category: "Notes", priority: "Low", due: "2026-10-02", status: "Not Started" });
const local = () => loadEvolutionData();
const edit = (patch: any) => saveEvolutionData({ ...local(), ...patch });
const tick = (ms = 900) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  __cloudTest.deactivateCloud();
  for (const k in mem) delete mem[k];
  for (const k in cloud) delete cloud[k];
  uploads.length = 0; for (const k in ts) delete ts[k]; failReads = 0; failWrites = 0; readDelay = null; holdWrites = false; held.length = 0; reads = 0;
});

describe("hydrate", () => {
  it("supplements survive an actual reload (load → save → load from storage)", () => {
    edit({ supplementList: [{ id: "s1", name: "Zinc", time: "AM", dose: "15mg" }], supplementDone: { "2026-10-02": ["s1"] } });
    const raw = mem[KEY];
    for (const k in mem) delete mem[k];
    mem[KEY] = raw; // simulate a fresh page load reading only storage
    const d = local();
    expect(d.supplementList?.[0].name).toBe("Zinc");
    expect(d.supplementDone?.["2026-10-02"]).toEqual(["s1"]);
  });
});

describe("cloud sync", () => {
  it("failed read never uploads and never wipes; edits during failure + retries are merged later", async () => {
    mem["evolution:data:owner"] = "U";
    cloud.U = { ...defaultData, evoTasks: [task("r1", "remote")], _version: 6 };
    mem["evolution:data:synced:U"] = JSON.stringify({ ...defaultData, evoTasks: [task("r1", "remote")], _version: 6 });
    mem[KEY] = mem["evolution:data:synced:U"]; // device was in sync before going offline
    failReads = 2;
    await __cloudTest.activateCloudForUser("U");
    expect(uploads.length).toBe(0);
    edit({ evoTasks: [...local().evoTasks, task("l1", "edit during failure 1")] });
    await __cloudTest.activateCloudForUser("U", 1); // retry fails again
    edit({ evoTasks: [...local().evoTasks, task("l2", "edit during failure 2")] });
    // meanwhile another device adds a record remotely
    cloud.U.evoTasks.push(task("r2", "other device"));
    await __cloudTest.activateCloudForUser("U", 2); // succeeds
    const ids = local().evoTasks.map((t) => t.id).sort();
    expect(ids).toEqual(["l1", "l2", "r1", "r2"]);
    await tick();
    expect(cloud.U.evoTasks.map((t: any) => t.id).sort()).toEqual(["l1", "l2", "r1", "r2"]);
  });

  it("late read: edits made while the read is in flight don't replace unrelated remote data", async () => {
    mem["evolution:data:owner"] = "U";
    edit({ evoTasks: [task("r1", "remote")], goals: [] });
    mem["evolution:data:synced:U"] = mem[KEY];
    cloud.U = { ...local(), evoTasks: [task("r1", "remote"), task("r9", "remote new")], goals: [{ id: "g1", title: "remote goal" }], _version: 6 };
    let release!: () => void; readDelay = new Promise((r) => (release = r));
    const p = __cloudTest.activateCloudForUser("U");
    edit({ evoTasks: [task("r1", "renamed locally")] });
    release(); await p;
    const d = local();
    expect(d.evoTasks.map((t) => [t.id, t.text])).toEqual([["r1", "renamed locally"], ["r9", "remote new"]]);
    expect((d.goals as any)[0].title).toBe("remote goal");
  });

  it("switching accounts: A's local data is archived, never shown to or uploaded for B (even when B's read fails)", async () => {
    mem["evolution:data:owner"] = "A";
    edit({ evoTasks: [task("a1", "A private")] });
    failReads = 1;
    await __cloudTest.activateCloudForUser("B");
    expect(local().evoTasks.find((t) => t.id === "a1")).toBeUndefined();
    expect(mem["evolution:data:backup:A"]).toContain("A private");
    edit({ evoTasks: [task("b1", "B offline")] });
    await tick();
    expect(uploads.length).toBe(0);
    await __cloudTest.activateCloudForUser("B", 1); // B read now succeeds (empty account → seeded)
    expect(uploads.every((u) => u.uid === "B" && !JSON.stringify(u.data).includes("A private"))).toBe(true);
    expect(cloud.B.evoTasks.map((t: any) => t.id)).toEqual(["b1"]);
    // A comes back: their device copy is restored
    __cloudTest.deactivateCloud();
    cloud.A = { ...defaultData, evoTasks: [task("a1", "A private")], _version: 6 };
    await __cloudTest.activateCloudForUser("A");
    expect(local().evoTasks.map((t) => t.id)).toEqual(["a1"]);
  });

  it("failed save keeps changes dirty and retries; a reload merges them up", async () => {
    mem["evolution:data:owner"] = "U";
    cloud.U = { ...defaultData, evoTasks: [], _version: 6 };
    await __cloudTest.activateCloudForUser("U");
    failWrites = 1;
    edit({ evoTasks: [task("x1", "offline edit")] });
    await tick();
    expect(mod.getCloudStatus()).toBe("error");
    expect(cloud.U.evoTasks).toEqual([]);
    // simulate reload before the retry fires
    __cloudTest.deactivateCloud();
    await __cloudTest.activateCloudForUser("U");
    await tick();
    expect(cloud.U.evoTasks.map((t: any) => t.id)).toEqual(["x1"]);
  });
});
describe("single-flight saves + reconnect recovery", () => {
  const note = (t: string) => ({ evoTasks: [task("n1", t)] });
  const flushMicro = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  async function signedIn(uid = "U") {
    mem["evolution:data:owner"] = uid;
    cloud[uid] = { ...defaultData, evoTasks: [], _version: 6 };
    await __cloudTest.activateCloudForUser(uid);
  }

  it("overlapping saves never run concurrently; reversed completion can't leave older data in the cloud", async () => {
    await signedIn();
    holdWrites = true;
    edit(note("first edit"));
    const p1 = __cloudTest.flushSave();
    await flushMicro();
    edit(note("newer edit"));
    const p2 = __cloudTest.flushSave();
    await flushMicro();
    expect(held.length).toBe(1); // second write is coalesced, not concurrent
    held[0].resolve(); await p1; await p2; await flushMicro();
    expect(mod.getCloudStatus()).toBe("saving");
    expect(held.length).toBe(2);
    held[1].resolve(); await __cloudTest.idle();
    expect(cloud.U.evoTasks[0].text).toBe("newer edit");
    expect(JSON.parse(mem["evolution:data:synced:U"]).evoTasks[0].text).toBe("newer edit");
    expect(mod.getCloudStatus()).toBe("synced");
  });

  it("many edits during one in-flight save coalesce into one follow-up with the latest data", async () => {
    await signedIn();
    holdWrites = true;
    edit(note("a")); void __cloudTest.flushSave(); await flushMicro();
    for (const t of ["b", "c", "d"]) { edit(note(t)); void __cloudTest.flushSave(); }
    await flushMicro();
    held[0].resolve(); await flushMicro();
    expect(held.length).toBe(2);
    expect(mod.getCloudStatus()).toBe("saving"); // still dirty until latest acknowledged
    held[1].resolve(); await __cloudTest.idle();
    expect(uploads.map((u) => u.data.evoTasks[0].text)).toEqual(["a", "d"]);
    expect(mod.getCloudStatus()).toBe("synced");
  });

  it("an edit made during a save (without a new flush) is still uploaded afterwards", async () => {
    await signedIn();
    holdWrites = true;
    edit(note("one")); void __cloudTest.flushSave(); await flushMicro();
    edit(note("two")); __cloudTest.flushSave(); // debounced save turned into a queued push
    held[0].resolve(); await flushMicro(); held[1]?.resolve(); await __cloudTest.idle();
    expect(cloud.U.evoTasks[0].text).toBe("two");
  });

  it("failed in-flight write: stays error/dirty, base not advanced, merge base untouched", async () => {
    await signedIn();
    const before = mem["evolution:data:synced:U"];
    holdWrites = true;
    edit(note("x")); const p = __cloudTest.flushSave(); await flushMicro();
    held[0].resolve(true); await p;
    expect(mod.getCloudStatus()).toBe("error");
    expect(mem["evolution:data:synced:U"]).toBe(before);
    __cloudTest.deactivateCloud();
  });

  it("stale write completion after account switch doesn't touch the new session", async () => {
    await signedIn("A");
    holdWrites = true;
    edit(note("A data")); const p = __cloudTest.flushSave(); await flushMicro();
    cloud.B = { ...defaultData, evoTasks: [], _version: 6 };
    __cloudTest.deactivateCloud();
    holdWrites = false;
    await __cloudTest.activateCloudForUser("B");
    held[0].resolve(); await p;
    expect(mod.getCloudStatus()).toBe("synced");
    expect(mem["evolution:data:synced:B"]).not.toContain("A data");
    expect(JSON.stringify(cloud.B)).not.toContain("A data");
  });

  it("reads exhausted then reconnect: resumes read, merges offline local + remote edits, then uploads", async () => {
    mem["evolution:data:owner"] = "U";
    const synced = { ...defaultData, evoTasks: [task("r1", "remote")], _version: 6 };
    cloud.U = JSON.parse(JSON.stringify(synced));
    mem["evolution:data:synced:U"] = JSON.stringify(synced); mem[KEY] = JSON.stringify(synced);
    failReads = 5;
    for (let a = 0; a < 5; a++) {
      await __cloudTest.activateCloudForUser("U", a);
      edit({ evoTasks: [...local().evoTasks, task("l" + a, "offline " + a)] });
    }
    expect(reads).toBe(5);
    expect(uploads.length).toBe(0);
    expect(mod.getCloudStatus()).toBe("error");
    cloud.U.evoTasks.push(task("r2", "other device"));
    __cloudTest.resumeCloudRead();
    __cloudTest.resumeCloudRead(); // duplicate online events don't double-activate
    await tick(50);
    expect(reads).toBe(6);
    const ids = local().evoTasks.map((t) => t.id).sort();
    expect(ids).toEqual(["l0", "l1", "l2", "l3", "l4", "r1", "r2"]);
    await tick();
    expect(cloud.U.evoTasks.map((t: any) => t.id).sort()).toEqual(ids);
    expect(mod.getCloudStatus()).toBe("synced");
  });

  it("sign-out or switch during a recovery read: late result is dropped, nothing uploaded", async () => {
    mem["evolution:data:owner"] = "U";
    cloud.U = { ...defaultData, evoTasks: [task("r1", "U remote")], _version: 6 };
    failReads = 5;
    for (let a = 0; a < 5; a++) await __cloudTest.activateCloudForUser("U", a);
    let release!: () => void; readDelay = new Promise((r) => (release = r));
    __cloudTest.resumeCloudRead();
    __cloudTest.deactivateCloud();
    release(); await tick(50);
    expect(mod.getCloudStatus()).toBe("signed-out");
    expect(local().evoTasks.find((t) => t.id === "r1")).toBeUndefined();
    __cloudTest.resumeCloudRead(); // no account → no read
    await tick(20);
    expect(reads).toBe(6);
    expect(uploads.length).toBe(0);
  });
});
describe("clear all", () => {
  it("empties phone tasks/events and bridge base (archived) so they can't sync back", () => {
    mem["evolution05:userdata:v4"] = JSON.stringify({ seedv: 3, tk: { tasks: [{ id: 1, title: "t" }], events: [{ id: 2, title: "e" }] }, fit: { x: 1 } });
    mem["evolution:mobile-bridge:base:v1"] = JSON.stringify({ tasks: { m1: {} }, events: {} });
    mod.clearPhoneTasksForReset();
    const s = JSON.parse(mem["evolution05:userdata:v4"]);
    expect(s.tk.tasks).toEqual([]); expect(s.tk.events).toEqual([]); expect(s.fit).toEqual({ x: 1 });
    expect(mem["evolution:mobile-bridge:base:v1"]).toBeUndefined();
    expect(mem["evolution05:userdata:v4:cleared:local"]).toContain('"title":"t"');
  });
});

describe("cross-device writes (compare-and-swap + re-merge)", () => {
  const flushMicro = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
  const otherDeviceAdds = (uid: string, t: any) => { cloud[uid] = { ...cloud[uid], evoTasks: [...cloud[uid].evoTasks, t] }; ts[uid] = `other${Math.random()}`; };
  async function signedIn(uid = "U") {
    mem["evolution:data:owner"] = uid;
    cloud[uid] = { ...defaultData, evoTasks: [], _version: 6 };
    await __cloudTest.activateCloudForUser(uid);
  }

  it("device B saved after A loaded: A's save keeps B's note (no blind overwrite)", async () => {
    await signedIn();
    otherDeviceAdds("U", task("b", "note B"));
    edit({ evoTasks: [...local().evoTasks, task("a", "note A")] });
    await __cloudTest.flushSave(); await __cloudTest.idle();
    expect(cloud.U.evoTasks.map((t: any) => t.id).sort()).toEqual(["a", "b"]);
    expect(local().evoTasks.map((t) => t.id).sort()).toEqual(["a", "b"]);
  });

  it("B writes between A's read and A's write: A's write is rejected, re-read and re-merged", async () => {
    await signedIn();
    holdWrites = true;
    edit({ evoTasks: [task("a", "note A")] });
    const p = __cloudTest.flushSave(); await flushMicro();
    expect(held.length).toBe(1);
    otherDeviceAdds("U", task("b", "note B")); // lands while A's write is pending
    held[0].resolve(); await flushMicro();
    expect(held.length).toBe(2);              // conflict → fresh read → second attempt
    held[1].resolve(); await p; await __cloudTest.idle();
    expect(cloud.U.evoTasks.map((t: any) => t.id).sort()).toEqual(["a", "b"]);
  });

  it("local edit made while a sync is in flight is kept and uploaded next", async () => {
    await signedIn();
    holdWrites = true;
    edit({ evoTasks: [task("a", "A")] });
    const p = __cloudTest.flushSave(); await flushMicro();
    otherDeviceAdds("U", task("b", "B"));
    edit({ evoTasks: [...local().evoTasks, task("c", "during sync")] });
    held[0].resolve(); await flushMicro(); held[1]?.resolve(); await p; await flushMicro();
    holdWrites = false; for (const h of held.slice(2)) h.resolve();
    await __cloudTest.flushSave(); await __cloudTest.idle();
    expect(local().evoTasks.map((t) => t.id).sort()).toEqual(["a", "b", "c"]);
    expect(cloud.U.evoTasks.map((t: any) => t.id).sort()).toEqual(["a", "b", "c"]);
  });

  it("refresh pulls another device's edit into an already-active account without uploading unchanged data", async () => {
    await signedIn();
    otherDeviceAdds("U", task("b", "B"));
    const n = uploads.length;
    __cloudTest.refreshCloud(); await __cloudTest.idle();
    expect(local().evoTasks.map((t) => t.id)).toEqual(["b"]);
    expect(uploads.length).toBe(n);
  });

  it("offline edit, other device edits, reconnect: both kept", async () => {
    await signedIn();
    failWrites = 1;
    edit({ evoTasks: [task("a", "offline")] });
    await __cloudTest.flushSave(); await __cloudTest.idle();
    expect(mod.getCloudStatus()).toBe("error");
    otherDeviceAdds("U", task("b", "B"));
    __cloudTest.resumeCloudRead(); await tick(20); await __cloudTest.idle();
    expect(cloud.U.evoTasks.map((t: any) => t.id).sort()).toEqual(["a", "b"]);
    expect(mod.getCloudStatus()).toBe("synced");
  });
});

describe("sign-out masking", () => {
  it("signed-out view hides the account's records; guest edits never reach it; sign-in restores them (incl. unsynced)", async () => {
    mem["evolution:data:owner"] = "U";
    cloud.U = { ...defaultData, evoTasks: [task("u1", "private")], _version: 6 };
    await __cloudTest.activateCloudForUser("U");
    failWrites = 5;
    edit({ evoTasks: [...local().evoTasks, task("u2", "unsynced")] });
    __cloudTest.deactivateCloud();
    failWrites = 0;
    expect(local().evoTasks).toEqual([]);
    edit({ evoTasks: [task("g1", "guest")] });
    await __cloudTest.activateCloudForUser("U"); await tick(); await __cloudTest.idle();
    expect(local().evoTasks.map((t) => t.id).sort()).toEqual(["u1", "u2"]);
    expect(JSON.stringify(cloud.U)).not.toContain("guest");
    expect(cloud.U.evoTasks.map((t: any) => t.id).sort()).toEqual(["u1", "u2"]);
  });
});

describe("non-destructive load", () => {
  it("intentionally empty lists and legacy records survive a reload", () => {
    mem[KEY] = JSON.stringify({ nutrition: [], fitness: [], investing: [], strategies: [], carEvents: [], grocery: [], _version: 6 });
    const d = local();
    expect([d.nutrition, d.fitness, d.investing, d.strategies, d.carEvents, d.grocery]).toEqual([[], [], [], [], [], []]);
  });
  it("old versions keep wealth / revenue / trading records instead of wiping them", () => {
    const tx = { id: "t1", date: "2025-01-02", description: "Pay", amount: 100, type: "income", category: "Salary" };
    mem[KEY] = JSON.stringify({ _version: 3, transactions: [tx], revenue: [{ id: "r1", date: "2025-01-02", amount: 5 }], tradingTxns: [{ id: "x", accountId: "acc-tradeday", date: "2025-01-02", type: "profit", amount: 7 }] });
    const d = local();
    expect(d.transactions.map((t) => t.id)).toEqual(["t1"]);
    expect(d.revenue.length).toBe(1);
    expect(d.tradingTxns.map((t) => t.id)).toEqual(["x"]);
  });
});

describe("phoneStore merge (full cloud path)", () => {
  const ps = (data: any) => ({ ...defaultData, phoneStore: { v: 1, data } }) as any;
  it("different-domain and same-domain additions from two clients are all kept", () => {
    const base = ps({ seedv: 3, jr: { entries: [] }, nut: { logs: [] }, x: { keep: 1 } });
    const loc = ps({ seedv: 3, jr: { entries: [{ id: "j1" }] }, nut: { logs: [] }, x: { keep: 1 } });
    const rem = ps({ seedv: 3, jr: { entries: [{ id: "j2" }] }, nut: { logs: [{ id: "m1" }] }, x: { keep: 1 } });
    const m = mod.mergeEvolutionData(base, loc, rem).phoneStore!.data as any;
    expect(m.jr.entries.map((e: any) => e.id).sort()).toEqual(["j1", "j2"]);
    expect(m.nut.logs.map((e: any) => e.id)).toEqual(["m1"]);
    expect(m.x).toEqual({ keep: 1 });
  });
  it("delete on one side propagates; same-record conflict doesn't erase unrelated records", () => {
    const base = ps({ jr: { entries: [{ id: "a", t: "0" }, { id: "b", t: "0" }, { id: "c" }] } });
    const loc = ps({ jr: { entries: [{ id: "a", t: "local" }, { id: "b", t: "0" }] } });
    const rem = ps({ jr: { entries: [{ id: "a", t: "remote" }, { id: "b", t: "0" }, { id: "c" }, { id: "d" }] } });
    const m = mod.mergeEvolutionData(base, loc, rem).phoneStore!.data as any;
    expect(m.jr.entries.map((e: any) => e.id).sort()).toEqual(["a", "b", "d"]);
  });
  it("two devices through real CAS sync keep both phone domains", async () => {
    mem["evolution:data:owner"] = "U";
    cloud.U = { ...defaultData, evoTasks: [], phoneStore: { v: 1, data: { jr: { entries: [] }, nut: { logs: [] } } }, _version: 6 };
    await __cloudTest.activateCloudForUser("U");
    cloud.U = { ...cloud.U, phoneStore: { v: 1, data: { jr: { entries: [] }, nut: { logs: [{ id: "m1" }] } } } }; ts.U = "other";
    edit({ phoneStore: { v: 1, data: { jr: { entries: [{ id: "j1" }] }, nut: { logs: [] } } } });
    await __cloudTest.flushSave(); await __cloudTest.idle();
    expect(cloud.U.phoneStore.data.jr.entries.map((e: any) => e.id)).toEqual(["j1"]);
    expect(cloud.U.phoneStore.data.nut.logs.map((e: any) => e.id)).toEqual(["m1"]);
  });
});

describe("derived totals", () => {
  const today = mod.todayDate();
  it("nutrition shows only today's input and honors real zeros (no yesterday fallback)", () => {
    const rows = [{ date: "2020-01-01", calories: 1800, protein: 150, carbs: 100, fats: 50 }];
    expect(mod.nutritionSummary(rows, [], 2000, []).calories).toBe(0);
    const logs = [{ id: "m", date: today, name: "x", calories: 300, protein: 0, carbs: 20, fats: 0 }] as any;
    const s = mod.nutritionSummary(rows, [], 2000, logs);
    expect([s.calories, s.protein, s.fats]).toEqual([300, 0, 0]);
    expect(mod.nutritionSummary(rows, [], 0, logs).percent).toBe(0);
  });
  it("a workout logged with a legacy aggregate row counts once; delete leaves no ghost", () => {
    const fitness = [{ date: today, workouts: 1 }, { date: "2020-01-01", workouts: 2 }];
    const w = { id: "w1", date: today, type: "Push", durationMin: 60 } as any;
    expect(mod.workoutCount(fitness, [w], () => true)).toBe(3); // 1 today + 2 legacy-only
    const f2 = mod.fitnessAfterWorkoutDelete(fitness, [w], w);
    expect(mod.workoutCount(f2, [], () => true)).toBe(2);
  });
  it("guitar manual log + its focus mirror count once; deleting removes only its own mirror", () => {
    const g = { id: "g1", date: today, durationMin: 30, practiced: "scales" };
    const now = Date.now();
    const mirror = { id: mod.guitarMirrorId("g1"), startedAt: now - 1800000, completedAt: now, durationSec: 1800, mode: "focus", task: "Guitar: scales", tag: "Guitar" } as any;
    const real = { ...mirror, id: "f-real", task: "Timer" };
    expect(mod.guitarFocusOnly([mirror, real], [g]).map((f) => f.id)).toEqual(["f-real"]);
    const after = mod.deleteGuitarSession({ guitarSessions: [g], focusSessions: [mirror, real] }, "g1");
    expect(after.focusSessions.map((f) => f.id)).toEqual(["f-real"]);
    expect(after.guitarSessions).toEqual([]);
  });
  it("an unlinked identical-looking real focus session is neither hidden nor deleted", () => {
    const g = { id: "g1", date: today, durationMin: 30, practiced: "scales" };
    const now = Date.now();
    const real = { id: "f-real", startedAt: now - 1800000, completedAt: now, durationSec: 1800, mode: "focus", task: "Guitar: scales", tag: "Guitar" } as any;
    expect(mod.guitarFocusOnly([real], [g]).map((f) => f.id)).toEqual(["f-real"]);
    expect(mod.deleteGuitarSession({ guitarSessions: [g], focusSessions: [real] }, "g1").focusSessions.map((f) => f.id)).toEqual(["f-real"]);
    const mirror = { ...real, id: mod.guitarMirrorId("g1") };
    const after = mod.deleteGuitarSession({ guitarSessions: [g], focusSessions: [mirror, real] }, "g1");
    expect(after.focusSessions.map((f) => f.id)).toEqual(["f-real"]);
  });
});

describe("fitness: one canonical dated source", () => {
  const D = "2026-10-07"; // Wednesday
  it("quick-log + page session on the same day count 2; deleting one leaves 1 (and a legacy tally untouched)", () => {
    const quick = mod.newLoggedWorkout("q1", D);
    const page = mod.newLoggedWorkout("new", D, "Push", 45);
    const fitness: any[] = [];
    expect(mod.workoutCount(fitness, [quick, page], () => true)).toBe(2);
    const after = mod.fitnessAfterWorkoutDelete(fitness, [quick, page], page);
    expect(mod.workoutCount(after, [quick], () => true)).toBe(1);
    // old quick-log tally on D + new page session: both count, delete of the page one keeps the tally
    const legacy = [{ date: D, workouts: 1 }];
    expect(mod.workoutCount(legacy, [page], () => true)).toBe(2);
    const f2 = mod.fitnessAfterWorkoutDelete(legacy, [page], page);
    expect(f2).toEqual(legacy);
    expect(mod.workoutCount(f2, [], () => true)).toBe(1);
  });
  it("ambiguous legacy (aggregate + untagged entry same day) stays max, never summed or deleted", () => {
    const old = { id: "o", date: D, type: "Push", durationMin: 60 } as any;
    expect(mod.workoutCount([{ date: D, workouts: 1 }], [old], () => true)).toBe(1);
  });
  it("weekly widget uses the same source, local Mon–Sun, multiple sessions/day", () => {
    const w = [mod.newLoggedWorkout("a", D), mod.newLoggedWorkout("b", D), mod.newLoggedWorkout("c", "2026-10-05"), mod.newLoggedWorkout("x", "2026-10-04")];
    const wk = mod.fitnessWeek([], w, 4, new Date(2026, 9, 11, 23, 30)); // Sunday late night, local
    expect(wk.dates[0]).toBe("2026-10-05"); expect(wk.dates[6]).toBe("2026-10-11");
    expect(wk.data).toEqual([1, 0, 2, 0, 0, 0, 0]);
    expect(wk.daysHit).toBe(2);
  });
  it("logged workouts survive save/reload with their marker", () => {
    edit({ workouts: [mod.newLoggedWorkout("r1", D)] });
    const raw = mem[KEY]; for (const k in mem) delete mem[k]; mem[KEY] = raw;
    expect(mod.workoutCount(local().fitness, local().workouts, (d) => d === D)).toBe(1);
  });
});

describe("trade review ↔ ledger", () => {
  const acc = [{ id: "A", name: "A", company: "A", size: 1000, startingBalance: 1000, createdDate: "2026-10-01" }] as any;
  const D = "2026-10-04";
  const bal = (t: any[]) => mod.tradingTotals(acc, t).perAccount.A.balance;
  it("deleted P/L is not recreated by saving an unchanged stale review; text-only edit leaves balance", () => {
    let txns: any[] = [{ id: "t1", accountId: "A", date: D, type: "profit", amount: 100 }];
    let journal: any[] = [{ id: "j", date: D, session: "New York", review: "r", tags: [], pnl: 100, image: "img" }];
    txns = txns.filter((t) => t.id !== "t1");
    journal = mod.refreshReviewPnl(journal, txns, new Set([D]));
    expect(journal[0].pnl).toBe(0); expect(journal[0].image).toBe("img");
    const shown = String(journal[0].pnl);
    for (let i = 0; i < 3; i++) txns = mod.applyReviewPnl(txns, acc, D, shown, shown, "n");
    expect(txns.find((t) => t.id === mod.journalDailyTxId(D))).toBeUndefined();
    expect(bal(txns)).toBe(1000);
    // stale pre-fix value shown as "100" but untouched → still no ledger change
    expect(mod.applyReviewPnl(txns, acc, D, "100", "100", "n")).toBe(txns);
  });
  it("explicit P/L edit applies once to the right account; repeated save is idempotent", () => {
    let txns: any[] = [{ id: "t1", accountId: "A", date: D, type: "profit", amount: 30 }];
    txns = mod.applyReviewPnl(txns, acc, D, "100", "30", "n");
    expect(bal(txns)).toBe(1100);
    txns = mod.applyReviewPnl(txns, acc, D, "100", "30", "n");
    expect(bal(txns)).toBe(1100);
    txns = mod.applyReviewPnl(txns, acc, D, "-20", "100", "n");
    expect(bal(txns)).toBe(980);
    expect(txns.filter((t) => t.id === mod.journalDailyTxId(D)).length).toBe(1);
    expect(txns.find((t) => t.id === "t1")).toBeTruthy();
  });
  it("account deletion refreshes stored review P/L to the ledger", () => {
    const txns: any[] = [{ id: "t1", accountId: "B", date: D, type: "profit", amount: 50 }];
    const left = txns.filter((t) => t.accountId !== "B");
    expect(mod.refreshReviewPnl([{ id: "j", date: D, pnl: 50 } as any], left, new Set([D]))[0].pnl).toBe(0);
  });
});

describe("habitLog membership merge", () => {
  const hl = (habitLog: any) => ({ ...defaultData, habitLog }) as any;
  const m = (b: any, l: any, r: any) => mod.mergeEvolutionData(hl(b), hl(l), hl(r)).habitLog;
  it("independent date additions both survive", () => {
    expect(m({ workout: ["2026-10-13"] }, { workout: ["2026-10-13", "2026-10-14"] }, { workout: ["2026-10-13", "2026-10-15"] }).workout)
      .toEqual(["2026-10-13", "2026-10-14", "2026-10-15"]);
  });
  it("local removal and remote removal are both kept, alongside other additions", () => {
    const b = { workout: ["2026-10-12", "2026-10-13"] };
    expect(m(b, { workout: ["2026-10-13"] }, { workout: ["2026-10-12", "2026-10-13", "2026-10-15"] }).workout).toEqual(["2026-10-13", "2026-10-15"]);
    expect(m(b, { workout: ["2026-10-12", "2026-10-13", "2026-10-14"] }, { workout: ["2026-10-12"] }).workout).toEqual(["2026-10-12", "2026-10-14"]);
  });
  it("duplicate same-date checkoff appears once; distinct habits merge independently; empty arrays kept", () => {
    const r = m({ read: [] }, { read: ["2026-10-14"], water: [] }, { read: ["2026-10-14"], run: ["2026-10-15"] });
    expect(r).toEqual({ read: ["2026-10-14"], water: [], run: ["2026-10-15"] });
  });
  it("concurrent CAS retry keeps both devices' checkoffs and survives reload", async () => {
    mem["evolution:data:owner"] = "U";
    cloud.U = { ...defaultData, habitLog: { workout: ["2026-10-13"] }, _version: 6 };
    await __cloudTest.activateCloudForUser("U");
    cloud.U = { ...cloud.U, habitLog: { workout: ["2026-10-13", "2026-10-15"] } }; ts.U = "other"; // other device wins the race
    edit({ habitLog: { workout: ["2026-10-13", "2026-10-14"] } });
    await __cloudTest.flushSave(); await __cloudTest.idle();
    expect(cloud.U.habitLog.workout).toEqual(["2026-10-13", "2026-10-14", "2026-10-15"]);
    const raw = mem[KEY]; for (const k in mem) delete mem[k]; mem[KEY] = raw;
    expect(local().habitLog.workout).toEqual(["2026-10-13", "2026-10-14", "2026-10-15"]);
  });
});

describe("mergeEvolutionData does not mutate inputs", () => {
  const deepFreeze = (o: any): any => { Object.values(o).forEach((v) => v && typeof v === "object" && deepFreeze(v)); return Object.freeze(o); };
  const snap = (h: any) => deepFreeze(JSON.parse(JSON.stringify({ ...defaultData, habitLog: h, phoneStore: { v: 1, data: { jr: { entries: [] } } } })));
  it("unchanged local → result is separate from frozen remote", () => {
    const b = snap({ w: ["2026-10-13"] }), r = snap({ w: ["2026-10-13", "2026-10-15"] }), before = JSON.stringify(r);
    const out = mod.mergeEvolutionData(b, snap({ w: ["2026-10-13"] }), r);
    expect(out).not.toBe(r); expect(JSON.stringify(r)).toBe(before); expect(out.habitLog.w).toEqual(["2026-10-13", "2026-10-15"]);
  });
  it("unchanged remote → result is separate from frozen local", () => {
    const b = snap({ w: [] }), l = snap({ w: ["2026-10-14"] }), before = JSON.stringify(l);
    const out = mod.mergeEvolutionData(b, l, snap({ w: [] }));
    expect(out).not.toBe(l); expect(JSON.stringify(l)).toBe(before); expect(out.habitLog.w).toEqual(["2026-10-14"]);
  });
});

describe("workflow 002 persistence", () => {
  it("saves mind maps and appearance, preserves tombstones, and isolates owners", async () => {
    cloud.U = {...defaultData, _version:6};
    await __cloudTest.activateCloudForUser("U");
    edit({mindMaps:[{id:"m",title:"Work"}],mindNodes:[{id:"n",mapId:"m",title:"Idea",body:"Keep",x:20,y:30,color:"primary",deleted:true}],mindEdges:[],settings:{...defaultData.settings,cardStyle:"tactical",customization:{primary:"#146b49",secondary:"#d5ffec",background:"grid",glass:70,glow:40,blur:20,animations:true,dark:true}}});
    await tick();
    await __cloudTest.flushSave();
    expect(cloud.U.mindNodes[0]).toMatchObject({deleted:true,body:"Keep"});
    expect(cloud.U.settings.customization.background).toBe("grid");
    __cloudTest.deactivateCloud();
    await __cloudTest.activateCloudForUser("B");
    expect(local().mindMaps).toEqual([]);
    await __cloudTest.activateCloudForUser("U");
    expect(local().mindMaps[0].title).toBe("Work");
    expect(local().mindNodes[0].deleted).toBe(true);
    expect(local().settings.cardStyle).toBe("tactical");
  });
});
