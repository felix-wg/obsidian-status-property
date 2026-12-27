import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_PROPERTY_CONFIG, type StatusProperty } from "../src/settings";
import { applyColumnStyle } from "../src/statusStyle";
import { createStatusWidget } from "../src/statusWidget";
import { FakeElement, Menu } from "./obsidianStub";

const STATUS: StatusProperty = {
  ...DEFAULT_PROPERTY_CONFIG,
  name: "status",
  options: [{ name: "Open", emoji: "📝", color: "#0000ff" }, { name: "Done" }],
};

function render(value: unknown, config: Partial<StatusProperty> = {}) {
  const containerEl = new FakeElement();
  const changes: unknown[] = [];
  let buttonEl = new FakeElement();
  const createEl = containerEl.createEl.bind(containerEl);
  containerEl.createEl = (tag, options) => (buttonEl = createEl(tag, options));

  const widget = createStatusWidget(() => ({ ...STATUS, ...config }));
  const component = widget.render(containerEl as never, value, {
    key: "status",
    onChange: (newValue) => changes.push(newValue),
  });
  return { buttonEl, changes, component };
}

function openMenu(buttonEl: FakeElement) {
  buttonEl.click();
  return Menu.lastOpened.items;
}

test("a defined status is shown with its color and emoji", () => {
  const { buttonEl } = render("Open");

  assert.equal(buttonEl.textContent, "Open");
  assert.equal(buttonEl.styles.get("--status-color"), "#0000ff");
  assert.equal(buttonEl.dataset.statusStyle, "dot");
  assert.equal(buttonEl.dataset.statusEmoji, "📝");
  assert.ok(!buttonEl.classes.has("is-invalid"));
});

test("the appearance options are applied", () => {
  const { buttonEl } = render("Open", { colorStyle: "chip", showEmoji: false });

  assert.equal(buttonEl.dataset.statusStyle, "chip");
  assert.equal(buttonEl.dataset.statusEmoji, undefined);
});

test("an undefined status is marked but not changed", () => {
  const { buttonEl, changes } = render("Unknown");

  assert.equal(buttonEl.textContent, "Unknown");
  assert.ok(buttonEl.classes.has("is-invalid"));
  assert.deepEqual(changes, []);
});

test("template expressions are not marked", () => {
  for (const value of ["<% tp.file.title %>", "{{status}}"]) {
    assert.ok(!render(value).buttonEl.classes.has("is-invalid"));
  }
});

test("an empty status is only marked if the property must not be empty", () => {
  assert.ok(!render(null).buttonEl.classes.has("is-invalid"));
  assert.ok(
    render(null, { allowEmpty: false }).buttonEl.classes.has("is-invalid"),
  );
});

test("selecting a status in the menu saves and shows it", () => {
  const { buttonEl, changes } = render("Open");
  const items = openMenu(buttonEl);

  assert.deepEqual(
    items.map(({ title, checked }) => [title, checked]),
    [
      ["Open", true],
      ["Done", false],
      ["Clear", false],
    ],
  );
  items[1]?.click();
  assert.deepEqual(changes, ["Done"]);
  assert.equal(buttonEl.textContent, "Done");
  assert.equal(buttonEl.styles.has("--status-color"), false);
});

test("clearing saves an empty value and is unavailable for required properties", () => {
  const { buttonEl, changes } = render("Open");
  openMenu(buttonEl).at(-1)?.click();
  assert.deepEqual(changes, [null]);

  const required = render("Open", { allowEmpty: false });
  assert.ok(
    openMenu(required.buttonEl).every(({ title }) => title !== "Clear"),
  );
});

test("the component offers the function Obsidian calls when a note closes", () => {
  assert.doesNotThrow(() => render("Open").component.finishPopoverEdit());
});

test("a kanban column is colored as configured and reset when it is reused", () => {
  const columnEl = new FakeElement();
  const style = (config: Partial<StatusProperty>, value: string) =>
    applyColumnStyle(columnEl as never, { ...STATUS, ...config }, value);

  style({ columnColor: "column" }, "Open");
  assert.equal(columnEl.dataset.statusColumn, "column");
  assert.equal(columnEl.styles.get("--status-color"), "#0000ff");

  style({ columnColor: "column" }, "Done");
  assert.equal(columnEl.dataset.statusColumn, undefined);
  assert.equal(columnEl.styles.has("--status-color"), false);

  style({ columnColor: "none" }, "Open");
  assert.equal(columnEl.dataset.statusColumn, undefined);
});
