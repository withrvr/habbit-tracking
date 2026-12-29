import { useState } from "preact/hooks";
import type { Streak } from "../../domain/streaks";
import type { Habit } from "../../domain/types";
import { habitsBySection, pages, sectionsByPage } from "../../state/app";
import { Icon } from "../../ui/Icon";

export interface Column<T> {
  title: string;
  /** Spoken when the title is only a sign. */
  name?: string;
  cell: (row: T) => preact.ComponentChildren;
  /** To sort by; null goes last. */
  value: (row: T) => number | null;
}

const UNIT = { day: "", week: "w", month: "m" };

/** The streak of a habit, in days, "3w" or "2m". A page or section has none of its own. */
export const STREAK_COLUMN: Column<{ streak: Streak | null }> = {
  title: "🔥",
  name: "streak",
  cell: ({ streak }) => (streak?.current ? `${streak.current}${UNIT[streak.unit]}` : "–"),
  value: ({ streak }) => streak?.current ?? null,
};

interface Node<T> {
  id: string;
  name: string;
  data: T;
  habit?: Habit;
  children: Node<T>[];
}

/** Page → Section → Habit. `measure` gives a row's figures, or null to leave it out. */
export function Tree<T>(props: {
  title: string;
  habits: Habit[];
  measure: (list: Habit[], habit?: Habit) => T | null;
  columns: Column<T>[];
  habitHref: (habit: Habit) => string;
  onHabit?: (habit: Habit) => void;
}) {
  const { measure, columns } = props;
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [sort, setSort] = useState<{ column: number; down: boolean } | null>(null);
  const wanted = new Set(props.habits);
  const node = (
    id: string,
    name: string,
    list: Habit[],
    children: Node<T>[],
    habit?: Habit,
  ): Node<T>[] => {
    const data = list.length > 0 ? measure(list, habit) : null;
    return data === null ? [] : [{ id, name, data, habit, children }];
  };
  const tree = pages.value
    .toSorted((a, b) => Number(!!a.archivedAt) - Number(!!b.archivedAt) || a.order - b.order)
    .flatMap((p) => {
      const all: Habit[] = [];
      const children = (sectionsByPage.value.get(p.id) ?? []).flatMap((s) => {
        const list = (habitsBySection.value.get(s.id) ?? []).filter((h) => wanted.has(h));
        all.push(...list);
        const rows = list.flatMap((h) => node(h.id, `${h.emoji} ${h.name}`, [h], [], h));
        return node(s.id, `${s.emoji} ${s.name}`, list, rows);
      });
      return node(p.id, `${p.emoji} ${p.name}`, all, children);
    });
  // With one page there is nothing else to see: show its sections at once.
  const isOpen = (n: Node<T>) => open.has(n.id) !== (tree.length === 1 && tree[0] === n);

  const order = (list: Node<T>[]) => {
    const by = sort && columns[sort.column];
    if (!by) return list;
    const of = (n: Node<T>) => by.value(n.data);
    return list.toSorted((a, b) => {
      const [x, y] = [of(a), of(b)];
      if (x === null || y === null) return Number(x === null) - Number(y === null);
      return sort.down ? y - x : x - y;
    });
  };
  const toggle = (id: string) => {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  const rows = (list: Node<T>[], depth: number): preact.VNode[] =>
    order(list).flatMap((n) => {
      const shown = isOpen(n);
      return [
        <tr key={n.id} class={`depth-${depth}`}>
          <th scope="row">
            {n.habit ? (
              <a
                href={props.habitHref(n.habit)}
                dir="auto"
                onClick={() => n.habit && props.onHabit?.(n.habit)}
              >
                {n.name.trim()}
              </a>
            ) : (
              <button type="button" aria-expanded={shown} onClick={() => toggle(n.id)}>
                <Icon name="chevron" size={16} />
                <span dir="auto">{n.name.trim()}</span>
              </button>
            )}
          </th>
          {columns.map((c) => (
            <td key={c.title}>{c.cell(n.data)}</td>
          ))}
        </tr>,
        ...(shown ? rows(n.children, depth + 1) : []),
      ];
    });

  if (tree.length === 0) return null;
  return (
    <section class="card chart-card" aria-label={props.title}>
      <header class="chart-head">
        <h2>{props.title}</h2>
      </header>
      <div class="table-scroll">
        <table class="data-table tree">
          <thead>
            <tr>
              <th scope="col">
                <span class="visually-hidden">Name</span>
              </th>
              {columns.map((c, i) => {
                const on = sort?.column === i;
                return (
                  <th
                    key={c.title}
                    scope="col"
                    aria-sort={on ? (sort.down ? "descending" : "ascending") : undefined}
                  >
                    <button
                      type="button"
                      aria-label={`Sort by ${c.name ?? c.title}`}
                      // Highest first, then lowest first, then as on the pages.
                      onClick={() =>
                        setSort(
                          !on
                            ? { column: i, down: true }
                            : sort.down
                              ? { ...sort, down: false }
                              : null,
                        )
                      }
                    >
                      {c.title}
                      {on && <span aria-hidden="true">{sort.down ? " ↓" : " ↑"}</span>}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>{rows(tree, 0)}</tbody>
        </table>
      </div>
    </section>
  );
}
