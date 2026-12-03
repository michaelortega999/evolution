import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Network } from "lucide-react";
import { ModuleLayout } from "@/components/evolution/ModuleLayout";
import { MindMapWorkspace } from "@/components/evolution/mind-map/MindMapWorkspace";
export const Route = createFileRoute("/mind-map")({
  head: () => ({ meta: [{ title: "Mind Map — Evolution OS" }] }),
  component: MindMapPage,
});
function MindMapPage() {
  const [generation, setGeneration] = useState(0);
  useEffect(() => { const reset = () => setGeneration(g => g + 1); window.addEventListener("evolution:owner-changing", reset); window.addEventListener("evolution:owner-changed", reset); return () => { window.removeEventListener("evolution:owner-changing", reset); window.removeEventListener("evolution:owner-changed", reset); }; }, []);
  return <ModuleLayout number="" title="Mind Map" subtitle="Ideas, responsibilities and ambitions, connected." icon={Network}><MindMapWorkspace key={generation} /></ModuleLayout>;
}
