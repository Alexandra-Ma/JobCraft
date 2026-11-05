// The calendar day and the hour in Paris, whatever the server's time zone: the Tâches
// planifiées and the Journal des recherches speak Alexandra's time.

const dayFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Paris",
});

const hourFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Paris",
  hour: "numeric",
  hourCycle: "h23",
});

/** The calendar day in Paris of an instant, `YYYY-MM-DD`. */
export const parisDay = (instant: Date): string => dayFormat.format(instant);

/** The hour in Paris of an instant, from 0 to 23. */
export const parisHour = (instant: Date): number =>
  Number(hourFormat.format(instant));
