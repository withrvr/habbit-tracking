import { go } from "../../app/router";
import { habitsIn, sectionsIn } from "../../domain/ordering";
import { movePage, setArchived, setPageArchived } from "../../state/actions";
import { activePages, habits, pages, sections } from "../../state/app";
import { openSheet } from "../../state/sheet";
import { DropLine } from "../../ui/drag/DropLine";
import { useSortable } from "../../ui/drag/sortable";
import { Icon } from "../../ui/Icon";
import { SubPage } from "../../ui/SubPage";

/** Menu → Pages: order, edit, add, and everything archived. */
export default function Pages() {
  const sortable = useSortable({
    onMenu: (item) => openSheet({ kind: "page", id: item.id }),
    onDrop: (item, to) => void movePage(item.id, to.beforeId),
  });
  const archivedPages = pages.value.filter((p) => p.archivedAt !== null);
  const archivedHabits = habits.value.filter(
    (h) => h.archivedAt !== null && !archivedPages.some((p) => p.id === h.pageId),
  );
  const pageName = (id: string) => pages.value.find((p) => p.id === id)?.name;

  return (
    <SubPage title="Pages">
      <p class="hint">
        Today opens on the first page. Drag to change the order; tap a page to edit it.
      </p>
      <div class="page-list" ref={sortable.ref}>
        <ul class="habit-list">
          {activePages.value.map((p) => {
            const parts = sectionsIn(sections.value, p.id);
            const count = parts.reduce(
              (n, s) => n + habitsIn(habits.value, s.id).filter((h) => !h.archivedAt).length,
              0,
            );
            const item = { kind: "page", id: p.id } as const;
            const open = () => openSheet(item);
            return (
              <li key={p.id} class="habit-item" data-sort-source data-sort-page-row={p.id}>
                <span class="grip always" aria-hidden="true" {...sortable.grab(item)}>
                  <Icon name="grip" size={18} />
                </span>
                <button type="button" class="habit-row" {...sortable.press(item, open)}>
                  <span class="habit-emoji" aria-hidden="true">
                    {p.emoji}
                  </span>
                  <span class="habit-text">
                    <span class="habit-name" dir="auto">
                      {p.name}
                    </span>
                    <span class="habit-facts">
                      {count} habit{count === 1 ? "" : "s"}
                      {parts.length > 1 && ` · ${parts.length} sections`}
                    </span>
                  </span>
                  <Icon name="right" size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <DropLine />
      <div class="actions start">
        <button
          type="button"
          class="btn btn-primary"
          onClick={() => openSheet({ kind: "new-page" })}
        >
          <Icon name="plus" size={18} /> New page
        </button>
        <button type="button" class="btn" onClick={() => go("#/templates")}>
          From a template
        </button>
      </div>

      <h2 class="list-title">Archived</h2>
      {archivedPages.length + archivedHabits.length === 0 ? (
        <p class="muted">
          Nothing archived. Archiving hides a habit or page from that day on and keeps its history.
        </p>
      ) : (
        <ul class="plain-list archived">
          {archivedPages.map((p) => (
            <li key={p.id}>
              <span dir="auto">
                {p.emoji} {p.name} <small class="muted">page</small>
              </span>
              <button
                type="button"
                class="btn btn-small"
                aria-label={`Restore the ${p.name} page`}
                onClick={() => void setPageArchived(p, false)}
              >
                Restore
              </button>
            </li>
          ))}
          {archivedHabits.map((h) => (
            <li key={h.id}>
              <span dir="auto">
                {h.emoji} {h.name} <small class="muted">{pageName(h.pageId)}</small>
              </span>
              <button
                type="button"
                class="btn btn-small"
                aria-label={`Restore ${h.name}`}
                onClick={() => void setArchived(h, false)}
              >
                Restore
              </button>
            </li>
          ))}
        </ul>
      )}
    </SubPage>
  );
}
