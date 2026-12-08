import type { MindMap, MindNode, MindEdge } from "./mind-map";
import { localISO, type EvoRoutineRecord, type EvoAssistantMessage } from "./utils";
import {
  mergeValue,
  mergePhoneData,
  mergeHabitLog,
  sameJSON,
  applyAliases,
  recordRenames,
  type Rename,
  type IdAliases,
} from "./record-merge";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export type NutritionEntry = { date: string; calories: number; protein?: number; carbs?: number; fats?: number };
export type FitnessEntry = { date: string; workouts: number; label?: string };
export type InvestingEntry = { date: string; value: number };

export type DatasetKey = "nutrition" | "fitness" | "investing";

export type Meal = "ground_beef_rice" | "chicken_rice" | "greek_yogurt" | "broccoli";
export const MEALS: { key: Meal; label: string; kcal: number; p: number; c: number; f: number }[] = [
  { key: "ground_beef_rice", label: "Ground Beef & Rice", kcal: 450, p: 35, c: 35, f: 18 },
  { key: "chicken_rice", label: "Chicken & Rice", kcal: 380, p: 40, c: 38, f: 6 },
  { key: "greek_yogurt", label: "Greek Yogurt & Berries", kcal: 200, p: 20, c: 22, f: 2 },
  { key: "broccoli", label: "Broccoli", kcal: 150, p: 8, c: 18, f: 2 },
];

export type MealType = "Breakfast" | "Lunch" | "Dinner" | "Snack";
export const MEAL_TYPES: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

export type Hobby = "Cars" | "Guitar" | "Travel" | "Photography" | "Videography" | "Art";

export type GoalCategory = "Wealth" | "Fitness" | "Trading" | "Business" | "Nutrition" | "Hobby";
export interface Goal {
  id: string;
  title: string;
  category: GoalCategory;
  target: number;
  current: number;
  deadline: string;
  unit?: string;
  completed: boolean;
}

// ---------- Vision (personal board, time engine, annual timeline, outcomes, milestones, loop) ----------
export type VisionFocus =
  | "Fitness" | "Nutrition" | "Wealth" | "Investing" | "Business" | "Travel" | "Journal" | "Personal Goals"
  | "Trading" | "Hobby";
export type VisionTileSize = "small" | "medium" | "large";
export interface VisionBoardItem {
  id: string;
  title: string;
  note?: string;
  focusArea?: VisionFocus;
  targetDate?: string; // local YYYY-MM-DD
  /** Private storage path "<user id>/<item id>/<file>" — never a URL. */
  imagePath?: string;
  goalIds?: string[];
  taskIds?: string[];
  calendarEventIds?: string[];
  size?: VisionTileSize;
  order?: number;
  createdAt: string;
}
export interface VisionTimeline {
  id: string;
  title: string;
  focusArea?: VisionFocus;
  startDate: string;
  targetDate: string;
  goalIds?: string[];
  createdAt: string;
}
export interface VisionMilestone {
  id: string;
  timelineId?: string;
  title: string;
  date: string; // local YYYY-MM-DD
  done: boolean;
  focusArea?: VisionFocus;
  goalId?: string;
  taskId?: string;
  calendarEventId?: string;
}
export interface VisionReflection {
  id: string;
  date: string;
  text: string;
  focusArea?: VisionFocus;
  boardItemId?: string;
}
export interface VisionMonth {
  id: string; // "vm-<year>-<MM>"
  year: number;
  month: number; // 1–12
  objective?: string;
  imagePath?: string;
  milestoneIds?: string[];
  focusArea?: VisionFocus;
  done?: boolean;
  reflection?: string;
}
export type VisionOutcomeKind = "desired" | "expected" | "adverse";
export interface VisionOutcome {
  id: string;
  kind: VisionOutcomeKind;
  title?: string;
  actions?: string;
  obstacles?: string;
  consequences?: string;
  preventive?: string;
}
export type VisionLoopStep = "plan" | "execute" | "review" | "improve";
export interface VisionLoopEntry {
  id: string;
  step: VisionLoopStep;
  action?: string;
  intention?: string; // when / where / how
  worked?: string;
  setback?: string;
  lesson?: string;
  nextImprovement?: string;
}

export type ReminderOffset = 0 | 15 | 30 | 60 | 1440;

export interface CalendarEvent {
  id: string;
  date: string;
  time: string;
  endTime?: string;
  title: string;
  reminder?: ReminderOffset;
}

export type ThemeKey = "default" | "gold" | "orange" | "green" | "red" | "purple" | "white" | "black";

export interface AppearanceCustomization {
  primary: string;
  secondary: string;
  background: "glass" | "grid" | "minimal" | "gradient";
  glass: number;
  glow: number;
  blur: number;
  animations: boolean;
  dark: boolean;
}

export interface WorkflowAppearance {
  color: "blue" | "red" | "green" | "purple" | "pink" | "orange";
  design: "classic" | "rings" | "neural" | "hex" | "gyro" | "dots";
  size: number;
  lineWeight: number;
  motion: number;
}

export interface Settings {
  homeLayout?: string;
  workflowAppearance?: WorkflowAppearance;
  customization?: AppearanceCustomization | null;
  cardStyle?: "jarvis" | "glass" | "tactical" | "classic" | "minimal-clean" | "tech-hud" | "armored-edge";
  applyCardStyleGlobally?: boolean;
  theme: ThemeKey;
  notifications: {
    daily: boolean;
    goals: boolean;
    journal: boolean;
  };
}

export type FocusMode = "focus" | "short" | "long";
export type FocusTag =
  "Wealth" | "Nutrition" | "Fitness" | "Journal" | "Notes" | "Investing" | "Business" | "Hobby" | "Guitar";

export const FOCUS_TAGS: FocusTag[] = [
  "Wealth",
  "Nutrition",
  "Fitness",
  "Journal",
  "Notes",
  "Investing",
  "Business",
  "Hobby",
  "Guitar",
];

export interface FocusSession {
  id: string;
  startedAt: number;
  completedAt: number;
  durationSec: number;
  mode: FocusMode;
  task: string;
  tag?: FocusTag;
}

export interface FocusSettings {
  focusMin: number;
  shortMin: number;
  longMin: number;
  longEvery: number;
}

export const defaultFocusSettings: FocusSettings = {
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  longEvery: 4,
};

export interface Profile {
  name: string;
  tradingBalance: number;
  goal: number;
  calorieTarget: number;
  gymSessionsTarget: number;
  bench: number;
  squat: number;
  backrow: number;
  proteinTarget: number;
  carbsTarget: number;
  fatsTarget: number;
  waterTarget: number;
  mirror: [string, string, string];
  commitment: [string, string, string];
  onboarded: boolean;
  hologram: "bonsai" | "brain" | "earth" | "jarvis";
  /** First-week checklist: when the user first messaged Evo, and when they hid the checklist. */
  firstWeek?: { evoChattedAt?: string; dismissedAt?: string };
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

// ============ NEW INTERACTIVE TYPES ============

export type WorkoutType = "Push" | "Pull" | "Legs" | "Cardio" | "Full Body";
export interface WorkoutLog {
  id: string;
  date: string;
  type: WorkoutType;
  durationMin: number;
  notes?: string;
  /** "log" = canonical entry created after the counting fix (never mirrored in a legacy tally). */
  src?: "log";
}

export type PRLift = "bench" | "squat" | "backrow";
export interface PREntry {
  id: string;
  date: string;
  lift: PRLift;
  weight: number;
}

export type StressLevel = "Low" | "Medium" | "High";
export interface RecoveryEntry {
  id: string;
  date: string;
  sleepHours: number;
  stress: StressLevel;
}

// Weekly recurring training schedule (Mon..Sun)
export interface TrainingSlot {
  id: string;
  dayOfWeek: number; // 0=Mon..6=Sun
  time: string; // "HH:MM"
  endTime: string; // "HH:MM"
  title: string; // e.g. "Push Day"
  type: WorkoutType;
}

export type AssetCategory = "Cash" | "Investment" | "Property" | "Other";
export interface Asset {
  id: string;
  name: string;
  value: number;
  category: AssetCategory;
  date?: string;
}

export type TxType = "income" | "expense";
export interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: TxType;
  category: string;
}

export interface MealLog {
  id: string;
  date: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  time?: string; // "HH:MM"
  mealType?: MealType; // Breakfast | Lunch | Dinner | Snack
}

