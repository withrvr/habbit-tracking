import { useState } from "preact/hooks";
import { go, printHash } from "../../app/router";
import { cleanName } from "../../domain/factory";
import type { Page } from "../../domain/types";
import {
  addPage,
  deletePage,
  nudgePage,
  type PageInput,
  savePageAsTemplate,
  setPageArchived,
  ticksOf,
  updatePage,
} from "../../state/actions";
import { habits, pages, settings } from "../../state/app";
import { closeSheet, openSheet } from "../../state/sheet";
import { Action, ActionList } from "../../ui/ActionList";
import { Confirm } from "../../ui/Confirm";
import { ColorField, EmojiField, NameField } from "../../ui/forms/fields";
import { Sheet } from "../../ui/Sheet";

export const NewPage = () => (
  <PageForm
    title="New page"
    initial={{ name: "", emoji: "", color: "blue" }}
    submit="Add page"
    onSubmit={async (input) => (await addPage(input)) !== null}
  />
);

export function EditPage({ id }: { id: string }) {
  const page = pages.value.find((p) => p.id === id);
  if (!page) return null;
  return (
    <PageForm
      title="Edit page"
      initial={page}
      submit="Save"
      onSubmit={(input) => updatePage(page, input)}
    />
  );
}

function PageForm(props: {
  title: string;
  initial: PageInput;
  submit: string;
  onSubmit: (input: PageInput) => Promise<boolean>;
}) {
  const [name, setName] = useState(props.initial.name);
  const [emoji, setEmoji] = useState(props.initial.emoji);
  const [color, setColor] = useState(props.initial.color);
  const valid = cleanName(name).length > 0;
  return (
    <Sheet title={props.title} onClose={closeSheet}>
      <form
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) void props.onSubmit({ name, emoji, color }).then((ok) => ok && closeSheet());
        }}
      >
        <div class="field-row">
          <EmojiField value={emoji} onChange={setEmoji} />
          <NameField value={name} onChange={setName} placeholder="e.g. Gym" autoFocus />
        </div>
        <ColorField value={color} onChange={setColor} />
        <div class="actions sheet-actions">
          <button type="submit" class="btn btn-primary" disabled={!valid}>
            {props.submit}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

export function PageActions({ id }: { id: string }) {
  const [deleting, setDeleting] = useState(false);
  const page = pages.value.find((p) => p.id === id);
  if (!page) return null;
  const inside = habits.value.filter((h) => h.pageId === id);
  const ticks = ticksOf(inside).length;
  const count = `${inside.length} habit${inside.length === 1 ? "" : "s"}`;
  return (
    <Sheet title={`${page.emoji} ${page.name}`.trim()} onClose={closeSheet}>
      <p class="muted sheet-sub">
        {count}
        {page.archivedAt && " · archived"}
      </p>
      {deleting ? (
        <Confirm
          text={`Delete the “${page.name}” page${
            inside.length ? ` with ${count} and ${ticks} tick${ticks === 1 ? "" : "s"}` : ""
          }?${page.archivedAt ? "" : " Archive keeps them instead."}`}
          action="Delete page"
          onCancel={() => setDeleting(false)}
          onConfirm={() => void deletePage(page).then(closeSheet)}
        />
      ) : (
        <ActionList>
          {page.archivedAt ? (
            <Action
              icon="restore"
              onClick={() => void setPageArchived(page, false).then(closeSheet)}
            >
              Restore page
            </Action>
          ) : (
            <OpenPageActions page={page} />
          )}
          <Action
            icon="trash"
            danger
            onClick={() =>
              settings.value.confirmDelete
                ? setDeleting(true)
                : void deletePage(page).then(closeSheet)
            }
          >
            Delete page…
          </Action>
        </ActionList>
      )}
    </Sheet>
  );
}

const OpenPageActions = ({ page }: { page: Page }) => (
  <>
    <Action icon="edit" onClick={() => openSheet({ kind: "edit-page", id: page.id })}>
      Edit name, emoji and colour
    </Action>
    <Action icon="section" onClick={() => openSheet({ kind: "new-section", pageId: page.id })}>
      Add a section
    </Action>
    <Action icon="up" onClick={() => void nudgePage(page.id, -1)}>
      Move earlier
    </Action>
    <Action icon="down" onClick={() => void nudgePage(page.id, 1)}>
      Move later
    </Action>
    <Action icon="template" onClick={() => void savePageAsTemplate(page).then(closeSheet)}>
      Save as a template
    </Action>
    <Action
      icon="print"
      onClick={() => {
        closeSheet();
        go(printHash({ scope: "month", periodKey: null, page: page.id }));
      }}
    >
      Print a sheet
    </Action>
    <Action icon="archive" onClick={() => void setPageArchived(page, true).then(closeSheet)}>
      Archive page
    </Action>
  </>
);
