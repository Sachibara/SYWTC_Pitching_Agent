import { mountClock } from "./sywtc-clock.js";
import { $ } from "./ui.js";

const WORK_TIME_ZONE = "America/New_York";

/** Keeps the masthead's company work date current and shows the shared SYWTC floating clock. */
export function setupClock() {
  let timer;
  function paintWorkDate() {
    const now = new Date();
    const el = $("workDate");
    if (el) el.textContent = new Intl.DateTimeFormat("en-US", {timeZone: WORK_TIME_ZONE, weekday: "long", month: "long", day: "numeric"}).format(now);
    clearTimeout(timer);
    timer = setTimeout(paintWorkDate, 60000 - now.getTime() % 60000);
  }
  paintWorkDate();
  mountClock();
}