export interface GroceryItem {
  id: string;
  name: string;
  qty: string;
  category: string;
  done: boolean;
  unit?: string; // lbs | oz | cups | pieces
  cost?: number; // optional estimated cost
}

export interface WaterEntry {
  date: string;
  glasses: number;
}

export type Mood = "Great" | "Good" | "Neutral" | "Struggling" | "Difficult";
export interface JournalEntry {
  id: string;
  date: string;
  title: string;
  text: string;
  mood: Mood;
  tags: string[];
}

export interface Reflection {
  id: string;
  date: string;
  wins: string;
  challenges: string;
  lessons: string;
}

export type NoteCategory = "Trading Ideas" | "Business" | "Fitness" | "General" | "YouTube" | "Instagram";
export const NOTE_CATEGORIES: NoteCategory[] = [
  "Trading Ideas",
  "Business",
  "Fitness",
  "General",
  "YouTube",
  "Instagram",
];
export interface RichNote {
  id: string;
  date: string;
  title: string;
  body: string;
  category: NoteCategory;
}

export type Instrument = "MNQ" | "MES";
export type TradeDir = "Long" | "Short";
export type TradeGrade = "A+" | "B+" | "C-" | "F";
export const TRADE_GRADES: TradeGrade[] = ["A+", "B+", "C-", "F"];
export interface Trade {
  id: string;
  date: string;
  time?: string;
  instrument: Instrument;
  direction: TradeDir;
  entry: number;
  exit: number;
  contracts: number;
  pnl: number;
  notes?: string;
  strategyId?: string;
  grade?: TradeGrade;
  screenshot?: string;
}

export type StrategyStatus = "Active" | "In Development" | "Backtesting" | "Retired";
export const STRATEGY_STATUSES: StrategyStatus[] = ["Active", "In Development", "Backtesting", "Retired"];
export type StrategySession = "Asia" | "London" | "New York AM" | "Other";
export const STRATEGY_SESSIONS: StrategySession[] = ["Asia", "London", "New York AM", "Other"];
export interface TradeStrategy {
  id: string;
  number: string; // "001"
  name: string; // "Asia Sweep"
  status: StrategyStatus;
  session: StrategySession;
  entryTrigger: string;
  target: string;
  maxRisk: number;
  dailyLossLimit: number;
  weeklyLossLimit: number;
  timeExit: string;
  instruments: "MNQ" | "MES" | "Both";
  notes: string;
  grades: Record<TradeGrade, string>;
  backtest: {
    netProfitPct: number;
    winRate: number;
    totalTrades: number;
    sharpe: number;
    maxDrawdown: number;
  };
}

export const TRADING_START_BALANCE = 835;

// ---------- Trading Accounts (source of truth for trading assets) ----------
export interface TradingAccount {
  id: string;
  name: string; // "TradeDay Funded"
  company: string; // short logo mark, e.g. "TD"
  size: number; // funded account size, e.g. 50000
  startingBalance: number;
  createdDate: string; // YYYY-MM-DD
}

export type TradingTxType = "profit" | "loss";
export interface TradingTx {
  id: string;
  accountId: string;
  date: string; // YYYY-MM-DD
  time?: string;
  type: TradingTxType;
  amount: number; // positive; sign derived from type
  notes?: string;
}

export type TradingSessionKind = "Asia" | "London" | "New York";
export const TRADING_SESSIONS: TradingSessionKind[] = ["Asia", "London", "New York"];
export interface TradeJournalEntry {
  id: string;
  date: string;
  session: TradingSessionKind;
  review: string;
  tags: string[];
  pnl: number;
  image?: string;
  imageFit?: "cover" | "contain";
}

export interface WatchlistItem {
  id: string;
  ticker: string;
  price: number;
  notes?: string;
}

export type ProjectStatus = "Planning" | "In Progress" | "On Hold" | "Completed";
export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  progress: number;
  deadline: string;
  revenueTarget: number;
}

export interface RevenueEntry {
  id: string;
  date: string;
  amount: number;
  source: string;
  category: string;
}

export type TaskPriority = "High" | "Medium" | "Low";
export interface BizTask {
  id: string;
  text: string;
  priority: TaskPriority;
  due: string;
  category: string;
  done: boolean;
}

export interface CarMeet {
  id: string;
  date: string;
  location: string;
  cars: string;
  notes?: string;
}

export interface GuitarSession {
  id: string;
  date: string;
  durationMin: number;
  practiced: string;
}

export type TripStatus = "Planning" | "Booked" | "In Progress" | "Completed";
export interface Trip {
  id: string;
  destination: string;
  startDate: string;
  endDate: string;
  budget: number;
  status: TripStatus;
  notes?: string;
  packing: { id: string; item: string; done: boolean }[];
}

// ---------- Cars ----------
export interface Car {
  id: string;
  make: string;
  model: string;
  year: number;
  color: string;
  purchasePrice: number;
  currentValue: number;
}

export type CarExpenseType =
  "Gas" | "Insurance" | "Maintenance" | "Modification" | "Parking" | "Registration" | "Other";
export const CAR_EXPENSE_TYPES: CarExpenseType[] = [
  "Gas",
  "Insurance",
  "Maintenance",
  "Modification",
  "Parking",
  "Registration",
  "Other",
];
export interface CarExpense {
  id: string;
  carId: string;
  date: string;
  type: CarExpenseType;
  amount: number;
  notes?: string;
  // Gas-specific
  gallons?: number;
  pricePerGallon?: number;
  mileage?: number;
  // Linked transaction id in wealth
  txId?: string;
}

export type CarEventRsvp = "None" | "Interested" | "Going" | "Attended";
export interface CarEvent {
  id: string;
  name: string;
  date: string;
  location: string;
  description?: string;
  rsvp: CarEventRsvp;
  seed?: boolean; // built-in seed event
  calendarId?: string; // linked calendar event id
}

// ---------- Guitar ----------
export type SkillLevel = "Beginner" | "Developing" | "Intermediate" | "Advanced" | "Mastered";
export const SKILL_LEVELS: SkillLevel[] = ["Beginner", "Developing", "Intermediate", "Advanced", "Mastered"];
export interface GuitarSkill {
  id: string;
  name: string;
  level: SkillLevel;
}
export interface GuitarSong {
  id: string;
  title: string;
  artist: string;
  progress: number; // 0–100
  targetDate: string;
}

// ---------- Custom hobbies ----------
export interface CustomHobby {
  id: string;
  name: string;
  icon: string; // emoji
  weeklyHoursTarget: number;
  hours: number;
}

export interface EvolutionData {
  assistantRoutines?: EvoRoutineRecord[];
  assistantMessages?: EvoAssistantMessage[];
  supplementList?: { id: string; name: string; time: string; dose: string }[];
  supplementDone?: Record<string, string[]>;
  weightTracker?: {
    weights: { date: string; lbs: number }[];
    startingWeight: number | null;
    goalWeight: number | null;
  };
  /** Phone-design records with no desktop equivalent, kept per account (raw, versioned; not canonical). */
  phoneStore?: { v: number; data: Record<string, unknown> };
  profile: Profile;
  nutrition: NutritionEntry[];
  fitness: FitnessEntry[];
  investing: InvestingEntry[];
  meals: Meal[];
  notes: TodoItem[];
  journal: { date: string; text: string }[];
  hobby: { current: Hobby; hours: number };
  events: { date: string; text: string }[];
  goals: Goal[];
  calendar: CalendarEvent[];
  mindMaps: MindMap[];
  mindNodes: MindNode[];
  mindEdges: MindEdge[];
  visionBoard: VisionBoardItem[];
  visionTimelines: VisionTimeline[];
  visionMilestones: VisionMilestone[];
  visionReflections: VisionReflection[];
  visionMonths: VisionMonth[];
  visionOutcomes: VisionOutcome[];
  visionLoop: VisionLoopEntry[];
  settings: Settings;
  focusSessions: FocusSession[];
  focusSettings: FocusSettings;

  // New
  workouts: WorkoutLog[];
  prHistory: PREntry[];
  recovery: RecoveryEntry[];
  assets: Asset[];
  transactions: Transaction[];
  mealLogs: MealLog[];
  grocery: GroceryItem[];
  water: WaterEntry[];
  journalEntries: JournalEntry[];
  reflections: Reflection[];
  richNotes: RichNote[];
  trades: Trade[];
  strategies: TradeStrategy[];
  watchlist: WatchlistItem[];
  projects: Project[];
  revenue: RevenueEntry[];
  bizTasks: BizTask[];
  carMeets: CarMeet[];
  guitarSessions: GuitarSession[];
  trips: Trip[];

