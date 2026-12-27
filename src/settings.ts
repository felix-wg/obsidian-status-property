export interface StatusOption {
  /** The value stored in the note. */
  name: string;
  emoji?: string;
  /** Hex color, e.g. `#086ddd`. */
  color?: string;
}

/** How the color of a status is shown on its value. */
export type ColorStyle = "dot" | "chip" | "text";

/** Which part of a kanban column gets the color of its status. */
export type ColumnColor = "none" | "header" | "column";

export interface StatusPropertyConfig {
  /** Whether a note may have the property without a status. */
  allowEmpty: boolean;
  colorStyle: ColorStyle;
  showEmoji: boolean;
  columnColor: ColumnColor;
}

export interface StatusProperty extends StatusPropertyConfig {
  name: string;
  options: StatusOption[];
}

export interface StatusPropertiesSettings {
  properties: StatusProperty[];
}

export const DEFAULT_PROPERTY_CONFIG: StatusPropertyConfig = {
  allowEmpty: true,
  colorStyle: "dot",
  showEmoji: true,
  columnColor: "none",
};

export const DEFAULT_SETTINGS: StatusPropertiesSettings = {
  properties: [
    {
      ...DEFAULT_PROPERTY_CONFIG,
      name: "status",
      options: [
        { name: "Offen", emoji: "📝", color: "#086ddd" },
        { name: "Erledigt", emoji: "✅", color: "#08b94e" },
      ],
    },
  ],
};

/** Checks for placeholders of template plugins, e.g. `<% ... %>` (Templater) or `{{...}}`. */
export function isTemplateExpression(value: string): boolean {
  return /<%|\{\{/.test(value);
}

/** Returns a status property with its named statuses, or `undefined` if it is not defined. */
export function findStatusProperty(
  settings: StatusPropertiesSettings,
  propertyName: string,
): StatusProperty | undefined {
  const key = propertyName.toLowerCase();
  const property = settings.properties.find(
    ({ name }) => name.toLowerCase() === key,
  );
  return (
    property && {
      ...property,
      options: property.options.filter(({ name }) => name !== ""),
    }
  );
}
