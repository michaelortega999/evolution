import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { listWorkspaceAccess, setWorkspaceAccess } from "@/lib/workspace-access.functions";

type Rows = Extract<Awaited<ReturnType<typeof listWorkspaceAccess>>, { access: "owner" }>["rows"];

/** Owner-only Settings panel: grant or revoke paid workspace access. Renders nothing for anyone else. */
export function OwnerAccessPanel() {
  const list = useServerFn(listWorkspaceAccess);
  const save = useServerFn(setWorkspaceAccess);
  const [owner, setOwner] = useState(false);
  const [rows, setRows] = useState<Rows>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [account, setAccount] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () =>
    list()
      .then((r) => {
        if (r.access !== "owner") return setOwner(false);
        setOwner(true);
        setRows(r.rows);
        setLoadError(r.error);
      })
      .catch(() => setOwner(false));
  useEffect(() => { void refresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!owner) return null;
  const run = async (action: "grant" | "revoke", who = account) => {
    if (!who.trim() || busy) return;
    setBusy(true);
    try {
      const r = await save({ data: { account: who, action } });
      if (!r.ok) toast.error(r.error);
      else {
        toast.success(action === "grant" ? "Workspace access granted." : "Workspace access revoked.");
        if (who === account) setAccount("");
        await refresh();
      }
    } catch {
      toast.error("Access couldn't be saved.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="es-panel es-bank" id="es-access" aria-labelledby="es-access-title">
      <h2 id="es-access-title"><KeyRound size={18} />Workspace Access</h2>
      <p className="es-footnote">
        Only paying accounts can open the workspace. After a Stripe purchase, paste the buyer's account ID (Stripe shows it as the client reference ID) or their email, then grant access. You always have access as the owner.
      </p>
      <form className="es-name-edit" onSubmit={(e) => { e.preventDefault(); void run("grant"); }}>
        <input aria-label="Account ID or email" placeholder="Account ID or email" value={account} onChange={(e) => setAccount(e.target.value)} maxLength={254} className="h-10 flex-1 rounded-md px-3 text-sm" />
        <button type="submit" disabled={busy || !account.trim()} className="rounded-md px-3 text-sm">Grant access</button>
      </form>
      {loadError && <p className="es-footnote" role="alert">{loadError}</p>}
      {rows.length === 0 ? (
        <p className="es-footnote" style={{ marginTop: 14 }}>No paying accounts yet.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: "14px 0 0" }}>
          {rows.map((r) => (
            <li key={r.userId} className="es-integration">
              <span style={{ overflowWrap: "anywhere" }}>{r.email || r.userId}</span>
              <small>{r.status === "active" ? "Active" : "Revoked"} · {r.source === "stripe" ? "Stripe" : "Granted by you"}</small>
              <button type="button" className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--es-line)" }} disabled={busy} onClick={() => void run(r.status === "active" ? "revoke" : "grant", r.userId)}>
                {r.status === "active" ? "Revoke" : "Restore"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