  // Hobby hub
  cars: Car[];
  carExpenses: CarExpense[];
  carEvents: CarEvent[];
  guitarSkills: GuitarSkill[];
  guitarSongs: GuitarSong[];
  guitarWeeklyHoursTarget: number;
  customHobbies: CustomHobby[];
  weeklyHobbyTargets: { travel: number; cars: number; guitar: number };
  trainingSchedule: TrainingSlot[];
  netWorthSnapshots: NetWorthSnapshot[];
  evoTasks: EvoTask[];
  habitLog: Record<string, string[]>;
  customHabits: EvoHabit[];
  habitOrder: string[];
  hiddenHabits: string[];
  timeLogs: TimeLog[];
  tradingAccounts: TradingAccount[];
  tradingTxns: TradingTx[];
  tradeJournal: TradeJournalEntry[];
}

export interface EvoHabit {
  id: string;
  name: string;
  category: EvoCategory;
  emoji?: string;
  timeFactor?: { minutes: number; module: EvoCategory };
}

export interface TimeLog {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  module: EvoCategory;
  habitId?: string;
  source: "habit" | "focus";
  label: string;
  ts: number;
}

export type EvoCategory = "Wealth" | "Nutrition" | "Fitness" | "Journal" | "Notes" | "Investing" | "Business" | "Hobby";

export type EvoTaskPriority = "High" | "Medium" | "Low";
export type EvoTaskStatus = "Not Started" | "In Progress" | "Done";
export interface EvoTask {
  id: string;
  text: string;
  category: EvoCategory;
  priority: EvoTaskPriority;
  due: string;
  status: EvoTaskStatus;
}

export interface NetWorthSnapshot {
  id: string;
  monthKey: string; // YYYY-MM
  value: number;
}

const STORAGE_KEY = "evolution:data:v2";
export const STORAGE_VERSION = 6;

type StoredShape = Partial<EvolutionData> & { _version?: number };

// Future migrations: add cases as the schema evolves.
function migrate(parsed: StoredShape): StoredShape {
  const v = parsed._version ?? 1;
  if (v === STORAGE_VERSION) return parsed;
  const next: StoredShape = { ...parsed };
  // Older versions used to wipe wealth/revenue/trading records here. That was destructive and has
  // been removed: valid legacy records are kept as-is; only genuinely missing structures get defaults
  // (hydrate fills them). Nothing is deleted or reassigned.
  if (!Array.isArray(next.tradingAccounts)) next.tradingAccounts = undefined;
  next._version = STORAGE_VERSION;
  return next;
}

export const defaultProfile: Profile = {
  name: "Your Name",
  tradingBalance: 0,
  goal: 0,
  calorieTarget: 2000,
  gymSessionsTarget: 4,
  bench: 0,
  squat: 0,
  backrow: 0,
  proteinTarget: 160,
  carbsTarget: 220,
  fatsTarget: 65,
  waterTarget: 8,
  mirror: ["", "", ""],
  commitment: ["", "", ""],
  onboarded: false,
  hologram: "bonsai",
};

export const defaultData: EvolutionData = {
  profile: defaultProfile,
  nutrition: [],
  fitness: [],
  investing: [],
  meals: [],
  notes: [],
  journal: [],
  hobby: { current: "Guitar", hours: 0 },
  events: [],
  goals: [],
  calendar: [],
  mindMaps: [],
  mindNodes: [],
  mindEdges: [],
  visionBoard: [],
  visionTimelines: [],
  visionMilestones: [],
  visionReflections: [],
  visionMonths: [],
  visionOutcomes: [],
  visionLoop: [],
  settings: {
    cardStyle: "jarvis",
    applyCardStyleGlobally: true,
    theme: "default",
    notifications: { daily: true, goals: true, journal: false },
  },
  focusSessions: [],
  focusSettings: defaultFocusSettings,

  workouts: [],
  prHistory: [],
  recovery: [],
  assets: [],
  transactions: [],
  mealLogs: [],
  grocery: [],
  water: [],
  journalEntries: [],
  reflections: [],
  richNotes: [],
  trades: [],
  strategies: [],
  watchlist: [],
  projects: [],
  revenue: [],
  bizTasks: [],
  carMeets: [],
  guitarSessions: [],
  trips: [],

  cars: [],
  carExpenses: [],
  carEvents: [
    {
      id: "ce-seed-1",
      name: "Cars & Coffee — Downtown",
      date: nextSatISO(),
      location: "Main St Plaza",
      description: "Weekly enthusiast meet, 7–10am.",
      rsvp: "None",
      seed: true,
    },
    {
      id: "ce-seed-2",
      name: "Radwood Classic Show",
      date: futureISO(21),
      location: "Convention Center",
      description: "80s & 90s rad-era classics.",
      rsvp: "None",
      seed: true,
    },
    {
      id: "ce-seed-3",
      name: "JDM Sunday Drive",
      date: futureISO(14),
      location: "Canyon Loop",
      description: "Spirited drive + breakfast stop.",
      rsvp: "None",
      seed: true,
    },
    {
      id: "ce-seed-4",
      name: "Local Auto-X Round",
      date: futureISO(28),
      location: "Speedway South Lot",
      description: "Run what you brung, helmets required.",
      rsvp: "None",
      seed: true,
    },
    {
      id: "ce-seed-5",
      name: "Euro Meet",
      date: futureISO(35),
      location: "Riverside Park",
      description: "BMW, Porsche, Audi enthusiasts.",
      rsvp: "None",
      seed: true,
    },
    {
      id: "ce-seed-6",
      name: "Track Day — Beginner Friendly",
      date: futureISO(42),
      location: "Raceway Park",
      description: "HPDE, all skill levels welcome.",
      rsvp: "None",
      seed: true,
    },
  ],
  netWorthSnapshots: [],

  guitarSkills: [],
  guitarSongs: [],
  guitarWeeklyHoursTarget: 5,
  customHobbies: [],
  weeklyHobbyTargets: { travel: 2, cars: 3, guitar: 5 },
  trainingSchedule: [],
  evoTasks: [],
  habitLog: {},
  customHabits: [],
  habitOrder: [],
  hiddenHabits: [],
  timeLogs: [],
  tradingAccounts: seedTradingAccounts(),
  tradingTxns: seedTradingTxns(),
  tradeJournal: seedTradeJournal(),
};

function _today(): string {
  return localISO(new Date());
}
function _firstOfMonth(): string {
  const d = new Date();
  d.setDate(1);
  return localISO(d);
}
function _midMonth(): string {
  const d = new Date();
  d.setDate(Math.max(2, Math.floor(d.getDate() / 2)));
  return localISO(d);
}

function seedTradingAccounts(): TradingAccount[] {
  return [];
}
function seedTradingTxns(): TradingTx[] {
  return [];
}
function seedTradeJournal(): TradeJournalEntry[] {
  return [];
}

function futureISO(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return localISO(d);
}
function nextSatISO(): string {
  const d = new Date();
  const diff = (6 - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + diff);
  return localISO(d);
}

