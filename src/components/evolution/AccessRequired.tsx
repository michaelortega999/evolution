import { SequenceLoader } from "@/components/evolution/sequence/SequenceLoader";
import { supabase } from "@/integrations/supabase/client";

/**
 * Shown to signed-in accounts without paid workspace access. Only the purchase page,
 * the public demo and the product tour are reachable from here; the database also
 * refuses workspace saves for these accounts (drizzle/migrations/0004_workspace_access.sql).
 */
export function AccessRequired({ onCheckAgain }: { onCheckAgain: () => void }) {
  return (
    <SequenceLoader status="Workspace access required">
      <p className="sequence-access-note">Your account is ready. The Evolution OS workspace opens once your purchase is confirmed. Until then, you can explore the demo and product tour.</p>
      <nav className="sequence-loader-actions sequence-access-actions" aria-label="Access options">
        <a className="is-primary" href="/?section=account&step=checkout">Purchase access</a>
        <a href="/?section=demo">Try the demo</a>
        <a href="/evolution-promo/index.html">Product tour</a>
        <button onClick={onCheckAgain}>Check again</button>
        <button
          onClick={async () => {
            try {
              await supabase.auth.signOut({ scope: "local" });
            } finally {
              window.location.assign("/auth");
            }
          }}
        >
          Sign out
        </button>
      </nav>
    </SequenceLoader>
  );
}
