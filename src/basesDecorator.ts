import {
  Component,
  FileView,
  getLinkpath,
  parseYaml,
  TFile,
  type BasesConfigFile,
} from "obsidian";
import { extractBaseBlocks, getGroupProperty } from "./kanbanOrder";
import { findStatusProperty, type StatusProperty } from "./settings";
import { applyColumnStyle, applyStatusStyle } from "./statusStyle";
import type StatusPropertiesPlugin from "./main";

const BASE_VIEW_SELECTOR = ".bases-view";
const CARD_VALUE_SELECTOR = ".bases-kanban-card-property .bases-rendered-value";
const GROUP_VALUE_SELECTOR = ".bases-group-value";
const COLUMN_SELECTOR = ".bases-kanban-column";

/**
 * Shows status colors and emojis in bases where Obsidian renders plain text:
 * group headings, kanban columns and kanban cards.
 * Covers base tabs as well as bases in notes, both embedded files and code blocks.
 * Only changes attributes, because Obsidian owns and updates these elements.
 */
export class BasesDecorator extends Component {
  /** Maps the view names in a base or note to the property they are grouped by. */
  private readonly groupProperties = new WeakMap<TFile, Map<string, string>>();
  private readonly observer = new MutationObserver(() => this.refresh());

  constructor(private readonly plugin: StatusPropertiesPlugin) {
    super();
  }

  override onload(): void {
    const { workspace, vault } = this.plugin.app;
    this.registerEvent(
      workspace.on("layout-change", () => this.observeViews()),
    );
    this.registerEvent(
      vault.on("modify", (file) => {
        if (file instanceof TFile && this.groupProperties.has(file)) {
          void this.loadGroupProperties(file);
        }
      }),
    );
    this.observeViews();
  }

  override onunload(): void {
    this.observer.disconnect();
    for (const { containerEl } of this.getViews()) {
      this.styleCards(containerEl, () => undefined);
      this.styleGroups(containerEl, undefined);
    }
  }

  /** Updates the decoration of all bases in open tabs. */
  refresh(): void {
    for (const { containerEl, file } of this.getViews()) {
      containerEl
        .querySelectorAll<HTMLElement>(BASE_VIEW_SELECTOR)
        .forEach((viewEl) => {
          this.styleCards(viewEl, (name) => this.findProperty(name));

          const sourceFile = this.getSourceFile(viewEl, file);
          if (!sourceFile) {
            return;
          }
          const groupProperties = this.groupProperties.get(sourceFile);
          if (!groupProperties) {
            void this.loadGroupProperties(sourceFile);
            return;
          }
          this.styleGroups(
            viewEl,
            this.findProperty(
              groupProperties.get(viewEl.dataset.viewName ?? ""),
            ),
          );
        });
    }
  }

  private styleCards(
    parentEl: HTMLElement,
    findProperty: (name: string | undefined) => StatusProperty | undefined,
  ): void {
    parentEl
      .querySelectorAll<HTMLElement>(CARD_VALUE_SELECTOR)
      .forEach((el) => {
        const property =
          el.closest<HTMLElement>("[data-property]")?.dataset.property;
        applyStatusStyle(
          el,
          findProperty(property?.replace(/^note\./, "")),
          el.textContent?.trim(),
        );
      });
  }

  private styleGroups(
    parentEl: HTMLElement,
    property: StatusProperty | undefined,
  ): void {
    parentEl
      .querySelectorAll<HTMLElement>(GROUP_VALUE_SELECTOR)
      .forEach((el) => applyStatusStyle(el, property, el.textContent?.trim()));
    parentEl.querySelectorAll<HTMLElement>(COLUMN_SELECTOR).forEach((el) => {
      const valueEl = el.querySelector(GROUP_VALUE_SELECTOR);
      applyColumnStyle(el, property, valueEl?.textContent?.trim());
    });
  }

  private observeViews(): void {
    for (const { containerEl } of this.getViews()) {
      this.observer.observe(containerEl, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
    this.refresh();
  }

  private getViews(): FileView[] {
    const { workspace } = this.plugin.app;
    return [
      ...workspace.getLeavesOfType("bases"),
      ...workspace.getLeavesOfType("markdown"),
    ]
      .map(({ view }) => view)
      .filter((view) => view instanceof FileView);
  }

  /** Returns the file that defines a base view: the embedded base or the file of the tab itself. */
  private getSourceFile(
    viewEl: HTMLElement,
    tabFile: TFile | null,
  ): TFile | null {
    const link = viewEl.closest(".internal-embed")?.getAttribute("src");
    const embeddedFile = link
      ? this.plugin.app.metadataCache.getFirstLinkpathDest(
          getLinkpath(link),
          tabFile?.path ?? "",
        )
      : null;
    return embeddedFile ?? tabFile;
  }

  private async loadGroupProperties(file: TFile): Promise<void> {
    // Set before reading, so refreshes in the meantime do not start another read.
    if (!this.groupProperties.has(file)) {
      this.groupProperties.set(file, new Map());
    }

    const content = await this.plugin.app.vault.cachedRead(file);
    const bases =
      file.extension === "base" ? [content] : extractBaseBlocks(content);
    const properties = new Map<string, string>();
    for (const base of bases) {
      for (const view of parseBase(base)?.views ?? []) {
        const property = getGroupProperty(view);
        if (property) {
          properties.set(view.name, property);
        }
      }
    }
    this.groupProperties.set(file, properties);
    this.refresh();
  }

  private findProperty(name: string | undefined): StatusProperty | undefined {
    return name === undefined
      ? undefined
      : findStatusProperty(this.plugin.settings, name);
  }
}

function parseBase(content: string): BasesConfigFile | null {
  try {
    return parseYaml(content) as BasesConfigFile | null;
  } catch {
    // Obsidian already shows the syntax error in place of the base.
    return null;
  }
}