function hydrate(parsed: StoredShape): EvolutionData {
  const loaded: EvolutionData = {
    ...defaultData,
    ...parsed,
    profile: { ...defaultProfile, ...(parsed.profile ?? {}) },
    nutrition: Array.isArray(parsed.nutrition) ? parsed.nutrition : defaultData.nutrition,
    fitness: Array.isArray(parsed.fitness) ? parsed.fitness : defaultData.fitness,
    investing: Array.isArray(parsed.investing) ? parsed.investing : defaultData.investing,
    meals: parsed.meals ?? [],
    notes: (() => {
      const r = (parsed as { notes?: unknown }).notes;
      if (!Array.isArray(r)) return defaultData.notes;
      return r.map((n, i) =>
        typeof n === "string" ? { id: `n-legacy-${i}-${Date.now()}`, text: n, done: false } : (n as TodoItem),
      );
    })(),
    journal: parsed.journal ?? [],
    hobby: parsed.hobby ?? defaultData.hobby,
    events: parsed.events ?? [],
    goals: parsed.goals ?? [],
    calendar: parsed.calendar ?? [],
    mindMaps: Array.isArray(parsed.mindMaps) ? parsed.mindMaps : [],
    mindNodes: Array.isArray(parsed.mindNodes) ? parsed.mindNodes : [],
    mindEdges: Array.isArray(parsed.mindEdges) ? parsed.mindEdges : [],
    visionBoard: Array.isArray(parsed.visionBoard) ? parsed.visionBoard : [],
    visionTimelines: Array.isArray(parsed.visionTimelines) ? parsed.visionTimelines : [],
    visionMilestones: Array.isArray(parsed.visionMilestones) ? parsed.visionMilestones : [],
    visionReflections: Array.isArray(parsed.visionReflections) ? parsed.visionReflections : [],
    visionMonths: Array.isArray(parsed.visionMonths) ? parsed.visionMonths : [],
    visionOutcomes: Array.isArray(parsed.visionOutcomes) ? parsed.visionOutcomes : [],
    visionLoop: Array.isArray(parsed.visionLoop) ? parsed.visionLoop : [],
    settings: { ...defaultData.settings, ...(parsed.settings ?? {}) },
    focusSessions: parsed.focusSessions ?? [],
    focusSettings: { ...defaultFocusSettings, ...(parsed.focusSettings ?? {}) },
    workouts: parsed.workouts ?? [],
    prHistory: parsed.prHistory ?? [],
    recovery: parsed.recovery ?? [],
    assets: parsed.assets ?? [],
    transactions: parsed.transactions ?? [],
    mealLogs: parsed.mealLogs ?? [],
    grocery: parsed.grocery ?? [],
    water: parsed.water ?? [],
    journalEntries: parsed.journalEntries ?? [],
    reflections: parsed.reflections ?? [],
    richNotes: parsed.richNotes ?? [],
    trades: parsed.trades ?? [],
    strategies: Array.isArray(parsed.strategies) ? parsed.strategies : defaultData.strategies,
    watchlist: parsed.watchlist ?? [],
    projects: parsed.projects ?? defaultData.projects,
    revenue: parsed.revenue ?? [],
    bizTasks: parsed.bizTasks ?? [],
    carMeets: parsed.carMeets ?? [],
    guitarSessions: parsed.guitarSessions ?? [],
    trips: parsed.trips ?? [],
    cars: parsed.cars ?? [],
    carExpenses: parsed.carExpenses ?? [],
    carEvents: Array.isArray(parsed.carEvents) ? parsed.carEvents : defaultData.carEvents,
    guitarSkills: parsed.guitarSkills ?? [],
    guitarSongs: parsed.guitarSongs ?? [],
    guitarWeeklyHoursTarget: parsed.guitarWeeklyHoursTarget ?? 5,
    customHobbies: parsed.customHobbies ?? [],
    weeklyHobbyTargets: { ...defaultData.weeklyHobbyTargets, ...(parsed.weeklyHobbyTargets ?? {}) },
    trainingSchedule: parsed.trainingSchedule ?? defaultData.trainingSchedule,
    netWorthSnapshots: parsed.netWorthSnapshots ?? [],
    evoTasks: parsed.evoTasks ?? [],
    habitLog: parsed.habitLog ?? {},
    customHabits: parsed.customHabits ?? [],
    habitOrder: parsed.habitOrder ?? [],
    hiddenHabits: parsed.hiddenHabits ?? [],
    timeLogs: parsed.timeLogs ?? [],
    tradingAccounts: parsed.tradingAccounts ?? defaultData.tradingAccounts,
    tradingTxns: parsed.tradingTxns ?? defaultData.tradingTxns,
    tradeJournal: parsed.tradeJournal ?? defaultData.tradeJournal,
    supplementList: Array.isArray(parsed.supplementList) ? parsed.supplementList : defaultData.supplementList,
    supplementDone:
      parsed.supplementDone && typeof parsed.supplementDone === "object"
        ? parsed.supplementDone
        : defaultData.supplementDone,
  };
  return syncTradingAssets(loaded);
}

export function loadEvolutionData(): EvolutionData {
  return load();
}
export function saveEvolutionData(d: EvolutionData) {
  save(d);
}

function load(): EvolutionData {
  if (typeof window === "undefined") return defaultData;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData;
    return hydrate(migrate(JSON.parse(raw) as StoredShape));
  } catch {
    return defaultData;
  }
}

// ------------- Cloud sync -------------
// Safety rules:
//  • Nothing is pushed until the account's cloud copy has been read successfully.
//  • A failed read never counts as an "empty account" (so the cloud is never overwritten on error).
//  • Local data is tagged with its owner. When a different account signs in, the previous
//    owner's local data is archived (evolution:data:backup:<owner>) BEFORE anything is read,
//    so it is never shown to, merged into, or uploaded for the new account.
//  • A per-account "synced snapshot" (last state the cloud acknowledged) is the merge base:
//    local edits since then (including edits made offline, during a failed read, across retries
//    or before a reload) are applied record-by-record on top of the cloud copy — unrelated
//    remote records are never replaced.
//  • Failed saves keep the local changes dirty (snapshot not advanced) and retry later.
export const OWNER_KEY = "evolution:data:owner";
const BACKUP_PREFIX = "evolution:data:backup:";
const SYNCED_PREFIX = "evolution:data:synced:";
export type CloudStatus = "signed-out" | "loading" | "synced" | "saving" | "error";
let cloudStatus: CloudStatus = "loading";
let cloudUserId: string | null = null; // pushes allowed only for this user
let activatingFor: string | null = null; // user currently being loaded
let loadBaseline: { uid: string; data: EvolutionData } | null = null; // kept across retries
let cloudSaveTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryCount = 0;
let pendingSave: { uid: string; data: EvolutionData } | null = null;
// Single-flight writes: one upsert at a time; later edits coalesce into `queuedPush` (latest wins).
// `cloudGen` changes on every activation/sign-out so stale completions can't touch a new session.
let cloudGen = 0;
let localRev = 0; // bumps on every local write
let pushInFlight: Promise<boolean> | null = null;
let queuedPush: { uid: string; gen: number } | null = null;
let pulling = false; // an activation read is in flight
let activationTimer: ReturnType<typeof setTimeout> | null = null;
let readyResolved = false;
let resolveCloudReady: () => void = () => {};
/** Resolves once the signed-in user's cloud data has been pulled (or no session / load failed). */
export const cloudReady: Promise<void> =
  typeof window === "undefined"
    ? Promise.resolve()
    : new Promise((r) => {
        resolveCloudReady = r;
      });
function markReady() {
  if (readyResolved) return;
  readyResolved = true;
  resolveCloudReady();
}
function setCloudStatus(s: CloudStatus) {
  cloudStatus = s;
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("evolution:cloud-status", { detail: s }));
}
export function getCloudStatus(): CloudStatus {
  return cloudStatus;
}
export function getLocalOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

/** Three-way merge of whole data sets: local edits since `base` applied on top of `remote`. */
export function mergeEvolutionData(
  base: EvolutionData,
  local: EvolutionData,
  remote: EvolutionData,
  phoneRenames?: Rename[],
): EvolutionData {
  // Shallow copy: mergeValue may return the caller's local/remote object itself; never mutate inputs.
  const out = { ...(mergeValue(base, local, remote, 0) as object) } as StoredShape & {
    phoneStore?: EvolutionData["phoneStore"];
  };
  // habitLog date lists are sets: merge membership per habit/date so concurrent checkoffs both survive.
  out.habitLog = mergeHabitLog(base?.habitLog, local?.habitLog, remote?.habitLog);
  // Phone data is merged per domain/record (not as one scalar) so independent edits survive.
  const data = mergePhoneData(base?.phoneStore?.data, local?.phoneStore?.data, remote?.phoneStore?.data, phoneRenames);
  if (data) out.phoneStore = { v: 1, data };
  else delete out.phoneStore;
  return hydrate(out);
}

/** Normalize only the local side using collision provenance from this exact merge. */
function withPhoneRenames(data: EvolutionData, renames: Rename[]): EvolutionData {
  if (!renames.length || !data.phoneStore?.data) return data;
  return {
    ...data,
    phoneStore: {
      ...data.phoneStore,
      data: applyAliases(data.phoneStore.data, recordRenames({}, renames)) as Record<string, unknown>,
    },
  };
}

