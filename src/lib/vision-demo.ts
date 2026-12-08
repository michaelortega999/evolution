// Public Vision demo: fictional sample data and scripted Evo replies.
// Pure and in-memory only. Nothing here touches localStorage, the cloud, storage or the AI endpoint.
import { defaultData, type EvoCategory, type EvoTask, type EvolutionData, type VisionBoardItem, type VisionFocus } from "./evolution-data";
import { goalFromVisionCard, linkGoal } from "./vision";
import { localISO } from "./utils";

export const DEMO_NAME = "User 1";

const day = (now: Date, offset: number) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() + offset);
  return localISO(d);
};

/** Fictional board for "User 1"; dates are relative to today so the demo never looks stale. */
export function buildVisionDemoData(now = new Date()): EvolutionData {
  const id = (p: string, i: number) => `demo-${p}-${i}`;
  const board: [string, VisionFocus, number, VisionBoardItem["size"], string][] = [
    ["Run a half marathon", "Fitness", 130, "large", "Prove to myself I can finish what I start."],
    ["Six months of expenses saved", "Wealth", 200, "medium", "Freedom to say no to work that doesn't fit."],
    ["Launch the coaching program", "Business", 85, "medium", "Help 10 people build better routines."],
    ["Trip to Japan", "Travel", 310, "small", "Celebrate a big year with family."],
    ["Cook at home 6 days a week", "Nutrition", 55, "small", "More energy, less spending on takeout."],
    ["Write every morning", "Journal", 80, "small", "Clear head before the day starts."],
  ];
  const cards: VisionBoardItem[] = board.map(([title, focusArea, offset, size, note], i) => ({
    id: id("vb", i), title, focusArea, targetDate: day(now, offset), size, note, order: i,
    createdAt: `${day(now, -30)}T12:00:00.000Z`,
  }));
  // Two dreams already became goals with tasks (first task done), so the Goals step has something to show.
  const goals = [0, 2].map((c) => ({ ...goalFromVisionCard(cards[c], id("goal", c)), current: c === 0 ? 35 : 20 }));
  const tasks = [0, 2].flatMap((c) => demoTasksFor(cards[c], now, `demo-task-${c}`).map((t, i) => (i === 0 ? { ...t, status: "Done" as const } : t)));
  const linked = cards.map((c, i) => (i === 0 || i === 2
    ? { ...linkGoal(c, id("goal", i)), taskIds: tasks.filter((t) => t.id.startsWith(`demo-task-${i}-`)).map((t) => t.id) }
    : c));
  return {
    ...defaultData,
    profile: { ...defaultData.profile, name: DEMO_NAME, onboarded: true },
    visionBoard: linked,
    goals,
    evoTasks: tasks,
    visionMilestones: ([
      ["Run 10K under 55 min", 40, false, "Fitness"],
      ["First 10 paying clients", 70, false, "Business"],
      ["Emergency fund at 50%", 25, false, "Wealth"],
      ["Meal-prep every Sunday for a month", -7, true, "Nutrition"],
    ] as const).map(([title, offset, done, focusArea], i) => ({ id: id("ms", i), title, date: day(now, offset), done, focusArea })),
    visionOutcomes: [
      { id: id("out", 0), kind: "desired", title: "Healthy, focused and financially calm by next year", actions: "Train 5x/week, save 20% of income, ship one project per quarter" },
      { id: id("out", 1), kind: "expected", title: "Steady progress with a few slow months", obstacles: "Busy seasons at work, travel" },
      { id: id("out", 2), kind: "adverse", title: "Burnout from doing too much at once", consequences: "Lost momentum", preventive: "Weekly review and one rest day" },
    ],
    visionReflections: [{ id: id("ref", 0), date: day(now, -1), text: "Consistency is beating intensity. Keep the streak alive.", focusArea: "Personal Goals" }],
  };
}

