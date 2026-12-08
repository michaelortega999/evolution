import { createFileRoute } from "@tanstack/react-router";
import { Sidebar } from "@/components/evolution/Sidebar";
import { AppBrandBar } from "@/components/evolution/AppBrandBar";
import { TopBar } from "@/components/evolution/TopBar";
import { Onboarding } from "@/components/evolution/Onboarding";
import { DashboardHologram } from "@/components/evolution/DashboardHologram";
import { HolographicRingDashboard } from "@/components/evolution/HolographicRingDashboard";
import { DesignedHomeLayout } from "@/components/evolution/DesignedHomeLayout";
import { getHomeLayout } from "@/lib/home-layouts";
import { FocusPanel, MobileDashboard } from "@/components/evolution/MobileDashboard";
import {
  WealthCard,
  NutritionCard,
  FitnessCard,
  JournalCard,
  InvestingCard,
  BusinessCard,
  HobbyCard,
} from "@/components/evolution/ModuleCards";
import { CalendarCard } from "@/components/evolution/CalendarCard";
import { MonthSelector } from "@/components/evolution/MonthSelector";
import { WeekViewCard } from "@/components/evolution/WeekViewCard";
import { useEvolutionData } from "@/lib/evolution-data";
import { useKeyboardShortcuts } from "@/lib/use-keyboard-shortcuts";
import { FirstWeekChecklist } from "@/components/evolution/FirstWeekChecklist";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Evolution — Life Operating System" },
      {
        name: "description",
        content:
          "Discipline. Focus. Consistency. Freedom. Track wealth, fitness, nutrition, journaling, and investing in one HUD.",
      },
      { property: "og:title", content: "Evolution — Life Operating System" },
      {
        property: "og:description",
        content:
          "Discipline. Focus. Consistency. Freedom. Track wealth, fitness, nutrition, journaling, and investing in one HUD.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { data } = useEvolutionData();
  useKeyboardShortcuts();
  const layout = getHomeLayout(data.settings.homeLayout);
  const cards = [
    ["Calendar", CalendarCard], ["Nutrition", NutritionCard], ["Wealth", WealthCard], ["Fitness", FitnessCard],
    ["Journal", JournalCard], ["Investing", InvestingCard], ["Business", BusinessCard], ["Hobby", HobbyCard],
  ] as const;
  const ordered = [...layout.first.flatMap(name => cards.filter(([key]) => key === name)),
    ...cards.filter(([name]) => !layout.first.includes(name))];
  const designed = ["core", "executive", "minimal", "growth", "grid", "workflow"].includes(layout.id);

  if (!data.profile.onboarded) {
    return <Onboarding />;
  }

  return (
    <>
      <MobileDashboard />
      <div className="dashboard-desktop hidden md:block min-h-screen p-4 md:p-6">
        <div
          className={`dashboard-shell mx-auto w-full max-w-[1600px] grid grid-cols-1 gap-6 ${designed ? "dashboard-shell--designed" : "lg:grid-cols-[240px_1fr]"}`}
          style={designed ? { gridTemplateColumns: "minmax(0, 1fr)" } : undefined}
        >
          {!designed && <div className="dashboard-sidebar hidden lg:block lg:sticky lg:top-6 lg:self-start lg:h-[calc(100vh-3rem)]">
            <Sidebar />
          </div>}

          <main className="dashboard-main flex flex-col gap-6 min-w-0">
            <FirstWeekChecklist />
            {layout.id === "ring" ? <HolographicRingDashboard /> : designed ? <DesignedHomeLayout variant={layout.id as "core" | "executive" | "minimal" | "growth" | "grid" | "workflow"} /> : <>
              <AppBrandBar />
              <div className="dashboard-greeting"><TopBar /></div>
              <div className="dashboard-months"><MonthSelector /></div>
              {layout.lead === "hologram" && <DashboardHologram />}
              {layout.lead === "timer" && <FocusPanel />}
              {layout.lead === "week" && <WeekViewCard />}
              {layout.id !== "command" && <style>{`@media(min-width:1100px){.dashboard-main .dashboard-card-grid{grid-template-columns:repeat(${layout.columns},minmax(0,1fr))}}`}</style>}
              <section className="dashboard-card-grid" aria-label="Dashboard overview">
                {ordered.map(([name, Card]) => <Card key={name} />)}
              </section>
              {layout.lead !== "week" && <WeekViewCard />}
              {layout.lead !== "hologram" && <DashboardHologram />}
            </>}

            <footer className="text-center hud-label text-[10px] text-muted-foreground py-4">
              Evolution · Growing today, building forever
            </footer>
          </main>
        </div>
      </div>
    </>
  );
}