/**
 * A cloud merge can rename this device's record while its frame still holds the old id.
 * Persist that explicit mapping before notifying consumers. The bridge applies it to both
 * the held frame snapshot and its base, so one atomic write carries the identity change.
 * Never apply it to a different owner's frame or guess a record from its text/content.
 */
function commitPhoneRenames(userId: string, renames: Rename[]): boolean {
  try {
    if (
      !renames.length ||
      typeof window === "undefined" ||
      getLocalOwner() !== userId ||
      localStorage.getItem("evolution:mobile-bridge:owner") !== userId
    )
      return true;
    const aliasKey = "evolution:mobile-bridge:id-alias:v1";
    const previous: IdAliases = JSON.parse(localStorage.getItem(aliasKey) ?? "{}");
    if (!previous || typeof previous !== "object" || Array.isArray(previous)) return false;
    localStorage.setItem(aliasKey, JSON.stringify(recordRenames(previous, renames)));
    return true;
  } catch {
    return false;
  } // do not advance the acknowledged local base without durable identity
}

function readSynced(uid: string): EvolutionData | null {
  try {
    const raw = localStorage.getItem(SYNCED_PREFIX + uid);
    return raw ? hydrate(migrate(JSON.parse(raw) as StoredShape)) : null;
  } catch {
    return null;
  }
}
function writeSynced(uid: string, data: EvolutionData) {
  try {
    localStorage.setItem(SYNCED_PREFIX + uid, JSON.stringify({ ...data, _version: STORAGE_VERSION }));
  } catch {
    try {
      localStorage.removeItem(SYNCED_PREFIX + uid);
    } catch {
      /* ignore */
    }
  }
}

type PullResult = { kind: "ok"; data: EvolutionData } | { kind: "empty" } | { kind: "error" };
async function pullCloud(userId: string): Promise<PullResult> {
  try {
    const { data, error } = await supabase.from("user_data").select("data").eq("user_id", userId).maybeSingle();
    if (error) return { kind: "error" };
    if (!data) return { kind: "empty" };
    return { kind: "ok", data: hydrate(migrate((data.data ?? {}) as StoredShape)) };
  } catch {
    return { kind: "error" };
  }
}

function scheduleRetry(uid: string) {
  if (retryTimer) clearTimeout(retryTimer);
  const delay = Math.min(60_000, 3000 * 2 ** retryCount++);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (cloudUserId === uid && getLocalOwner() === uid) void pushCloud(uid);
  }, delay);
}

type Row = { data: unknown; updated_at: string } | null;
async function readRow(userId: string): Promise<{ ok: true; row: Row } | { ok: false }> {
  try {
    const { data, error } = await supabase
      .from("user_data")
      .select("data, updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return { ok: false };
    return { ok: true, row: (data as Row) ?? null };
  } catch {
    return { ok: false };
  }
}
type WriteResult = "ok" | "conflict" | "error";
/** Compare-and-swap on user_data.updated_at (bumped by a DB trigger), so two devices can't overwrite each other. */
async function casWrite(userId: string, row: Row, payload: unknown): Promise<WriteResult> {
  try {
    if (row) {
      const { data, error } = await supabase
        .from("user_data")
        .update({ data: payload as never })
        .eq("user_id", userId)
        .eq("updated_at", row.updated_at)
        .select("updated_at");
      if (error) return "error";
      return Array.isArray(data) && data.length > 0 ? "ok" : "conflict";
    }
    const { error } = await supabase.from("user_data").insert({ user_id: userId, data: payload as never });
    if (!error) return "ok";
    return (error as { code?: string }).code === "23505" ? "conflict" : "error";
  } catch {
    return "error";
  }
}

/**
 * Single-flight sync: read the latest cloud copy, three-way merge this device's edits onto it
 * (base = last acknowledged snapshot), and write only if something changed — guarded by
 * updated_at so a concurrent write from another device forces a fresh read + re-merge with the
 * CURRENT local data (never an old payload). If a sync is in flight, another one is queued.
 */
function pushCloud(userId: string, _data?: EvolutionData): Promise<boolean> {
  if (cloudUserId !== userId || getLocalOwner() !== userId) return Promise.resolve(false); // account changed
  const gen = cloudGen;
  let rev = localRev;
  if (pushInFlight) {
    queuedPush = { uid: userId, gen }; // coalesced: re-reads the latest local data when it runs
    setCloudStatus("saving");
    return pushInFlight;
  }
  const isCurrent = () => gen === cloudGen && cloudUserId === userId && getLocalOwner() === userId;
  const run = (async () => {
    setCloudStatus("saving");
    for (let attempt = 0; attempt < 4; attempt++) {
      const r = await readRow(userId);
      if (!isCurrent()) return { ok: false, current: false };
      if (!r.ok) return { ok: false, current: true };
      const startRev = localRev;
      const local = load();
      const base = readSynced(userId) ?? local;
      const remote = r.row ? hydrate(migrate((r.row.data ?? {}) as StoredShape)) : null;
      const renames: Rename[] = [];
      const merged = remote ? mergeEvolutionData(base, local, remote, renames) : local;
      let res: WriteResult = "ok";
      if (!remote || !sameJSON(merged, remote)) {
        res = await casWrite(userId, r.row, JSON.parse(JSON.stringify({ ...merged, _version: STORAGE_VERSION })));
      }
      if (!isCurrent()) return { ok: res === "ok", current: false };
      if (res === "conflict") continue; // someone else wrote in between → re-read, re-merge
      if (res === "error") return { ok: false, current: true };
      // Normalize both local branches first: an in-flight edit/delete still targets this
      // device's renamed record, never the other client's record that kept its old id.
      const furtherRenames: Rename[] = [];
      const latest =
        localRev === startRev
          ? merged
          : mergeEvolutionData(
              withPhoneRenames(local, renames),
              withPhoneRenames(load(), renames),
              merged,
              furtherRenames,
            );
      if (!commitPhoneRenames(userId, [...renames, ...furtherRenames])) return { ok: false, current: true };
      writeSynced(userId, merged); // acknowledged payload + durable identity → new merge base
      retryCount = 0;
      if (!sameJSON(load(), latest)) writeLocal(latest);
      rev = localRev;
      if (remote && !sameJSON(merged, local)) window.dispatchEvent(new CustomEvent("evolution:cloud-refreshed"));
      return { ok: true, current: true };
    }
    return { ok: false, current: true }; // persistent contention → retry later, stays dirty
  })().then(({ ok, current }) => {
    pushInFlight = null;
    const q = queuedPush;
    queuedPush = null;
    const qValid = !!q && q.gen === cloudGen && cloudUserId === q.uid && getLocalOwner() === q.uid;
    if (!current) {
      if (qValid) void pushCloud(q!.uid);
      return ok;
    }
    if (!ok) {
      // Offline / rejected: local copy stays dirty (snapshot not advanced) and is retried with latest data.
      setCloudStatus("error");
      scheduleRetry(userId);
      return false;
    }
    if (qValid || (localRev !== rev && !pendingSave)) void pushCloud(userId);
    else setCloudStatus(pendingSave ? "saving" : "synced");
    return true;
  });
  pushInFlight = run;
  return run;
}

/** Lightweight refresh of an active account (focus / foreground / reconnect / interval). No overlap. */
function refreshCloud(): void {
  const uid = cloudUserId;
  if (!uid || pulling || pushInFlight || pendingSave || getLocalOwner() !== uid) return;
  void pushCloud(uid);
}

function cancelPendingSave() {
  if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
  if (retryTimer) clearTimeout(retryTimer);
  cloudSaveTimer = null;
  retryTimer = null;
  pendingSave = null;
  queuedPush = null;
}

function scheduleCloudSave(data: EvolutionData) {
  if (!cloudUserId) return; // not verified yet → stays local; merged in on the next successful read
  cancelPendingSave();
  const uid = cloudUserId;
  pendingSave = { uid, data };
  cloudSaveTimer = setTimeout(() => {
    pendingSave = null;
    cloudSaveTimer = null;
    void pushCloud(uid, data);
  }, 800);
}

function writeLocal(data: EvolutionData) {
  localRev++;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, _version: STORAGE_VERSION }));
  window.dispatchEvent(new CustomEvent("evolution:data-updated"));
}

