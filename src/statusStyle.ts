import type { StatusProperty } from "./settings";

/**
 * Shows the color and emoji of a status on an element, or removes them if the status is not defined.
 * Only changes attributes, so it is safe for elements whose content is rendered by Obsidian.
 * @param property The status property the value belongs to, or `undefined` to remove the style.
 * @param value The status shown in the element.
 */
export function applyStatusStyle(
  el: HTMLElement,
  property: StatusProperty | undefined,
  value: string | undefined,
): void {
  const status = property?.options.find(({ name }) => name === value);

  setStatusColor(el, status?.color);
  setDataAttribute(
    el,
    "statusStyle",
    status?.color ? property?.colorStyle : undefined,
  );
  setDataAttribute(
    el,
    "statusEmoji",
    property?.showEmoji ? status?.emoji : undefined,
  );
}

/** Colors a kanban column like its status, depending on the settings of the property. */
export function applyColumnStyle(
  columnEl: HTMLElement,
  property: StatusProperty | undefined,
  value: string | undefined,
): void {
  const color =
    property?.columnColor === "none"
      ? undefined
      : property?.options.find(({ name }) => name === value)?.color;

  setStatusColor(columnEl, color);
  setDataAttribute(
    columnEl,
    "statusColumn",
    color ? property?.columnColor : undefined,
  );
}

function setStatusColor(el: HTMLElement, color: string | undefined): void {
  if (color) {
    el.style.setProperty("--status-color", color);
  } else {
    el.style.removeProperty("--status-color");
  }
}

function setDataAttribute(
  el: HTMLElement,
  name: string,
  value: string | undefined,
): void {
  if (value) {
    el.dataset[name] = value;
  } else {
    delete el.dataset[name];
  }
}
