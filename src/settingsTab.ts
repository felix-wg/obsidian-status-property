import {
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

/** Settings tab to define status properties and their allowed values for the whole vault. */
export class StatusPropertiesSettingTab extends PluginSettingTab {
  constructor(private readonly plugin: StatusPropertiesPlugin) {
    super(plugin.app, plugin);
  }

  override getSettingDefinitions(): SettingDefinitionItem[] {
    const { properties } = this.plugin.settings;

    return [
      {
        name: "About status properties",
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
                  void this.plugin.saveSettings();
                }),
            );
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
        text.inputEl.addClass("status-properties-emoji-input");
        text.inputEl.setAttribute("aria-label", "Emoji");
      })
      .addText((text) => {
        text
          .setPlaceholder("Name")
          .setValue(option.name)
          .onChange((value) => {
            option.name = value.trim();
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

  private saveAndUpdate(): void {
    void this.plugin.saveSettings();
    this.update();
  }
}

function moveItem<T>(items: T[], from: number, to: number): void {
  items.splice(to, 0, ...items.splice(from, 1));
}