/** Archive the previous owner's local data and load this account's own device copy (or a clean slate). */
export const GUEST_OWNER = "guest";
function switchLocalOwner(userId: string) {
  const owner = getLocalOwner();
  if (owner === userId) return;
  if (owner) {
    window.dispatchEvent(new CustomEvent("evolution:owner-changing", { detail: { from: owner, to: userId } }));
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) localStorage.setItem(BACKUP_PREFIX + owner, raw);
    const mine = localStorage.getItem(BACKUP_PREFIX + userId);
    if (mine) localStorage.setItem(STORAGE_KEY, mine);
    else localStorage.removeItem(STORAGE_KEY);
  }
  localStorage.setItem(OWNER_KEY, userId);
  window.dispatchEvent(new CustomEvent("evolution:data-updated"));
  if (owner) window.dispatchEvent(new CustomEvent("evolution:owner-changed", { detail: { from: owner, to: userId } }));
}

async function activateCloudForUser(userId: string, attempt = 0): Promise<void> {
  if (cloudUserId === userId || (activatingFor === userId && attempt === 0)) return;
  if (attempt > 0 && (activatingFor !== userId || pulling)) return;
  if (activationTimer) {
    clearTimeout(activationTimer);
    activationTimer = null;
  }
  if (attempt === 0 || cloudUserId !== null) cloudGen++;
  const gen = cloudGen;
  cancelPendingSave();
  cloudUserId = null;
  activatingFor = userId;
  setCloudStatus("loading");
  switchLocalOwner(userId);
  if (!loadBaseline || loadBaseline.uid !== userId) loadBaseline = { uid: userId, data: load() };
  pulling = true;
  let res: PullResult;
  try {
    res = await pullCloud(userId);
  } finally {
    if (gen === cloudGen) pulling = false;
  }
  if (gen !== cloudGen || activatingFor !== userId || getLocalOwner() !== userId) return; // signed out / switched during load

  if (res.kind === "error") {
    setCloudStatus("error");
    markReady(); // UI runs on this account's local data; uploads stay disabled, edits stay local
    if (attempt < 4) {
      activationTimer = setTimeout(
        () => {
          activationTimer = null;
          if (gen === cloudGen && activatingFor === userId) void activateCloudForUser(userId, attempt + 1);
        },
        3000 * (attempt + 1),
      );
    }
    // After retries run out, recovery resumes via resumeCloudRead() (the browser "online" event).
    return;
  }

  activatingFor = null;
  cloudUserId = userId;
  const local = load();
  const base = readSynced(userId) ?? loadBaseline.data;
  loadBaseline = null;

  if (res.kind === "ok") {
    const renames: Rename[] = [];
    const merged = mergeEvolutionData(base, local, res.data, renames);
    if (!commitPhoneRenames(userId, renames)) {
      setCloudStatus("error");
      scheduleRetry(userId);
      markReady();
      return;
    }
    writeSynced(userId, res.data);
    writeLocal(merged);
    setCloudStatus("synced");
    if (!sameJSON(merged, res.data)) scheduleCloudSave(merged);
    window.dispatchEvent(new CustomEvent("evolution:cloud-loaded"));
  } else {
    // Brand-new account: seed it with this account's local data.
    await pushCloud(userId, local);
    window.dispatchEvent(new CustomEvent("evolution:cloud-loaded"));
  }
  markReady();
}

/** Reconnect: resume a safe read (then the usual merge) for an account whose load failed. */
function resumeCloudRead(): void {
  if (cloudUserId && cloudStatus === "error") {
    void pushCloud(cloudUserId, load());
    return;
  }
  const uid = activatingFor;
  if (!uid || cloudUserId || pulling || getLocalOwner() !== uid) return;
  if (activationTimer) {
    clearTimeout(activationTimer);
    activationTimer = null;
  }
  void activateCloudForUser(uid, 1); // fresh retry budget; owner/generation guards still apply
}

/**
 * Sign-out: stop syncing and mask the account's data. Its local copy (including unsynced edits) is
 * archived under its owner and restored on that account's next sign-in; the signed-out view starts
 * from a clean guest copy, so guest edits never alter the account's data.
 */
function maskSignedOutOwner() {
  if (typeof window === "undefined") return;
  const owner = getLocalOwner();
  if (!owner || owner === GUEST_OWNER) return;
  window.dispatchEvent(new CustomEvent("evolution:owner-changing", { detail: { from: owner, to: GUEST_OWNER } }));
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) localStorage.setItem(BACKUP_PREFIX + owner, raw);
  const guest = localStorage.getItem(BACKUP_PREFIX + GUEST_OWNER);
  if (guest) localStorage.setItem(STORAGE_KEY, guest);
  else localStorage.removeItem(STORAGE_KEY);
  localStorage.setItem(OWNER_KEY, GUEST_OWNER);
  window.dispatchEvent(new CustomEvent("evolution:data-updated"));
  window.dispatchEvent(new CustomEvent("evolution:owner-changed", { detail: { from: owner, to: GUEST_OWNER } }));
}

function deactivateCloud() {
  cloudGen++;
  pulling = false;
  if (activationTimer) {
    clearTimeout(activationTimer);
    activationTimer = null;
  }
  cancelPendingSave();
  cloudUserId = null;
  activatingFor = null;
  loadBaseline = null;
  maskSignedOutOwner();
  setCloudStatus("signed-out");
  markReady();
}

/** Test hooks (not used by the app). */
export const __cloudTest = {
  activateCloudForUser,
  deactivateCloud,
  resumeCloudRead,
  refreshCloud,
  idle: async () => {
    while (pushInFlight) await pushInFlight;
  },
  flushSave: () => {
    const p = pendingSave;
    cancelPendingSave();
    return p ? pushCloud(p.uid, p.data) : Promise.resolve(false);
  },
};

if (
  typeof window !== "undefined" &&
  typeof document !== "undefined" &&
  !(globalThis as { __EVO_NO_AUTO_CLOUD__?: boolean }).__EVO_NO_AUTO_CLOUD__
) {
  supabase.auth
    .getSession()
    .then(({ data }) => {
      if (data.session) void activateCloudForUser(data.session.user.id);
      else deactivateCloud();
    })
    .catch(() => deactivateCloud());
  supabase.auth.onAuthStateChange((event, session) => {
    if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session) {
      void activateCloudForUser(session.user.id);
    } else if (event === "SIGNED_OUT") {
      deactivateCloud();
    }
  });
  // Best-effort: start a pending save when the tab is hidden/closed. Not guaranteed to finish —
  // if it doesn't, the change stays dirty locally and is merged up on the next load.
  const flush = () => {
    if (!pendingSave) return;
    const { uid, data } = pendingSave;
    cancelPendingSave();
    void pushCloud(uid, data);
  };
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  window.addEventListener("online", () => {
    resumeCloudRead();
    refreshCloud();
  });
  window.addEventListener("focus", refreshCloud);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshCloud();
  });
  setInterval(refreshCloud, 60_000);
}

/** Hook: current cloud sync status for UI badges. */
export function useCloudStatus(): CloudStatus {
  const [s, setS] = useState<CloudStatus>("loading");
  useEffect(() => {
    setS(cloudStatus);
    const h = () => setS(cloudStatus);
    window.addEventListener("evolution:cloud-status", h);
    return () => window.removeEventListener("evolution:cloud-status", h);
  }, []);
  return s;
}

const PHONE_KEY = "evolution05:userdata:v4"; // phone design store (see mobile-bridge.ts)
const PHONE_BASE_KEY = "evolution:mobile-bridge:base:v1";
/** Archive the phone store, then empty its tasks/events and the bridge base. */
export function clearPhoneTasksForReset() {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(PHONE_KEY);
    if (raw) {
      localStorage.setItem(`${PHONE_KEY}:cleared:${getLocalOwner() ?? "local"}`, raw);
      const store = JSON.parse(raw);
      if (store?.tk) {
        store.tk.tasks = [];
        store.tk.events = [];
      }
      localStorage.setItem(PHONE_KEY, JSON.stringify(store));
    }
    localStorage.removeItem(PHONE_BASE_KEY);
  } catch {
    /* ignore */
  }
}

function save(data: EvolutionData) {
  if (typeof window === "undefined") return;
  writeLocal(data);
  scheduleCloudSave(data);
}

