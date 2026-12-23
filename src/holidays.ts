export type HolidayId = "hanukkah" | "purim" | "lagbaomer";

const HOLIDAYS: HolidayId[] = ["hanukkah", "purim", "lagbaomer"];
// Latin digits so the day parses the same on every device; month names stay in Hebrew.
const hebrewDate = (() => {
  try {
    return new Intl.DateTimeFormat("he-u-ca-hebrew-nu-latn", { day: "numeric", month: "long" });
  } catch {
    return null;
  }
})();

function override(): HolidayId | null {
  try {
    const value = new URLSearchParams(window.location.search).get("holiday");
    return HOLIDAYS.find((id) => id === value) ?? null;
  } catch {
    return null;
  }
}

/** The holiday whose weapon window contains `date`, or `?holiday=` when testing. Fully offline. */
export function activeHoliday(date = new Date()): HolidayId | null {
  const forced = override();
  if (forced) return forced;
  if (!hebrewDate) return null;
  try {
    const parts = hebrewDate.formatToParts(date);
    const day = Number(parts.find((part) => part.type === "day")?.value);
    const month = parts.find((part) => part.type === "month")?.value.trim() ?? "";
    if (!Number.isFinite(day)) return null;
    if ((month === "כסלו" && day >= 25) || (month === "טבת" && day <= 2)) return "hanukkah";
    // Purim falls in Adar, or Adar II in leap years (never Adar I).
    if ((month === "אדר" || /^אדר ב/.test(month)) && day >= 10 && day <= 16) return "purim";
    if (month === "אייר" && day >= 15 && day <= 21) return "lagbaomer";
  } catch (error) {
    console.error("Could not read the Hebrew date", error);
  }
  return null;
}
