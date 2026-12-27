import type { BasesConfigFile, BasesConfigFileView } from "obsidian";

/** The groups of a view in display order. `null` is the group of notes without a value. */
export type GroupOrder = NonNullable<BasesConfigFileView["groupOrder"]>;

/**
 * Computes the new groups of a kanban view.
 * @param current The groups listed in the view, or `undefined` if the view has no manual order.
 * @param property The name of the status property the view is grouped by.
 * @returns The new groups, or `undefined` to leave the view unchanged.
 */
export type ComputeGroupOrder = (
  current: GroupOrder | undefined,
  property: string,
) => GroupOrder | undefined;

/**
 * Updates the groups of all grouped kanban views in a base.
 * @param config The parsed content of a base file, changed in place.
 * @returns The number of changed views.
 */
export function updateKanbanViews(
  config: BasesConfigFile | null,
  computeGroupOrder: ComputeGroupOrder,
): number {
  let updatedViews = 0;

  for (const view of config?.views ?? []) {
    const property = getGroupProperty(view);
    if (view.type !== "kanban" || !property) {
      continue;
    }

    const groupOrder = computeGroupOrder(view.groupOrder, property);
    if (groupOrder) {
      view.groupOrder = groupOrder;
      updatedViews++;
    }
  }

  return updatedViews;
}

/** Returns the content of all `base` code blocks in a note. */
export function extractBaseBlocks(note: string): string[] {
  const blocks = note.matchAll(
    /^(`{3,}|~{3,})base[ \t]*\r?\n([\s\S]*?)^\1[ \t]*\r?$/gm,
  );
  return [...blocks].map(([, , content = ""]) => content);
}

/** Returns the name of the note property a view is grouped by. */
export function getGroupProperty(
  view: BasesConfigFileView,
): string | undefined {
  const groupBy = view.groupBy as { property?: string } | undefined;
  return groupBy?.property?.replace(/^note\./, "");
}

/** Puts the statuses first in their defined order and keeps all other groups at the end. */
export function sortByStatus(
  groups: GroupOrder,
  statuses: string[],
): GroupOrder {
  return [
    ...statuses,
    ...groups.filter((group) => !statuses.some((name) => name === group)),
  ];
}

/**
 * Inserts new statuses after the status that precedes them in the settings.
 * The order of the existing groups stays as the user arranged it.
 * @returns The extended groups, or `undefined` if all new statuses are already listed.
 */
export function insertNewStatuses(
  groups: GroupOrder,
  statuses: string[],
  newStatuses: string[],
): GroupOrder | undefined {
  const result = [...groups];

  statuses.forEach((status, index) => {
    if (!newStatuses.includes(status) || result.includes(status)) {
      return;
    }
    const previousStatus = statuses
      .slice(0, index)
      .findLast((name) => result.includes(name));
    const position =
      previousStatus === undefined ? 0 : result.indexOf(previousStatus) + 1;
    result.splice(position, 0, status);
  });

  return result.length > groups.length ? result : undefined;
}
