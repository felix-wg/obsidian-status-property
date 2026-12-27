import {
  Notice,
  PluginSettingTab,
  type Setting,
  type SettingDefinitionItem,
  type SettingDefinitionPage,
} from "obsidian";
import type StatusPropertiesPlugin from "./main";
import {
  DEFAULT_PROPERTY_CONFIG,
  type ColorStyle,
  type ColumnColor,
  type StatusOption,
  type StatusProperty,
} from "./settings";

const TEMPLATE_EXAMPLE = "status: Open";
const TEMPLATER_EXAMPLE =
  'status: <% await tp.system.suggester((status) => status, tp.app.plugins.plugins["status-property"].api.getStatuses("status")) %>';

/** Settings tab to define status properties and their allowed values for the whole vault. */
export class StatusPropertiesSettingTab extends PluginSettingTab {
  /** Whether a name was edited since the definitions were created, so the overview is outdated. */
  private hasOutdatedNames = false;

  constructor(private readonly plugin: StatusPropertiesPlugin) {
    super(plugin.app, plugin);
  }

  override getSettingDefinitions(): SettingDefinitionItem[] {
    this.hasOutdatedNames = false;
    const { properties } = this.plugin.settings;

    return [
      {
        name: "About Status Property",
        desc: "A property with one of these names only offers the statuses defined for it. Removed or renamed properties keep the status type until the plugin is reloaded.",
      },
      {
        type: "list",
        heading: "Properties",
        emptyState: "No status properties defined.",
        items: properties.map((property, index) =>
          this.createPropertyPage(property, index),
        ),
        addItem: {
          name: "Add property",
          action: () => {
            properties.push({
              ...DEFAULT_PROPERTY_CONFIG,
              name: "",
              options: [],
            });
            this.saveAndUpdate();
          },
        },
        onReorder: (from, to) => {
          moveItem(properties, from, to);
          this.saveAndUpdate();
        },
        onDelete: (index) => {
          properties.splice(index, 1);
          this.saveAndUpdate();
        },
      },
      {
        type: "group",
        heading: "Use in templates",
        items: [
          {
            name: "Templates",
            desc: createExampleDescription(
              "To start every new note with the same status, add the property with one of your statuses to the properties of the template:",
              TEMPLATE_EXAMPLE,
            ),
            render: (setting) => addCopyButton(setting, TEMPLATE_EXAMPLE),
          },
          {
            name: "Templater",
            desc: createExampleDescription(
              "To select a status when a note is created, add this line to the properties of the template in source mode. For another property, replace both the name at the start and the name in getStatuses:",
              TEMPLATER_EXAMPLE,
            ),
            render: (setting) => addCopyButton(setting, TEMPLATER_EXAMPLE),
          },
        ],
      },
    ];
  }

  /** Applies names only after editing, so partially typed names never reach notes or bases. */
  override hide(): void {
    super.hide();
    this.plugin.onSettingsClosed();
  }

