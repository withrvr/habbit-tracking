import { useEffect } from "preact/hooks";
import { fatalError, habits, meta, ready, updateMeta } from "../state/app";
import { sheet } from "../state/sheet";
import { Announcer } from "../ui/announce";
import { Icon } from "../ui/Icon";
import { lazy } from "../ui/lazy";
import { Toasts } from "../ui/Toasts";
import { Menu } from "../views/Menu";
import { TemplateList } from "../views/Templates";
import { Today } from "../views/Today";
import { Nav } from "./Nav";
import { back, go, route } from "./router";

const Grid = lazy(() => import("../views/Grid"));
const Notes = lazy(() => import("../views/Notes"));
const Pages = lazy(() => import("../views/Pages"));
const Parts = lazy(() => import("../views/Parts"));
const Sheets = lazy(() => import("../views/sheets"));

export function App() {
  // The sheets are one tap or hold away on every screen: have them ready.
  useEffect(() => {
    const id = setTimeout(Sheets.preload, 600);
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
  else if (r.name === "notes") view = <Notes />;
  else if (r.name === "pages") view = <Pages />;
  else if (r.name === "parts") view = <Parts />;
  else if (r.name === "templates")
    view = (
      <div class="menu">
        <header class="sub-head">
          <button type="button" class="icon-btn" aria-label="Back" onClick={() => back("#/menu")}>
            <Icon name="back" />
          </button>
          <h1 class="page-heading">Add a page from a template</h1>
        </header>
        <TemplateList onApplied={() => go("#/today")} />
      </div>
    );
  else {
    const date = r.name === "day" ? r.date : null;
    view = <Today key={r.name} date={date} openAdd={r.name === "new"} />;
  }

  return (
    <>
      <main class="main">{view}</main>
      <Nav />
      {sheet.value && <Sheets />}
      <Toasts />
      <Announcer />
    </>
  );
}
