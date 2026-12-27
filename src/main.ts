import {
  getLinkpath,
  Notice,
  parseYaml,
  Plugin,
  stringifyYaml,
  TFile,
  type BasesConfigFile,
  type TAbstractFile,
} from "obsidian";
import { BasesDecorator } from "./basesDecorator";
import {
  insertNewStatuses,
  sortByStatus,
  updateKanbanViews,
  type ComputeGroupOrder,
  type GroupOrder,
} from "./kanbanOrder";
import {
  DEFAULT_PROPERTY_CONFIG,
  DEFAULT_SETTINGS,
  findStatusProperty,
  isTemplateExpression,
  type StatusPropertiesSettings,
} from "./settings";
import { StatusPropertiesSettingTab } from "./settingsTab";
import { createStatusWidget, STATUS_TYPE } from "./statusWidget";

/** Adds a status property type whose values are limited to a predefined list. */
export default class StatusPropertiesPlugin extends Plugin {
  override settings: StatusPropertiesSettings =
    structuredClone(DEFAULT_SETTINGS);
  /**
   * Public API for scripts and template plugins such as Templater.
   * Available as `app.plugins.plugins["status-properties"].api`.
   */
  readonly api = {
    /**
     * Returns the statuses of a property in their defined order.
     * @throws If the property is not defined as a status property.
     */
    getStatuses: (propertyName: string): string[] => {
      const statuses = getStatusNames(this.settings, propertyName);
      if (!statuses) {
        throw new Error(`"${propertyName}" is not a status property.`);
      }
      return statuses;
    },
  };
  private readonly registeredNames = new Set<string>();
  private readonly basesDecorator = new BasesDecorator(this);
  /** Settings at the time the kanban views were last updated, used to detect new statuses. */
  private syncedSettings = this.settings;

  override async onload(): Promise<void> {
    const widgets = this.app.metadataTypeManager?.registeredTypeWidgets;
    if (!widgets) {
      new Notice(
        "Status Properties is not compatible with this version of Obsidian.",
      );
      return;
    }

    const savedSettings =
      (await this.loadData()) as StatusPropertiesSettings | null;
    if (savedSettings) {
      // Settings saved by older versions do not contain all options.
      this.settings = {
        properties: savedSettings.properties.map((property) => ({
          ...DEFAULT_PROPERTY_CONFIG,
          ...property,
        })),
      };
    }
    this.syncedSettings = structuredClone(this.settings);

    widgets[STATUS_TYPE] = createStatusWidget((name) =>
      findStatusProperty(this.settings, name),
    );
    this.register(() => {
      delete widgets[STATUS_TYPE];
    });

    this.registerStatusProperties();
    this.addChild(this.basesDecorator);
    this.addSettingTab(new StatusPropertiesSettingTab(this));
    this.addCommand({
      id: "apply-status-order",
      name: "Apply status order to kanban views of current base",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (file?.extension !== "base") {
          return false;
        }
        if (!checking) {
          void this.applyStatusOrder(file);
        }
        return true;
      },
    });