  private createPropertyPage(
    property: StatusProperty,
    index: number,
  ): SettingDefinitionPage {
    const { options } = property;

    return {
      type: "page",
      id: `property-${index}`,
      name: property.name || "New property",
      displayValue: () => options.map(({ name }) => name).join(", "),
      items: [
        {
          name: "Property name",
          desc: "The name of the property in your notes.",
          render: (setting) => {
            setting.addText((text) =>
              text
                .setPlaceholder("status")
                .setValue(property.name)
                .onChange((value) => {
                  property.name = value.trim();
                  this.hasOutdatedNames = true;
                  void this.plugin.saveSettings();
                }),
            );
            return () => this.updateOutdatedNames();
          },
        },
        {
          name: "Allow empty",
          desc: "If turned off, a status cannot be cleared and notes with an empty property are marked.",
          render: (setting) => {
            setting.addToggle((toggle) =>
              toggle.setValue(property.allowEmpty).onChange((value) => {
                property.allowEmpty = value;
                void this.plugin.saveSettings();
              }),
            );
          },
        },
        {
          type: "list",
          heading: "Statuses",
          emptyState: "No statuses defined.",
          items: options.map((option, optionIndex) => ({
            id: `status-${optionIndex}`,
            name: `Status ${optionIndex + 1}`,
            render: (setting: Setting) => this.renderOption(setting, option),
          })),
          addItem: {
            name: "Add status",
            action: () => {
              options.push({ name: "" });
              this.saveAndUpdate();
            },
          },
          onReorder: (from, to) => {
            moveItem(options, from, to);
            this.saveAndUpdate();
          },
          onDelete: (optionIndex) => {
            options.splice(optionIndex, 1);
            this.saveAndUpdate();
          },
        },
        {
          type: "group",
          heading: "Appearance",
          items: [
            {
              name: "Color style",
              desc: "How the color of a status is shown.",
              render: (setting) => {
                setting.addDropdown((dropdown) =>
                  dropdown
                    .addOptions({
                      dot: "Dot",
                      chip: "Filled chip",
                      text: "Colored text",
                    } satisfies Record<ColorStyle, string>)
                    .setValue(property.colorStyle)
                    .onChange((value) => {
                      property.colorStyle = value as ColorStyle;
                      void this.plugin.saveSettings();
                    }),
                );
              },
            },
            {
              name: "Show emoji",
              desc: "Show the emoji in front of the status name.",
              render: (setting) => {
                setting.addToggle((toggle) =>
                  toggle.setValue(property.showEmoji).onChange((value) => {
                    property.showEmoji = value;
                    void this.plugin.saveSettings();
                  }),
                );
              },
            },
            {
              name: "Kanban column color",
              desc: "Which part of a kanban column gets the color of its status.",
              render: (setting) => {
                setting.addDropdown((dropdown) =>
                  dropdown
                    .addOptions({
                      none: "None",
                      header: "Header only",
                      column: "Whole column",
                    } satisfies Record<ColumnColor, string>)
                    .setValue(property.columnColor)
                    .onChange((value) => {
                      property.columnColor = value as ColumnColor;
                      void this.plugin.saveSettings();
                    }),
                );
              },
            },
          ],
        },
      ],
    };
  }

  private renderOption(setting: Setting, option: StatusOption): void {
    setting
      .addText((text) => {
        text
          .setPlaceholder("Emoji")
          .setValue(option.emoji ?? "")
          .onChange((value) => {
            option.emoji = value.trim() || undefined;
            void this.plugin.saveSettings();
          });
        text.inputEl.addClass("status-property-emoji-input");
        text.inputEl.setAttribute("aria-label", "Emoji");
      })
      .addText((text) => {
        text
          .setPlaceholder("Name")
          .setValue(option.name)
          .onChange((value) => {
            option.name = value.trim();
            this.hasOutdatedNames = true;
            void this.plugin.saveSettings();
          });
        text.inputEl.setAttribute("aria-label", "Name");
      })
      .addColorPicker((picker) => {
        if (option.color) {
          picker.setValue(option.color);
        }
        picker.onChange((value) => {
          option.color = value;
          void this.plugin.saveSettings();
        });
        setting.addExtraButton((button) =>
          button
            .setIcon("eraser")
            .setTooltip("Remove color")
            .onClick(() => {
              picker.setValue("#000000");
              option.color = undefined;
              void this.plugin.saveSettings();
            }),
        );
      });
    setting.controlEl
      .querySelector('input[type="color"]')
      ?.setAttribute("aria-label", "Color");
  }

  /**
   * Refreshes the overview after a property page is closed.
   * Updating while typing would render the page again and remove the focus from the input.
   */
  private updateOutdatedNames(): void {
    // Runs during the teardown of the page, so the update has to wait until it is finished.
    window.setTimeout(() => {
      if (this.hasOutdatedNames) {
        this.update();
      }
    });
  }

  private saveAndUpdate(): void {
    void this.plugin.saveSettings();
    this.update();
  }
}

function createExampleDescription(
  text: string,
  example: string,
): DocumentFragment {
  return createFragment((fragment) => {
    fragment.createDiv({ text });
    fragment.createEl("code", {
      text: example,
      cls: "status-property-example",
    });
  });
}

function addCopyButton(setting: Setting, example: string): void {
  setting.addExtraButton((button) =>
    button
      .setIcon("copy")
      .setTooltip("Copy example")
      .onClick(() => void copyExample(example)),
  );
}

async function copyExample(example: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(example);
    new Notice("Example copied.");
  } catch (error) {
    console.error("Status Property: failed to copy the example", error);
    new Notice("Could not copy the example.");
  }
}

function moveItem<T>(items: T[], from: number, to: number): void {
  items.splice(to, 0, ...items.splice(from, 1));
}
