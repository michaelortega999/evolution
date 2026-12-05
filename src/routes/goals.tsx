import { createFileRoute } from "@tanstack/react-router";
import { GoalsWorkspace } from "@/components/evolution/GoalsWorkspace";

export const Route = createFileRoute("/goals")({
  validateSearch: (s: Record<string, unknown>): { section?: "planner" | "goals" } =>
    s.section === "planner" ? { section: "planner" } : {},
  head: () => ({
    meta: [
      { title: "Goals — Evolution" },
      { name: "description", content: "Goals module of Evolution OS." },
      { property: "og:title", content: "Goals — Evolution" },
      { property: "og:description", content: "Goals module of Evolution OS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GoalsPage,
});

function GoalsPage() {
  const { section } = Route.useSearch();
  return <GoalsWorkspace section={section} />;
}
