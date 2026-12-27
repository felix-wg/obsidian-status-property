/**
 * Minimal replacement for the `obsidian` module, which only exists inside the app.
 * YAML is replaced by JSON, because the tests only need a format that can be read and written.
 */

export class FakeElement {
  text = "";
  readonly classes = new Set<string>();
  readonly attributes = new Map<string, string>();
  readonly dataset: Record<string, string> = {};
  readonly styles = new Map<string, string>();
  readonly style = {
    setProperty: (name: string, value: string) => this.styles.set(name, value),
    removeProperty: (name: string) => this.styles.delete(name),
  };
  readonly ownerDocument = {};
  private children: FakeElement[] = [];
  private readonly listeners = new Map<string, (event: object) => void>();

  get textContent(): string {
    return this.text + this.children.map((el) => el.textContent).join("");
  }

  createEl(_tag: string, options: { text?: string } | string = {}) {
    const el = new FakeElement();
    el.text = typeof options === "string" ? "" : (options.text ?? "");
    this.children.push(el);
    return el;
  }

  createSpan(options?: { text?: string } | string) {
    return this.createEl("span", options);
  }

  empty() {
    this.text = "";
    this.children = [];
  }

  toggleClass(name: string, enabled: boolean) {
    if (enabled) {
      this.classes.add(name);
    } else {
      this.classes.delete(name);
    }
  }

  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }

  addEventListener(name: string, listener: (event: object) => void) {
    this.listeners.set(name, listener);
  }

  click() {
    this.listeners.get("click")?.({ stopPropagation: () => {} });
  }

  getBoundingClientRect() {
    return { left: 0, bottom: 0 };
  }
}

Object.assign(globalThis, {
  MutationObserver: class {
    observe() {}
    disconnect() {}
  },
  createFragment: (build: (fragment: FakeElement) => void) => {
    const fragment = new FakeElement();
    build(fragment);
    return fragment;
  },
});

export class Component {
  private readonly cleanups: (() => void)[] = [];

  onload(): void | Promise<void> {}
  onunload(): void {}

  register(cleanup: () => void) {
    this.cleanups.push(cleanup);
  }

  registerEvent() {}

  addChild(child: Component) {
    void child.onload();
    this.register(() => child.unload());
  }

  unload() {
    while (this.cleanups.length > 0) {
      this.cleanups.pop()?.();
    }
    this.onunload();
  }
}

export class Plugin extends Component {
  readonly registeredPropertyTypes: [name: string, type: string][] = [];
  readonly commands: {
    id: string;
    checkCallback(checking: boolean): boolean;
  }[] = [];

  constructor(
    readonly app: { savedData: unknown },
    readonly manifest: object,
  ) {
    super();
  }

  async loadData() {
    return this.app.savedData;
  }

  async saveData(data: unknown) {
    this.app.savedData = structuredClone(data);
  }

  registerPropertyType(name: string, type: string) {
    this.registeredPropertyTypes.push([name, type]);
  }

  addSettingTab() {}

  addCommand(command: Plugin["commands"][number]) {
    this.commands.push(command);
  }
}

export class PluginSettingTab {}

export class FileView {}

export class TFile {
  constructor(
    readonly path: string,
    public content: string,
  ) {}

  get name() {
    return this.path.split("/").at(-1) ?? "";
  }

  get extension() {
    return this.name.split(".").at(-1) ?? "";
  }
}

export class Notice {
  static messages: string[] = [];

  constructor(message: string) {
    Notice.messages.push(message);
  }
}

class MenuItem {
  title = "";
  checked = false;
  click = () => {};

  setTitle(title: string | FakeElement) {
    this.title = typeof title === "string" ? title : title.textContent;
    return this;
  }

  setChecked(checked: boolean) {
    this.checked = checked;
    return this;
  }

  setDisabled() {
    return this;
  }

  onClick(callback: () => void) {
    this.click = callback;
    return this;
  }
}

export class Menu {
  static lastOpened: Menu;
  readonly items: MenuItem[] = [];

  setUseNativeMenu() {
    return this;
  }

  addItem(build: (item: MenuItem) => void) {
    const item = new MenuItem();
    build(item);
    this.items.push(item);
    return this;
  }

  addSeparator() {
    return this;
  }

  showAtPosition() {
    Menu.lastOpened = this;
  }
}

export function setIcon() {}

export const parseYaml = JSON.parse;
export const stringifyYaml = JSON.stringify;

export function getLinkpath(link: string) {
  return link.split("#")[0] ?? "";
}
