import { addDays, addYears, format, isValid, parse } from "date-fns";

// Interpret calendar days in the user's local timezone. Never infer a missing AM/PM for bare hours.
export function mindSchedule(text: string, now = new Date()) {
  const lower = text.toLowerCase();
  const dates = [
    ...lower.matchAll(
      /\b(?:today|tomorrow|(?:next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{4})?|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?) +\d{1,2}(?:st|nd|rd|th)?(?:,? +\d{4})?)\b/g,
    ),
  ];
  const raw = dates.length === 1 ? dates[0][0] : "";
  let date = "";
  if (raw) {
    const day = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ].indexOf(raw.replace(/^next /, ""));
    let d: Date;
    if (raw === "today" || raw === "tomorrow") d = addDays(now, raw === "today" ? 0 : 1);
    else if (day >= 0) d = addDays(now, (day - now.getDay() + 7) % 7 || 7);
    else {
      const value = raw
        .replace(/(\d)(st|nd|rd|th)/, "$1")
        .replace(",", "")
        .replace(/^[a-z]+/, (m) => m.slice(0, 3));
      const year = /\d{4}/.test(value);
      d = parse(
        value,
        value.includes("-")
          ? "yyyy-MM-dd"
          : value.includes("/")
            ? "M/d" + (year ? "/yyyy" : "")
            : "MMM d" + (year ? " yyyy" : ""),
        now,
      );
      if (!year && isValid(d) && format(d, "yyyy-MM-dd") < format(now, "yyyy-MM-dd"))
        d = addYears(d, 1);
    }
    if (isValid(d)) date = format(d, "yyyy-MM-dd");
  }
  const times = [
    ...lower.matchAll(
      /\b(?:(0?[1-9]|1[0-2])(?::([0-5]\d))?\s*(am|pm)|([01]?\d|2[0-3]):([0-5]\d)(?!\s*(?:am|pm)))\b/g,
    ),
  ];
  const clock = (m?: RegExpMatchArray) => {
    if (!m) return "";
    const hour = m[3] ? (Number(m[1]) % 12) + (m[3] === "pm" ? 12 : 0) : Number(m[4]);
    return String(hour).padStart(2, "0") + ":" + (m[2] || m[5] || "00");
  };
  const range =
    times.length === 2 &&
    /^\s*(?:to|[-–—])\s*$/.test(lower.slice(times[0].index! + times[0][0].length, times[1].index));
  const ambiguous =
    dates.length > 1 ||
    (times.length > 1 && !range) ||
    /\b\d{1,2}\s*(?:to|[-–—])\s*\d{1,2}\s*(?:am|pm)\b/.test(lower);
  return {
    date,
    time: ambiguous ? "" : clock(times[0]),
    end: range && !ambiguous ? clock(times[1]) : "",
  };
}
