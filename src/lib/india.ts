export const INDIAN_CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi NCR",
  "Hyderabad",
  "Pune",
  "Chennai",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Kochi",
  "Chandigarh",
  "Indore",
  "Online (All India · IST)",
] as const;

export const EXPLORE_CITY_FILTERS = [
  "All India",
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Chennai",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Kochi",
] as const;

export const IST_AVAILABILITY_PRESETS = [
  "Weekday Evenings (7–9 PM IST)",
  "Weekend Mornings (9–11 AM IST)",
  "Tue/Thu Evenings (IST)",
  "Sunday Afternoons (IST)",
  "Flexible (IST)",
] as const;

export function formatIndianDateTime(isoString: string): string {
  try {
    const normalized = isoString.includes("T") ? isoString : `${isoString.replace(" ", "T")}Z`;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return isoString;
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(date);
  } catch {
    return isoString;
  }
}
