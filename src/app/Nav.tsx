import { formatDay } from "../domain/dates";
import { today } from "../state/app";
import { dayPercent } from "../state/scores";
import { DayScore } from "../ui/DayScore";
import { Fill } from "../ui/Fill";
import { Icon, type IconName } from "../ui/Icon";
import { ThemeButton } from "../ui/ThemeButton";
import { type Route, route } from "./router";
import { wide } from "./screen";

interface Tab {
  label: string;
  icon: IconName;
  href: string;
  on: (r: Route) => boolean;
}

const is =
  (...names: Route["name"][]) =>
  (r: Route) =>
    names.includes(r.name);
const isMonth = (r: Route) => r.name === "grid" && r.scope === "month";

const TODAY: Tab = { label: "Today", icon: "today", href: "#/today", on: is("day", "new") };
const WEEK: Tab = { label: "Week", icon: "grid", href: "#/week", on: is("grid") };
const REST: Tab[] = [
  { label: "Stats", icon: "stats", href: "#/stats", on: is("stats", "habit", "compare") },
  { label: "Notes", icon: "note", href: "#/notes", on: is("notes") },
  // Everything else is behind the menu.
  {
    label: "Menu",
    icon: "menu",
    href: "#/menu",
    on: (r) => ![TODAY, WEEK, ...REST.slice(0, 2)].some((t) => t.on(r)),
  },
];
/** The bar of a phone has room for five: the month is one tap from the week. */
const SMALL = [TODAY, WEEK, ...REST];
const WIDE: Tab[] = [
  TODAY,
  { ...WEEK, on: (r) => WEEK.on(r) && !isMonth(r) },
  { label: "Month", icon: "grid", href: "#/month", on: isMonth },
  ...REST,
];

const Tabs = ({ list }: { list: Tab[] }) => (
  <nav class="tabbar" aria-label="Main">
    {list.map((t) => {
      const on = t.on(route.value);
      return (
        <a
          key={t.href}
          href={t.href}
          class={on ? "is-on" : ""}
          aria-current={on ? "page" : undefined}
        >
          <Icon name={t.icon} size={24} />
          <span>{t.label}</span>
        </a>
      );
    })}
  </nav>
);

/** A bar at the bottom; on a wide screen a panel at the left, which fills up with the day. */
export function Nav() {
  if (!wide.value) return <Tabs list={SMALL} />;
  const r = route.value;
  // The day on screen, or else today.
  const date = r.name === "day" && r.date ? r.date : today.value;
  return (
    <aside class="panel">
      <Fill percent={dayPercent(date)}>
        <Tabs list={WIDE} />
        <section class="score" aria-label={r.name === "day" ? "Progress" : "Today so far"}>
          <DayScore date={date} />
          <p>{date === today.value ? "Today" : formatDay(date)}</p>
        </section>
        <ThemeButton />
      </Fill>
    </aside>
  );
}
