import { go } from "../../app/router";
import type { ISODate } from "../../domain/types";
import { activePages, currentPageId, defaultSectionId } from "../../state/app";
import { closeSheet, openSheet } from "../../state/sheet";
import { Action, ActionList } from "../../ui/ActionList";
import { Sheet } from "../../ui/Sheet";

/** What "+" adds: a habit, a section on the page being shown, or a page. */
export function AddSheet({ date }: { date: ISODate }) {
  const current = currentPageId.value;
  const page = activePages.value.find((p) => p.id === current) ?? activePages.value[0];
  return (
    <Sheet title="Add" onClose={closeSheet}>
      <ActionList>
        <Action
          icon="plus"
          onClick={() =>
            openSheet({ kind: "new-habit", date, sectionId: defaultSectionId("last") })
          }
        >
          New habit
        </Action>
        {page && (
          <Action
            icon="section"
            onClick={() => openSheet({ kind: "new-section", pageId: page.id })}
          >
            New section on {page.name}
          </Action>
        )}
        <Action icon="page" onClick={() => openSheet({ kind: "new-page" })}>
          New page
        </Action>
        <Action
          icon="template"
          onClick={() => {
            closeSheet();
            go("#/templates");
          }}
        >
          Page from a template
        </Action>
      </ActionList>
    </Sheet>
  );
}