export function useEvolutionData() {
  const [data, setData] = useState<EvolutionData>(defaultData);

  useEffect(() => {
    setData(load());
    const handler = () => setData(load());
    window.addEventListener("evolution:data-updated", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("evolution:data-updated", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const mutate = useCallback((patch: Partial<EvolutionData> | ((prev: EvolutionData) => Partial<EvolutionData>)) => {
    const prev = load();
    const delta = typeof patch === "function" ? patch(prev) : patch;
    const next = { ...prev, ...delta };
    save(next);
    setData(next);
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    const prev = load();
    const next = { ...prev, profile: { ...prev.profile, ...patch } };
    save(next);
    setData(next);
  }, []);

  const reset = useCallback(() => {
    // Save defaults (also to the cloud) so cleared data does not come back on next load,
    // and clear the phone design's tasks/events + bridge base so they cannot sync back.
    clearPhoneTasksForReset();
    save(defaultData);
    setData(defaultData);
  }, []);

  return { data, mutate, updateProfile, reset };
}

// ---------- Derived metrics ----------

function today() {
  return localISO(new Date());
}

export function uid() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function mealTotals(meals: Meal[]) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const m of meals) {
    const item = MEALS.find((x) => x.key === m);
    if (!item) continue;
    t.kcal += item.kcal;
    t.p += item.p;
    t.c += item.c;
    t.f += item.f;
  }
  return t;
}

export function nutritionSummary(rows: NutritionEntry[], meals: Meal[], target: number, mealLogs: MealLog[] = []) {
  const today = todayDate();
  const todayLogs = mealLogs.filter((m) => m.date === today);
  const loggedQuick = mealTotals(meals);
  const loggedCustom = todayLogs.reduce(
    (acc, m) => ({
      kcal: acc.kcal + m.calories,
      p: acc.p + m.protein,
      c: acc.c + m.carbs,
      f: acc.f + m.fats,
    }),
    { kcal: 0, p: 0, c: 0, f: 0 },
  );
  // Only today's dated input counts — never fall back to an older day's numbers; zeros are real zeros.
  const last = rows.find((r) => r.date === today);
  const anyLogged = todayLogs.length > 0 || meals.length > 0;
  const kcal = anyLogged ? loggedQuick.kcal + loggedCustom.kcal : (last?.calories ?? 0);
  const protein = anyLogged ? loggedQuick.p + loggedCustom.p : (last?.protein ?? 0);
  const carbs = anyLogged ? loggedQuick.c + loggedCustom.c : (last?.carbs ?? 0);
  const fats = anyLogged ? loggedQuick.f + loggedCustom.f : (last?.fats ?? 0);
  return {
    last,
    target,
    calories: kcal,
    protein,
    carbs,
    fats,
    percent: target > 0 && Number.isFinite(target) ? Math.min(100, Math.round((kcal / target) * 100)) : 0,
  };
}

export function fitnessSummary(rows: FitnessEntry[], target: number) {
  const last7 = rows.slice(-7);
  const daysHit = last7.filter((r) => r.workouts > 0).length;
  return {
    data: last7.map((r) => r.workouts),
    labels: last7.map((r, i) => r.label ?? ["M", "T", "W", "T", "F", "S", "S"][i] ?? ""),
    daysHit,
    target,
  };
}

export function investingSummary(rows: InvestingEntry[]) {
  const data = rows.map((r) => r.value);
  const current = data[data.length - 1] ?? 0;
  const prev = data[data.length - 2] ?? current;
  const change = current - prev;
  const pct = prev ? (change / prev) * 100 : 0;
  return { data, current, change, pct };
}

export function wealthSummary(data: { assets: Asset[]; transactions: Transaction[] }) {
  const assetsTotal = data.assets.reduce((s, a) => s + a.value, 0);
  const income = data.transactions.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expenses = data.transactions.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  // Keep Wealth intentionally simple: every manually recorded expense is money owed/spent.
  // This keeps Total Liabilities, Cash Balance, Net Worth, charts, and Recent Transactions
  // driven by the same ledger instead of a separate bank-import state.
  const liabilities = expenses;
  const cash = income - expenses;
  const netWorth = assetsTotal + income - expenses;

  type E = { date: string; delta: number };
  const entries: E[] = [];
  for (const t of data.transactions) {
    entries.push({ date: t.date, delta: t.type === "income" ? t.amount : -t.amount });
  }
  for (const a of data.assets) {
    entries.push({ date: a.date ?? today(), delta: a.value });
  }
  entries.sort((a, b) => a.date.localeCompare(b.date));
  const series: number[] = [0];
  const labels: string[] = [""];
  let running = 0;
  for (const e of entries) {
    running += e.delta;
    series.push(running);
    labels.push(e.date);
  }
  const first = series[0];
  const last = series[series.length - 1];
  const pct = first !== 0 ? ((last - first) / Math.abs(first)) * 100 : last !== 0 ? 100 : 0;

  return { assetsTotal, income, expenses, liabilities, cash, netWorth, series, labels, pct };
}

export function todayDate() {
  return today();
}

// ---------- Nutrition helpers ----------

export function dayTotals(date: string, mealLogs: MealLog[]) {
  const logs = mealLogs.filter((m) => m.date === date);
  return logs.reduce(
    (a, m) => ({
      kcal: a.kcal + m.calories,
      p: a.p + m.protein,
      c: a.c + m.carbs,
      f: a.f + m.fats,
    }),
    { kcal: 0, p: 0, c: 0, f: 0 },
  );
}

export function nutritionStreak(mealLogs: MealLog[], target: number) {
  if (!target) return 0;
  let streak = 0;
  const d = new Date();
  // walk back day-by-day; today only counts if hit
  for (let i = 0; i < 365; i++) {
    const iso = localISO(new Date(d.getTime() - i * 86400000));
    const total = dayTotals(iso, mealLogs).kcal;
    const hit = total > 0 && total <= target * 1.05 && total >= target * 0.85;
    if (hit) streak++;
    else if (i > 0) break; // allow today to be in-progress without breaking
  }
  return streak;
}

export function weeklyAverage(mealLogs: MealLog[]) {
  const days: string[] = [];
  const d = new Date();
  for (let i = 6; i >= 0; i--) days.push(localISO(new Date(d.getTime() - i * 86400000)));
  const totals = days.map((iso) => dayTotals(iso, mealLogs).kcal);
  const logged = totals.filter((t) => t > 0);
  const avg = logged.length ? Math.round(logged.reduce((a, b) => a + b, 0) / logged.length) : 0;
  return { days, totals, avg };
}

export function mostLoggedMeal(mealLogs: MealLog[]) {
  const counts = new Map<string, number>();
  for (const m of mealLogs) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
  let best = "";
  let n = 0;
  for (const [name, c] of counts)
    if (c > n) {
      best = name;
      n = c;
    }
  return best ? { name: best, count: n } : null;
}

// ---------- Time-log helpers (Time Factor feature) ----------

export const WEEKDAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

export function weekStartMonday(d: Date = new Date()): Date {
  const out = new Date(d);
  const day = out.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  out.setDate(out.getDate() + diff);
  out.setHours(0, 0, 0, 0);
  return out;
}

export function weekDaysMonSun(start: Date = weekStartMonday()): string[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return localISO(d);
  });
}

export function weekLogs(logs: TimeLog[], start: Date = weekStartMonday()): TimeLog[] {
  const days = new Set(weekDaysMonSun(start));
  return logs.filter((l) => days.has(l.date));
}

export function groupMinutesBy<T extends string>(logs: TimeLog[], key: (l: TimeLog) => T): Record<T, number> {
  const out = {} as Record<T, number>;
  for (const l of logs) {
    const k = key(l);
    out[k] = (out[k] ?? 0) + l.minutes;
  }
  return out;
}