const TASK_CATEGORY: Partial<Record<VisionFocus, EvoCategory>> = {
  Fitness: "Fitness", Nutrition: "Nutrition", Wealth: "Wealth", Investing: "Investing", Trading: "Investing",
  Business: "Business", Hobby: "Hobby", Journal: "Journal",
};

/** Three scripted first steps for a dream, due over the next week. Pre-written, never AI. */
export function demoTasksFor(card: Pick<VisionBoardItem, "title" | "focusArea">, now: Date, prefix: string): EvoTask[] {
  const t = card.title.trim();
  const steps: [string, number, EvoTask["priority"]][] = [
    [`Write down what "${t}" looks like when it's done`, 0, "High"],
    [`Block 30 minutes this week for ${t}`, 2, "Medium"],
    [`Take the first small step toward ${t}`, 5, "Medium"],
  ];
  return steps.map(([text, offset, priority], i) => ({
    id: `${prefix}-${i}`, text, category: TASK_CATEGORY[card.focusArea ?? "Personal Goals"] ?? "Notes",
    priority, due: day(now, offset), status: "Not Started",
  }));
}

/** The three demo steps, in the same order as the real Evo -> Vision -> Goals sequence. */
export const DEMO_STEPS = [
  { id: "evo", label: "Evo", title: "Think with Evo", purpose: "Say an idea out loud. Evo turns it into a dream on your board." },
  { id: "vision", label: "Vision", title: "Envision your future", purpose: "See every dream in one place, with a date and a reason why." },
  { id: "goals", label: "Goals", title: "Execute with goals and tasks", purpose: "Each dream becomes a goal with small tasks you can finish." },
] as const;
export type DemoStep = (typeof DEMO_STEPS)[number]["id"];
export const demoStepFrom = (v: string | null | undefined): DemoStep => (v === "vision" || v === "goals" ? v : "evo");

/** Step 1 ideas, shown as buttons. */
export const DEMO_IDEAS = ["I want to learn guitar", "I want to run my first 10K", "I want to start a side business"] as const;

export const DEMO_EVO_GREETING =
  "Hi, I'm Evo. This is a demo with pre-written answers, and nothing is saved. " +
  "Tell me one thing you'd love to do. Tap an idea below or type your own, starting with \"I want to\".";

