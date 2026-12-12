import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { uid, useEvolutionData, type GoalCategory } from "@/lib/evolution-data";
import type { MindNode } from "@/lib/mind-map";
import { mindSchedule } from "@/lib/mind-schedule";

const categories: GoalCategory[] = [
  "Business",
  "Fitness",
  "Wealth",
  "Trading",
  "Nutrition",
  "Hobby",
];

export function EvoNodeActions({ node }: { node: MindNode }) {
  const { data, mutate } = useEvolutionData();
  const suggestion = useMemo(
    () => mindSchedule(node.title + " " + node.body),
    [node.title, node.body],
  );
  const [dismissed, setDismissed] = useState(false);
  const [draft, setDraft] = useState<null | {
    calendar: boolean;
    title: string;
    date: string;
    time: string;
    end: string;
    category: GoalCategory;
    target: string;
  }>(null);
  const event = data.calendar.find((e) => e.id === node.eventId);
  const goal = data.goals.find(
    (g) => g.id === node.goalId || (node.reference?.kind === "goals" && g.id === node.reference.id),
  );
  const prompt = !event && !dismissed && (suggestion.date || suggestion.time);
  const open = (calendar: boolean) =>
    setDraft({
      calendar,
      title: node.title === "New idea" ? "" : node.title,
      ...mindSchedule(node.title + " " + node.body),
      category: "Business",
      target: "1",
    });
  const title = draft?.title.trim() || "";
  const same = (s: string) => s.trim().toLowerCase() === title.toLowerCase();
  const existing =
    draft &&
    (draft.calendar
      ? data.calendar.find((e) => same(e.title) && e.date === draft.date && e.time === draft.time)
      : data.goals.find((g) => same(g.title) && g.deadline === draft.date));
  const invalidRange = draft?.calendar && draft.end && draft.end <= draft.time;
  function save() {
    if (!draft || !title || invalidRange) return;
    const id = existing?.id ?? uid();
    const { calendar, date, time, end, category, target } = draft;
    mutate((p) => {
      const current = p.mindNodes.find((n) => n.id === node.id && !n.deleted);
      if (
        !current ||
        (calendar
          ? p.calendar.some((e) => e.id === current.eventId)
          : p.goals.some((g) => g.id === current.goalId))
      )
        return {};
      const mindNodes = p.mindNodes.map((n) =>
        n.id !== node.id ? n : calendar ? { ...n, eventId: id } : { ...n, goalId: id },
      );
      if (existing) return { mindNodes };
      if (calendar)
        return { mindNodes, calendar: [...p.calendar, { id, title, date, time, endTime: end }] };
      return {
        mindNodes,
        goals: [
          ...p.goals,
          {
            id,
            title,
            category,
            target: Number(target),
            current: 0,
            completed: false,
            deadline: date,
          },
        ],
      };
    });
    setDraft(null);
  }
  if (!node.title.trim() || (node.title === "New idea" && !node.body.trim())) return null;
  return (
    <section
      aria-label="Evo"
      className="col-span-full grid min-w-0 gap-2 rounded border border-primary/30 p-3"
    >
      <strong className="text-primary">Evo</strong>
      {event && (
        <a href="/calendar" className="break-words underline">
          View calendar · {event.date} · {event.time}
        </a>
      )}
      {goal && (
        <a href="/goals" className="break-words underline">
          View goal · {goal.title}
        </a>
      )}
      {!draft ? (
        <>
          {prompt && (
            <p aria-live="polite">
              I spotted{" "}
              {[
                suggestion.date && format(parseISO(suggestion.date), "EEE, MMM d, yyyy"),
                suggestion.time && format(parseISO("2000-01-01T" + suggestion.time), "h:mm a"),
              ]
                .filter(Boolean)
                .join(" at ")}
              . Want me to add this to your calendar?
            </p>
          )}
          {!event && (
            <button type="button" onClick={() => open(true)}>
              {prompt ? "Review event" : "Add to calendar"}
            </button>
          )}
          {prompt && (
            <button type="button" onClick={() => setDismissed(true)}>
              Not now
            </button>
          )}
          {!goal && (
            <button type="button" onClick={() => open(false)}>
              Make a goal
            </button>
          )}
        </>
      ) : (
        <form
          className="grid min-w-0 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <label>
            {draft.calendar ? "Event" : "Goal"} title
            <input
              required
              maxLength={120}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label>
            {draft.calendar ? "Date" : "Deadline (optional)"}
            <input
              required={draft.calendar}
              type="date"
              value={draft.date}
              onChange={(e) => setDraft({ ...draft, date: e.target.value })}
            />
          </label>
          {draft.calendar ? (
            <>
              <label>
                Start
                <input
                  required
                  type="time"
                  value={draft.time}
                  onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                />
              </label>
              <label>
                End
                <input
                  required
                  type="time"
                  value={draft.end}
                  onChange={(e) => setDraft({ ...draft, end: e.target.value })}
                />
              </label>
              {invalidRange && (
                <p role="alert">
                  Choose a later end time. Overnight shifts need separate blocks in Calendar.
                </p>
              )}
            </>
          ) : (
            <>
              <label>
                Category
                <select
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value as GoalCategory })}
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Target
                <input
                  type="number"
                  required
                  min="0.01"
                  step="any"
                  value={draft.target}
                  onChange={(e) => setDraft({ ...draft, target: e.target.value })}
                />
              </label>
            </>
          )}
          {existing && (
            <p>
              Already in {draft.calendar ? "Calendar" : "Goals"}. Link the existing record without
              changing it?
            </p>
          )}
          <button disabled={!title || !!invalidRange} type="submit">
            {existing ? "Link existing" : draft.calendar ? "Confirm event" : "Confirm goal"}
          </button>
          <button type="button" onClick={() => setDraft(null)}>
            Cancel
          </button>
        </form>
      )}
    </section>
  );
}
