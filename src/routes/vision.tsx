import { createFileRoute } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import { ModuleLayout } from "@/components/evolution/ModuleLayout";
import { VisionTerminal } from "@/components/evolution/vision/VisionTerminal";

export const Route = createFileRoute("/vision")({
  head: () => ({
    meta: [
      { title: "Vision — Evolution" },
      { name: "description", content: "Your personal vision board, timelines, milestones and reflections." },
      { property: "og:title", content: "Vision — Evolution" },
      { property: "og:description", content: "Your personal vision board, timelines, milestones and reflections." },
    ],
  }),
  component: VisionPage,
});

function VisionPage() {
  return (
    <ModuleLayout number="09" title="Vision Terminal" subtitle="Board · timelines · milestones · reflections" icon={Eye}>
      <VisionTerminal />
    </ModuleLayout>
  );
}
