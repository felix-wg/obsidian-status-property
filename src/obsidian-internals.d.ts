import "obsidian";

/**
 * Obsidian internals that are not part of the public API.
 * They can change with any Obsidian release, so they are optional where the plugin relies on them.
 */
declare module "obsidian" {
  interface PropertyRenderContext {
    key: string;
    onChange(value: unknown): void;
  }

  interface PropertyWidgetComponent {
    type: string;
    focus(): void;
    /** Called on every rendered widget when a note is closed or switched. */
    finishPopoverEdit(): void;
  }

  interface PropertyWidget {
    type: string;
    icon: string;
    name(): string;
    validate(value: unknown): boolean;
    render(
      containerEl: HTMLElement,
      value: unknown,
      context: PropertyRenderContext,
    ): PropertyWidgetComponent;
  }

  interface App {
    metadataTypeManager?: {
      registeredTypeWidgets?: Record<string, PropertyWidget>;
      /** The `changed` event makes open property editors render the property again. */
      trigger?(name: "changed", property: string): void;
    };
  }
}
