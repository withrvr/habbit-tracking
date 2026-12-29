import { sheet } from "../../state/sheet";
import { AddSheet } from "./AddSheet";
import { HabitActions } from "./HabitActions";
import { EditHabit, NewHabit } from "./HabitForm";
import { EditPage, NewPage, PageActions } from "./PageSheets";
import { EditSection, NewSection, SectionActions } from "./SectionSheets";

/** Shows whichever sheet is open. One at a time, so each opens fresh. */
export default function Sheets() {
  const s = sheet.value;
  switch (s?.kind) {
    case undefined:
      return null;
    case "add":
      return <AddSheet date={s.date} />;
    case "new-habit":
      return <NewHabit key="new" date={s.date} sectionId={s.sectionId} />;
    case "edit-habit":
      return <EditHabit key={s.id} id={s.id} focus={s.focus} />;
    case "habit":
      return <HabitActions key={s.id} id={s.id} date={s.date} />;
    case "new-section":
      return <NewSection pageId={s.pageId} afterId={s.afterId} atHabitId={s.atHabitId} />;
    case "edit-section":
      return <EditSection key={s.id} id={s.id} />;
    case "section":
      return <SectionActions key={s.id} id={s.id} date={s.date} />;
    case "new-page":
      return <NewPage />;
    case "edit-page":
      return <EditPage key={s.id} id={s.id} />;
    case "page":
      return <PageActions key={s.id} id={s.id} />;
  }
}
