import { activePages, currentPageId, selectedPageId } from "../state/app";
import { Icon, type IconName } from "../ui/Icon";
import { go, type Route, route } from "./router";

const TABS: { label: string; icon: IconName; href: string; routes: Route["name"][] }[] = [
  { label: "Today", icon: "today", href: "#/today", routes: ["day", "new"] },
  { label: "Grid", icon: "grid", href: "#/week", routes: ["grid"] },
  { label: "Stats", icon: "stats", href: "#/stats", routes: ["stats", "habit", "compare"] },
  { label: "Notes", icon: "note", href: "#/notes", routes: ["notes"] },
  {
    label: "Menu",
    icon: "menu",
    href: "#/menu",
    routes: [
      "menu",
      "pages",
      "parts",
      "templates",
      "settings",
      "backup",
      "notifications",
      "report",
      "print",
      "share",
    ],
  },
];

/** Tabs at the bottom on a phone; a sidebar with the pages listed on a wide screen. */
export function Nav() {
  const { name } = route.value;
  return (
    <nav class="tabbar" aria-label="Main">
      {TABS.map((t) => {
        const on = t.routes.includes(name);
        return (
          <a
            key={t.href}
            href={t.href}
            class={on ? "is-on" : ""}
            aria-current={on ? "page" : undefined}
          >
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </a>
        );
      })}
      <ul class="side-pages">
        {activePages.value.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              class={currentPageId.value === p.id && name !== "menu" ? "is-on" : ""}
              onClick={() => {
                selectedPageId.value = p.id;
                if (name !== "day" && name !== "grid") go("#/today");
              }}
            >
              <span aria-hidden="true">{p.emoji}</span> <span class="side-name">{p.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