    this.app.workspace.onLayoutReady(() => {
      this.registerEvent(
        this.app.workspace.on("file-open", (file) => this.onFileOpen(file)),
      );
      // Covers views that are switched to a status property while the base is open.
      this.registerEvent(
        this.app.vault.on("modify", (file) => this.fillKanbans(file)),
      );
      this.onFileOpen(this.app.workspace.getActiveFile());
    });
  }

  /** Applies changes that must wait until the user has finished editing the settings. */
  onSettingsClosed(): void {
    this.registerStatusProperties();
    void this.addNewStatusesToKanbans();
  }

  /** Saves the settings and refreshes the status properties in open notes and bases. */
  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.basesDecorator.refresh();
    for (const name of this.registeredNames) {
      this.app.metadataTypeManager?.trigger?.("changed", name);
    }
  }

  /** Assigns the status type to all defined properties that do not have it yet. */
  private registerStatusProperties(): void {
    for (const { name } of this.settings.properties) {
      const key = name.toLowerCase();
      if (key === "" || this.registeredNames.has(key)) {
        continue;
      }
      this.registerPropertyType(name, STATUS_TYPE);
      this.registeredNames.add(key);
    }
  }

  /** Fills the kanban views of an opened base, or of all bases embedded in an opened note. */
  private onFileOpen(file: TFile | null): void {
    if (!file) {
      return;
    }
    this.fillKanbans(file);

    const { metadataCache } = this.app;
    const embeddedFiles = (metadataCache.getFileCache(file)?.embeds ?? []).map(
      ({ link }) =>
        metadataCache.getFirstLinkpathDest(getLinkpath(link), file.path),
    );
    // A note can embed several views of the same base.
    for (const embeddedFile of new Set(embeddedFiles)) {
      this.fillKanbans(embeddedFile);
    }
  }

  /**
   * Lists all statuses in kanban views that have no manual group order yet.
   * Existing orders stay untouched, so columns hidden by the user remain hidden.
   */
  private fillKanbans(file: TAbstractFile | null): void {
    if (!(file instanceof TFile) || file.extension !== "base") {
      return;
    }
    this.updateBase(file, (current, property) =>
      current ? undefined : this.getInitialGroups(property),
    ).catch((error: unknown) => logUpdateError(file, error));
  }

  private async addNewStatusesToKanbans(): Promise<void> {
    const previousSettings = this.syncedSettings;
    this.syncedSettings = structuredClone(this.settings);

    const newStatuses = new Map<string, string[]>();
    for (const { name } of this.settings.properties) {
      const previousNames = getStatusNames(previousSettings, name) ?? [];
      const addedNames = (getStatusNames(this.settings, name) ?? []).filter(
        (status) => !previousNames.includes(status),
      );
      if (addedNames.length > 0) {
        newStatuses.set(name.toLowerCase(), addedNames);
      }
    }
    if (newStatuses.size === 0) {
      return;
    }

    const bases = this.app.vault
      .getFiles()
      .filter(({ extension }) => extension === "base");
    for (const file of bases) {
      try {
        await this.updateBase(file, (current, property) => {
          const addedNames = newStatuses.get(property.toLowerCase());
          if (!addedNames) {
            return undefined;
          }
          return current
            ? insertNewStatuses(
                current,
                getStatusNames(this.settings, property) ?? [],
                addedNames,
              )
            : this.getInitialGroups(property);
        });
      } catch (error) {
        logUpdateError(file, error);
      }
    }
  }

  private async applyStatusOrder(file: TFile): Promise<void> {
    try {
      const updatedViews = await this.updateBase(file, (current, property) => {
        const statuses = getStatusNames(this.settings, property);
        return current && statuses?.length
          ? sortByStatus(current, statuses)
          : this.getInitialGroups(property);
      });
      new Notice(
        updatedViews > 0
          ? `Status order applied to ${updatedViews} kanban view(s).`
          : "No kanban view in this base is grouped by a status property.",
      );
    } catch (error) {
      logUpdateError(file, error);
      new Notice(`Could not update "${file.name}".`);
    }
  }

  /**
   * Updates the kanban views of a base and writes the file only if a view changes.
   * @returns The number of changed views.
   */
  private async updateBase(
    file: TFile,
    computeGroupOrder: ComputeGroupOrder,
  ): Promise<number> {
    const update = (content: string) => {
      const config = parseYaml(content) as BasesConfigFile | null;
      return { config, count: updateKanbanViews(config, computeGroupOrder) };
    };

    // Writing without a change would trigger the modify event again.
    if (update(await this.app.vault.read(file)).count === 0) {
      return 0;
    }

    let updatedViews = 0;
    await this.app.vault.process(file, (content) => {
      const { config, count } = update(content);
      updatedViews = count;
      return count > 0 ? stringifyYaml(config) : content;
    });
    return updatedViews;
  }

  /**
   * Returns all defined statuses, followed by undefined values in use and the group without a value.
   * Obsidian hides groups that are not listed, so leaving out undefined values would hide notes.
   */
  private getInitialGroups(property: string): GroupOrder | undefined {
    const statuses = getStatusNames(this.settings, property);
    if (!statuses?.length) {
      return undefined;
    }

    const key = property.toLowerCase();
    const usedValues = new Set<string>();
    for (const file of this.app.vault.getMarkdownFiles()) {
      const frontmatter =
        this.app.metadataCache.getFileCache(file)?.frontmatter;
      for (const [name, value] of Object.entries(frontmatter ?? {})) {
        if (
          name.toLowerCase() === key &&
          typeof value === "string" &&
          value !== "" &&
          !isTemplateExpression(value)
        ) {
          usedValues.add(value);
        }
      }
    }
    return sortByStatus([...usedValues, null], statuses);
  }
}

function getStatusNames(
  settings: StatusPropertiesSettings,
  propertyName: string,
): string[] | undefined {
  return findStatusProperty(settings, propertyName)?.options.map(
    ({ name }) => name,
  );
}

function logUpdateError(file: TFile, error: unknown): void {
  console.error(`Status Properties: failed to update ${file.path}`, error);
}