/** Scripted Step 1 reply: turns "I want to ..." into a board card title. */
export function demoIdeaReply(input: string): DemoReply {
  const q = input.trim();
  const m = q.match(/^(?:i\s+(?:want|would like|'d like|wanna)\s+to|i\s+want|my dream is to|add)\s+(.+)$/i);
  if (!m) return { text: "Try starting with \"I want to\", like \"I want to learn guitar\". I'll turn it into a dream on your board." };
  const raw = m[1].trim().replace(/[.!?]+$/, "");
  const title = (raw.charAt(0).toUpperCase() + raw.slice(1)).slice(0, 80);
  return {
    text: `Love it. I put "${title}" on your Vision board. Next, give it a reason why, then turn it into a goal with small tasks.`,
    action: { kind: "add-card", title },
  };
}

export type DemoAction = { kind: "add-card"; title: string } | { kind: "make-goal" } | { kind: "show"; tab: "board" | "time" | "timeline" | "outcomes" | "milestones" | "loop" };
export type DemoReply = { text: string; action?: DemoAction };

/** Starter questions shown as buttons, in beginner order. */
export const DEMO_STARTERS = [
  "What is this page?",
  "Turn my newest dream into a goal",
  "Add a dream to my board",
  "How do milestones work?",
  "What should I do first?",
  "Is this my real data?",
  "How do I get my own?",
] as const;

export const DEMO_GREETING =
  "Hi, I'm Evo. This is a demo, so my answers are pre-written and nothing you do here is saved. " +
  "You're looking at User 1's sample Vision board. Pick a question below or type one, and I'll show you around.";

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

/** Scripted, keyword-matched replies. No AI service is called. */
export function demoReply(input: string, data: Pick<EvolutionData, "visionBoard" | "visionMilestones">): DemoReply {
  const q = input.toLowerCase().trim();
  if (!q) return { text: "Type a question or tap one of the buttons below." };
  if (/\b(turn|make|convert)\b/.test(q) && q.includes("goal"))
    return {
      text: "Done. I made it a goal and added three small tasks, all linked to the card. Here they are on the Goals step. Tick a task off when it's done.",
      action: { kind: "make-goal" },
    };
  const add = q.match(/^(?:add|create|new)\b(?:\s+(?:a|an|the))?\s*(?:dream|card|goal|vision)?\s*(?:to my board|to the board)?\s*[:\-–]?\s*(.*)$/);
  if (add) {
    const raw = add[1]?.trim().replace(/^["']|["']$/g, "");
    const title = raw && raw.length >= 3 ? raw.slice(0, 80) : "Learn to surf";
    return {
      text: `Done. I added "${title}" to the board. In the real app you'd give it a focus area, a target date, a picture and a "why". Try editing it now. Changes vanish when you leave, because this is a demo.`,
      action: { kind: "add-card", title },
    };
  }
  if (has(q, "connect", "linked", "link", "goals and tasks"))
    return { text: "A dream on your Vision board can link to a goal, and the goal's small tasks link back to the same card. So every task you finish traces back to something you care about." };
  if (has(q, "real", "my data", "save", "saved", "privacy", "private"))
    return { text: "No, this is sample data for a made-up sample account called User 1. Nothing here is saved or sent anywhere, and refreshing the page resets it. In your own workspace, your board syncs privately to your account, and pictures stay in private storage." };
  if (has(q, "get my own", "sign up", "signup", "price", "cost", "buy", "start my", "account", "subscribe"))
    return { text: "Use the \"Get Evolution OS\" button at the top of this page. Once you're signed in, Vision lives in the sidebar, next to your goals, tasks and calendar." };
  if (has(q, "milestone"))
    return {
      text: `Milestones are the checkpoints between today and a dream. User 1 has ${data.visionMilestones.length}, each with a date and a focus area. Tick one off when it's done, and it moves your annual timeline forward.`,
      action: { kind: "show", tab: "milestones" },
    };
  if (has(q, "first", "start", "begin", "beginner", "new here", "how do i use"))
    return { text: "Start small: 1) Add one dream to the board. 2) Write one line on why it matters. 3) Give it a target date. 4) Add one milestone for this month. That's enough for day one. Evo can break it into tasks once you're in your own workspace." };
  if (has(q, "timeline", "year", "month", "annual"))
    return { text: "The Annual Timeline gives each month one objective and an optional picture, so you can see the whole year at a glance.", action: { kind: "show", tab: "timeline" } };
  if (has(q, "outcome", "worst", "adverse", "plan b"))
    return { text: "Outcomes help you plan for three futures: the one you want, the one you expect, and the one to avoid, with a preventive step for that last one.", action: { kind: "show", tab: "outcomes" } };
  if (has(q, "loop", "discipline", "habit", "routine"))
    return { text: "The Discipline Loop is plan, execute, review, improve. You write one action and one lesson each round, so daily effort stays tied to your vision.", action: { kind: "show", tab: "loop" } };
  if (has(q, "time", "focus area", "countdown"))
    return { text: "The Time Engine counts down to your nearest targets, and Focus Areas show how many dreams sit in each part of your life.", action: { kind: "show", tab: "time" } };
  if (has(q, "what is", "this page", "vision", "board", "help") || /\b(hi|hello|hey)\b/.test(q))
    return {
      text: `This is Vision, where your long-term direction lives. The board holds your big dreams (User 1 has ${data.visionBoard.length}). Each card gets a focus area, a target date and a reason why. Milestones, the annual timeline and outcomes turn those dreams into steps.`,
      action: { kind: "show", tab: "board" },
    };
  return { text: "In this demo I only know a few beginner questions. Try one of the buttons below, like \"What should I do first?\". In your own workspace, the full Evo can help with much more." };
}
