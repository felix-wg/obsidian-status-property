import {
  Menu,
  setIcon,
  type PropertyRenderContext,
  type PropertyWidget,
  type PropertyWidgetComponent,
} from "obsidian";
import { isTemplateExpression, type StatusProperty } from "./settings";
import { applyStatusStyle } from "./statusStyle";

export const STATUS_TYPE = "status-properties";

/** Returns the definition of a status property, or `undefined` if there is none. */
type GetProperty = (propertyName: string) => StatusProperty | undefined;

/**
 * Creates the property widget that shows a status and opens a dropdown menu to change it.
 * @param getProperty Looks up the property, called on every render so settings changes apply.
 * @returns The widget to register with Obsidian's property type registry.
 */
export function createStatusWidget(getProperty: GetProperty): PropertyWidget {
  return {
    type: STATUS_TYPE,
    icon: "circle-dot",
    name: () => "Status",
    validate: (value) => value == null || typeof value === "string",
    render: (containerEl, value, context) =>
      new StatusDropdown(containerEl, value, context, getProperty),
  };
}

/**
 * Dropdown for a single status value.
 * Values outside the defined options are marked but never changed automatically.
 */
class StatusDropdown implements PropertyWidgetComponent {
  readonly type = STATUS_TYPE;
  private readonly buttonEl: HTMLButtonElement;
  private value = "";

  constructor(
    containerEl: HTMLElement,
    value: unknown,
    private readonly context: PropertyRenderContext,
    private readonly getProperty: GetProperty,
  ) {
    this.buttonEl = containerEl.createEl("button", {
      cls: "status-properties-dropdown",
      attr: { type: "button", "aria-haspopup": "menu" },
    });
    this.buttonEl.addEventListener("click", (event) => {
      event.stopPropagation();
      this.openMenu();
    });
    this.setValue(value);
  }

  focus(): void {
    this.buttonEl.focus();
  }

  /** Required by Obsidian when a note closes. Selections are saved immediately, so nothing is pending. */
  finishPopoverEdit(): void {}

  /** Shows the given value without writing it to the note. */
  setValue(value: unknown): void {
    this.value = typeof value === "string" ? value : "";

    const property = this.getProperty(this.context.key);
    const isInvalid =
      property !== undefined &&
      !isTemplateExpression(this.value) &&
      (this.value === ""
        ? !property.allowEmpty
        : !property.options.some(({ name }) => name === this.value));
    const invalidHint =
      this.value === "" ? "a status is required" : "not a defined status";

    this.buttonEl.empty();
    applyStatusStyle(this.buttonEl, property, this.value);
    this.buttonEl.toggleClass("is-empty", this.value === "");
    this.buttonEl.toggleClass("is-invalid", isInvalid);
    if (isInvalid) {
      setIcon(this.buttonEl.createSpan(), "alert-triangle");
    }
    this.buttonEl.createSpan({
      cls: "status-properties-name",
      text: this.value || "Empty",
    });
    setIcon(
      this.buttonEl.createSpan("status-properties-chevron"),
      "chevron-down",
    );
    this.buttonEl.setAttribute(
      "aria-label",
      `${this.context.key}: ${this.value || "Empty"}${isInvalid ? ` (${invalidHint})` : ""}`,
    );
  }

  private select(value: string): void {
    this.setValue(value);
    this.context.onChange(value || null);
  }

  private openMenu(): void {
    const property = this.getProperty(this.context.key);
    // Native menus cannot show the status colors.
    const menu = new Menu().setUseNativeMenu(false);

    if (!property?.options.length) {
      menu.addItem((item) =>
        item.setTitle("No statuses defined").setDisabled(true),
      );
    }
    for (const { name } of property?.options ?? []) {
      menu.addItem((item) =>
        item
          .setTitle(createStatusLabel(property, name))
          .setChecked(name === this.value)
          .onClick(() => this.select(name)),
      );
    }
    if (this.value !== "" && property?.allowEmpty !== false) {
      menu.addSeparator();
      menu.addItem((item) =>
        item.setTitle("Clear").onClick(() => this.select("")),
      );
    }

    const { left, bottom } = this.buttonEl.getBoundingClientRect();
    menu.showAtPosition({ x: left, y: bottom }, this.buttonEl.ownerDocument);
  }
}

function createStatusLabel(
  property: StatusProperty | undefined,
  name: string,
): DocumentFragment {
  return createFragment((fragment) =>
    applyStatusStyle(fragment.createSpan({ text: name }), property, name),
  );
}
