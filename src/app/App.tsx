import { useEffect } from "preact/hooks";
import { fatalError, habits, meta, ready, today, updateMeta } from "../state/app";
import { sheet } from "../state/sheet";
import { Announcer } from "../ui/announce";
import { lazy } from "../ui/lazy";
import { SubPage } from "../ui/SubPage";
import { Toasts } from "../ui/Toasts";
import { openSheets } from "../ui/toast";
import { Menu } from "../views/Menu";
import { Today } from "../views/Today";
import { Nav } from "./Nav";
import { go, type Route, route } from "./router";

const Grid = lazy(() => import("../views/Grid"));
const Stats = lazy(() => import("../views/Stats"));
const HabitStats = lazy(() => import("../views/HabitStats"));
const Compare = lazy(() => import("../views/Compare"));
const Notes = lazy(() => import("../views/Notes"));
const Pages = lazy(() => import("../views/Pages"));
const Parts = lazy(() => import("../views/Parts"));
const TemplateList = lazy(() => import("../views/Templates"));
const Settings = lazy(() => import("../views/Settings"));
const Backup = lazy(() => import("../views/Backup"));
const Notifications = lazy(() => import("../views/Notifications"));
const Report = lazy(() => import("../views/Report"));
const Print = lazy(() => import("../views/Print"));
const Share = lazy(() => import("../views/Share"));
const Sheets = lazy(() => import("../views/sheets"));

/** Known before the screen has loaded, so nothing jumps when it comes. */
function width(r: Route) {
  if (r.name === "grid" && r.scope === "month") return "is-month";
  return ["stats", "habit", "compare", "share"].includes(r.name) ? "is-charts" : "";
}

export function App() {
  // The sheets are one tap, hold or key away on every screen: have them ready.
  useEffect(() => {
    const id = setTimeout(() => {
      Sheets.preload();
      void import("./shortcuts").then((s) => s.listen());
    }, 600);
    return () => clearTimeout(id);
  }, []);

  // Ask the browser to protect storage once there is something worth keeping.
  useEffect(() => {
    if (ready.value && habits.value.length > 0 && !meta.value.persistAsked) {
      void navigator.storage?.persist?.().finally(() => void updateMeta({ persistAsked: true }));
    }
  });

  if (fatalError.value) {
    return (
      <main class="fatal">
        <div role="alert">
          <h1>Storage is not available</h1>
          <p>{fatalError.value}</p>
        </div>
      </main>
    );
  }
  if (!ready.value) return <main class="loading" aria-busy="true" />;

  const r = route.value;
  let view = null;
  if (r.name === "menu") view = <Menu />;
  else if (r.name === "grid") view = <Grid scope={r.scope} periodKey={r.key} />;
  else if (r.name === "stats") view = <Stats range={r.range} picks={r.picks} />;
  else if (r.name === "habit") view = <HabitStats key={r.id} id={r.id} range={r.range} />;
  else if (r.name === "compare") view = <Compare {...r} />;
  else if (r.name === "share") view = <Share card={r.card} picks={r.picks} />;
  else if (r.name === "print")
    view = <Print scope={r.scope} periodKey={r.key} page={r.page} blank={r.blank} />;
  else if (r.name === "notes") view = <Notes search={r.search} />;
  else if (r.name === "pages") view = <Pages />;
  else if (r.name === "parts") view = <Parts />;
  else if (r.name === "settings") view = <Settings />;
  else if (r.name === "notifications") view = <Notifications />;
  else if (r.name === "report")
    view = <Report key={r.kind} kind={r.kind} date={r.date ?? today.value} />;
  else if (r.name === "backup") view = <Backup />;
  else if (r.name === "templates")
    view = (
      <SubPage title="Add a page from a template">
        <TemplateList onApplied={() => go("#/today")} />
      </SubPage>
    );
  else {
    const date = r.name === "day" ? r.date : null;
    view = <Today key={r.name} date={date} add={r.name === "new" ? r.what : null} />;
  }

  return (
    <>
      <main class={`main ${width(r)}`}>{view}</main>
      <Nav />
      {sheet.value && <Sheets />}
      {openSheets.value === 0 && <Toasts />}
      <Announcer />
    </>
  );
}