export function formatHm(mins: number): string {
  if (mins <= 0) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

// ---------- Trading account balance + Wealth sync ----------

export function accountBalance(accountId: string, accounts: TradingAccount[], txns: TradingTx[]): number {
  const acc = accounts.find((a) => a.id === accountId);
  if (!acc) return 0;
  const accountIds = new Set(accounts.map((a) => a.id));
  const primaryId = accounts[0]?.id;
  return (
    acc.startingBalance +
    txns
      .filter((t) => t.accountId === accountId || (accountId === primaryId && !accountIds.has(t.accountId)))
      .reduce((s, t) => s + (t.type === "profit" ? t.amount : -t.amount), 0)
  );
}

export function tradingTotals(accounts: TradingAccount[], txns: TradingTx[]) {
  const today = todayDate();
  const monthKey = today.slice(0, 7);
  let balance = 0,
    todayPnl = 0,
    monthPnl = 0;
  const perAccount: Record<string, { balance: number; today: number; month: number }> = {};
  const accountIds = new Set(accounts.map((a) => a.id));
  const primaryId = accounts[0]?.id;
  for (const acc of accounts) {
    let b = acc.startingBalance,
      tP = 0,
      mP = 0;
    for (const t of txns.filter(
      (x) => x.accountId === acc.id || (acc.id === primaryId && !accountIds.has(x.accountId)),
    )) {
      const signed = t.type === "profit" ? t.amount : -t.amount;
      b += signed;
      if (t.date === today) tP += signed;
      if (t.date.startsWith(monthKey)) mP += signed;
    }
    perAccount[acc.id] = { balance: b, today: tP, month: mP };
    balance += b;
    todayPnl += tP;
    monthPnl += mP;
  }
  return { balance, todayPnl, monthPnl, perAccount };
}

/** Rebuild `assets` so every trading account is mirrored as an Investment asset (`trading-{id}`). */
export function syncTradingAssets(next: EvolutionData): EvolutionData {
  const { perAccount } = tradingTotals(next.tradingAccounts, next.tradingTxns);
  const nonTrading = next.assets.filter((a) => !a.id.startsWith("trading-"));
  const tradingAssets: Asset[] = next.tradingAccounts.map((acc) => ({
    id: `trading-${acc.id}`,
    name: acc.name,
    value: Math.max(0, Math.round(perAccount[acc.id]?.balance ?? acc.startingBalance)),
    category: "Investment",
    date: acc.createdDate,
  }));
  return { ...next, assets: [...nonTrading, ...tradingAssets] };
}

// ------------- Derived counts (one counted source per record) -------------
/**
 * Workout sessions per day = max(legacy aggregate row, logged workouts on that day).
 * Older builds wrote BOTH an aggregate `fitness` row and a `workouts` entry per session, so adding
 * them double-counted; aggregate-only legacy days (no workout entries) still count.
 */
/**
 * Workouts logged after the counting fix carry `src: "log"`: they are the one canonical record and
 * never have a matching legacy aggregate tally. Untagged (older) workout entries may already be
 * included in a legacy aggregate row for the same day, which is ambiguous, so for those the larger
 * of the two counts is used (never summed, never deleted).
 */
export const isLoggedWorkout = (w: WorkoutLog) => w.src === "log";
export function workoutsOnDay(fitness: FitnessEntry[], workouts: WorkoutLog[], date: string): number {
  let legacyW = 0,
    logged = 0;
  for (const w of workouts)
    if (w.date === date) {
      if (isLoggedWorkout(w)) logged++;
      else legacyW++;
    }
  const agg = fitness.find((r) => r.date === date)?.workouts || 0;
  return Math.max(agg, legacyW) + logged;
}
export function workoutCount(
  fitness: FitnessEntry[],
  workouts: WorkoutLog[],
  inRange: (date: string) => boolean,
): number {
  const days = new Set<string>();
  for (const r of fitness) if (inRange(r.date)) days.add(r.date);
  for (const w of workouts) if (inRange(w.date)) days.add(w.date);
  let total = 0;
  for (const d of days) total += workoutsOnDay(fitness, workouts, d);
  return total;
}
/** New session (page or dashboard quick-log): one canonical, dated, identifiable workout entry. */
export function newLoggedWorkout(
  id: string,
  date: string,
  type: WorkoutType = "Full Body",
  durationMin = 0,
  notes?: string,
): WorkoutLog {
  return { id, date, type, durationMin, notes, src: "log" };
}
/** After deleting a workout: logged entries never touch tallies; legacy ones drop the aggregate only if it included them. */
export function fitnessAfterWorkoutDelete(
  fitness: FitnessEntry[],
  workouts: WorkoutLog[],
  removed: WorkoutLog,
): FitnessEntry[] {
  if (isLoggedWorkout(removed)) return fitness;
  const before = workouts.filter((w) => w.date === removed.date && !isLoggedWorkout(w)).length;
  return fitness.map((r) =>
    r.date === removed.date && r.workouts >= before && r.workouts > 0 ? { ...r, workouts: r.workouts - 1 } : r,
  );
}
/** Current local week (Mon–Sun) of counted sessions, same shape as fitnessSummary. */
export function fitnessWeek(fitness: FitnessEntry[], workouts: WorkoutLog[], target: number, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const dates = Array.from({ length: 7 }, (_, i) => {
    const x = new Date(monday);
    x.setDate(monday.getDate() + i);
    return localISO(x);
  });
  const data = dates.map((day) => workoutsOnDay(fitness, workouts, day));
  return {
    data,
    labels: ["M", "T", "W", "T", "F", "S", "S"],
    daysHit: data.filter((n) => n > 0).length,
    sessions: data.reduce((sum, n) => sum + n, 0),
    target,
    dates,
  };
}

// ------------- Trade review ↔ ledger linkage -------------
export const journalDailyTxId = (date: string) => `journal-daily-${date}`;
const signedTx = (t: TradingTx) => (t.type === "profit" ? Math.abs(t.amount) : -Math.abs(t.amount));
/** Ledger P/L for a day (the only source of truth for a review's P/L). */
export const ledgerDayPnl = (txns: TradingTx[], date: string) =>
  txns.filter((t) => t.date === date).reduce((a, t) => a + signedTx(t), 0);
/**
 * Saving a review: the ledger changes ONLY when the user explicitly changed the P/L field from the
 * value shown when the review was opened. The adjustment row (journal-daily-<date>) makes the day's
 * ledger total equal the entered value, once, on that row's existing account (else the first account).
 */
export function applyReviewPnl(
  txns: TradingTx[],
  accounts: TradingAccount[],
  date: string,
  entered: string,
  shown: string,
  note: string,
): TradingTx[] {
  const e = entered.trim();
  if (e === shown.trim() || e === "" || !Number.isFinite(Number(e))) return txns;
  const id = journalDailyTxId(date);
  const prevAdj = txns.find((t) => t.id === id);
  const rest = txns.filter((t) => t.id !== id);
  const accountId =
    prevAdj?.accountId && accounts.some((a) => a.id === prevAdj.accountId) ? prevAdj.accountId : accounts[0]?.id;
  if (!accountId) return txns;
  const delta = Number(e) - ledgerDayPnl(rest, date);
  if (delta === 0) return rest;
  return [...rest, { id, accountId, date, type: delta > 0 ? "profit" : "loss", amount: Math.abs(delta), notes: note }];
}
/** Keep stored review P/L equal to the ledger for the given dates (after ledger deletes/edits). */
export function refreshReviewPnl(
  journal: TradeJournalEntry[],
  txns: TradingTx[],
  dates: Set<string>,
): TradeJournalEntry[] {
  return journal.map((j) => (dates.has(j.date) ? { ...j, pnl: ledgerDayPnl(txns, j.date) } : j));
}

export const guitarMirrorId = (sessionId: string) => `gm-${sessionId}`;
// Only an explicit stored link (gm-<sessionId>) marks a focus record as a manual log's mirror.
// Unlinked legacy focus records are never guessed from text/duration/day: they stay counted and kept.
const isMirrorOf = (f: FocusSession, g: GuitarSession) => f.id === guitarMirrorId(g.id);
/** Guitar-tagged focus sessions that are NOT a mirror of a manual practice log (each counted once). */
export function guitarFocusOnly(focus: FocusSession[], guitar: GuitarSession[]): FocusSession[] {
  const used = new Set<string>();
  const mirrors = new Set<string>();
  for (const g of guitar) {
    const m = focus.find((f) => !used.has(f.id) && isMirrorOf(f, g));
    if (m) {
      used.add(m.id);
      mirrors.add(m.id);
    }
  }
  return focus.filter((f) => f.tag === "Guitar" && !mirrors.has(f.id));
}
/** Remove a manual practice log and only its own linked focus mirror. */
export function deleteGuitarSession(d: Pick<EvolutionData, "guitarSessions" | "focusSessions">, id: string) {
  const g = d.guitarSessions.find((s) => s.id === id);
  if (!g) return { guitarSessions: d.guitarSessions, focusSessions: d.focusSessions };
  const mirror = d.focusSessions.find((f) => isMirrorOf(f, g));
  return {
    guitarSessions: d.guitarSessions.filter((s) => s.id !== id),
    focusSessions: mirror ? d.focusSessions.filter((f) => f.id !== mirror.id) : d.focusSessions,
  };
}
