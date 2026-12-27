# Status Properties

An [Obsidian](https://obsidian.md) plugin that adds a **status** property type: a dropdown that only offers the values you defined, with optional colors and emojis.

You define the statuses once for the whole vault. They work in notes, [Bases](https://obsidian.md/help/bases) and Bases kanban boards.

![Kanban board with the columns Open, In Progress, Tested and Done in the colors of their statuses](images/kanban.webp)

Notes only contain the plain status name, so your data stays readable without the plugin:

```yaml
status: In Progress
```

## Features

- **Dropdown instead of free text** in note properties and Bases tables. Values that are not defined are marked, but never changed automatically.
- **Colors and emojis** for each status, shown as a dot, a filled chip or colored text.
- **Kanban boards** that list all statuses, including those without cards, and can color the column header or the whole column.
- **Embedded bases** show colors and emojis too, both for `![[Tasks.base]]` and `base` code blocks.
- **Templates** work with fixed values, and [Templater](https://github.com/SilentVoid13/Templater) can ask for a status when you create a note.

## Installation

The plugin requires Obsidian 1.16.0 or later. It is not in the community plugin directory yet, so you have to build it yourself.

1. Clone the repository into the plugin folder of your vault. The folder must be named `status-properties`.

   ```bash
   git clone https://github.com/felix-wg/obsidian-status-property.git <vault>/.obsidian/plugins/status-properties
   ```

2. Install the dependencies and build the plugin in that folder.

   ```bash
   npm install
   npm run build
   ```

3. Restart Obsidian and enable **Status Properties** under **Settings > Community plugins**.

## Usage

1. Open **Settings > Status Properties**. A `status` property with two example statuses is already there.
2. Open the property to edit its statuses, or add another property such as `priority`.
3. Add the property to a note and select a status from the dropdown.

Define the statuses with their colors and emojis in the settings:

<img src="images/settings.png" width="656" alt="Settings with the statuses Open, In Progress, Tested and Done and their colors">

Select a status in the properties of a note:

<img src="images/dropdown.png" width="284" alt="Opened status dropdown in the properties of a note">

The same dropdown is available in Bases tables:

<img src="images/table.png" width="366" alt="Bases table with a status dropdown in each row">

### Options

Each property has its own options:

| Option                  | Description                                                                            | Default |
| ----------------------- | -------------------------------------------------------------------------------------- | ------- |
| **Allow empty**         | If turned off, a status cannot be cleared and notes with an empty property are marked. | On      |
| **Color style**         | Show the color as a dot, a filled chip or colored text.                                | Dot     |
| **Show emoji**          | Show the emoji in front of the status name.                                            | On      |
| **Kanban column color** | Color nothing, the column header or the whole column.                                  | None    |

### Kanban boards

Group a Bases kanban view by a status property. The plugin then adds all statuses as columns in the order of your settings. It does this by writing the `groupOrder` of the view to the `.base` file.

- Columns you reorder or hide stay that way.
- New statuses are added to existing boards when you close the settings.
- To restore the order of your settings, open the base and run the command **Apply status order to kanban views of current base**. This also brings back hidden statuses.

### Templates

In a template, set the status like any other property:

```yaml
status: Open
```

With Templater, you can select one of the defined statuses when the note is created:

```yaml
status: <% await tp.system.suggester((status) => status, tp.app.plugins.plugins["status-properties"].api.getStatuses("status")) %>
```

`getStatuses(propertyName)` returns the status names in the order of your settings and throws an error if the property is not defined.

## Limitations

- **Renaming a status** does not update existing notes. They keep the old value, which is then marked as undefined.
- **Removing or renaming a property** only takes effect after the plugin is reloaded.
- **Kanban boards only show listed columns.** Notes with an undefined status can be missing from a board if the value was first used after the columns were added.
- **Automatic group sorting** is not available in kanban views grouped by a status property, because the plugin always sets a manual order.
- **Kanban views in `base` code blocks** do not get columns for empty statuses, because the plugin does not edit your notes.
- **Obsidian updates can break parts of the plugin.** There is no public API for custom property types or for styling kanban boards, so the plugin relies on internals. Your notes are not affected.

## Development

Install the dependencies once with `npm install`.

| Command          | Description                                      |
| ---------------- | ------------------------------------------------ |
| `npm run dev`    | Build on every change                            |
| `npm run build`  | Check the types and create a production build    |
| `npm test`       | Run the tests against a stub of the Obsidian API |
| `npm run lint`   | Check the code style                             |
| `npm run format` | Format all files                                 |

To develop outside of your vault, link the repository into the plugin folder:

```bash
ln -s <repository> <vault>/.obsidian/plugins/status-properties
```

Reload the plugin in Obsidian after each build.

## Use of AI

The code, tests and documentation of this plugin were written with the help of AI.

## License

Copyright (C) 2026 Felix Wagner

This plugin is licensed under the [GNU General Public License v3.0](LICENSE).
