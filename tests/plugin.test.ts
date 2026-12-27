import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { test } from "node:test";
import StatusPropertiesPlugin from "../src/main";
import { STATUS_TYPE } from "../src/statusWidget";
import { TFile } from "./obsidianStub";

const SAVED_DATA = {
  properties: [
    { name: "status", options: [{ name: "Open" }, { name: "Done" }] },
  ],
};

type Listener = (file: TFile) => void;
type Note = { frontmatter?: object; embeds?: { link: string }[] };

function kanban(groupOrder?: unknown[], property = "status") {
  return { type: "kanban", name: "Board", groupBy: { property }, groupOrder };
}

function createBase(path: string, ...views: object[]) {
  return new TFile(path, JSON.stringify({ views }));
}

function readGroups(base: TFile) {
  return JSON.parse(base.content).views.map(
    (view: { groupOrder?: unknown[] }) => view.groupOrder,
  );
}

async function loadPlugin(
  files: TFile[],
  notes: Record<string, Note> = {},
  savedData: unknown = SAVED_DATA,
) {
  const listeners = new Map<string, Listener[]>();
  const on = (name: string, listener: Listener) => {
    listeners.set(name, [...(listeners.get(name) ?? []), listener]);
  };
  const emit = async (name: string, file: TFile) => {
    listeners.get(name)?.forEach((listener) => listener(file));
    await wait(5);
  };
  const state = { activeFile: null as TFile | null, writes: 0 };
  const app = {
    savedData: structuredClone(savedData),
    metadataTypeManager: {
      registeredTypeWidgets: {} as Record<string, unknown>,
      trigger: () => {},
    },
    metadataCache: {
      getFileCache: ({ path }: TFile) => notes[path] ?? null,
      getFirstLinkpathDest: (link: string) =>
        files.find(({ path }) => path === link) ?? null,
    },
    workspace: {
      on,
      onLayoutReady: (callback: () => void) => callback(),
      getActiveFile: () => state.activeFile,
      getLeavesOfType: () => [],
    },
    vault: {
      on,
      read: async (file: TFile) => file.content,
      getFiles: () => files,
      getMarkdownFiles: () =>
        files.filter(({ extension }) => extension === "md"),
      process: async (file: TFile, update: (content: string) => string) => {
        file.content = update(file.content);
        state.writes++;
        await emit("modify", file);
      },
    },
  };

  const plugin = new StatusPropertiesPlugin(app as never, {} as never);
  await plugin.onload();
  return { app, emit, plugin, state };
}

test("the status type is registered and removed on unload", async () => {
  const { app, plugin } = await loadPlugin([]);
  const { registeredTypeWidgets } = app.metadataTypeManager;

  assert.ok(STATUS_TYPE in registeredTypeWidgets);
  assert.deepEqual(
    (plugin as unknown as { registeredPropertyTypes: unknown })
      .registeredPropertyTypes,
    [["status", STATUS_TYPE]],
  );
  plugin.unload();
  assert.ok(!(STATUS_TYPE in registeredTypeWidgets));
});

test("settings of older versions get the default options", async () => {
  const { plugin } = await loadPlugin([]);

  assert.deepEqual(plugin.settings.properties[0], {
    ...SAVED_DATA.properties[0],
    allowEmpty: true,
    colorStyle: "dot",
    showEmoji: true,
    columnColor: "none",
  });
});

test("opening a base lists all statuses once", async () => {
  const base = createBase("Tasks.base", kanban(), kanban(undefined, "other"));
  const { emit, state } = await loadPlugin([base]);

  await emit("file-open", base);
  assert.deepEqual(readGroups(base), [["Open", "Done", null], undefined]);

  await emit("file-open", base);
  assert.equal(state.writes, 1);
});

test("undefined values in use stay visible, template expressions are ignored", async () => {
  const base = createBase("Tasks.base", kanban());
  const { emit } = await loadPlugin(
    [base, new TFile("Old.md", ""), new TFile("Template.md", "")],
    {
      "Old.md": { frontmatter: { Status: "Old" } },
      "Template.md": { frontmatter: { status: "<% tp.file.title %>" } },
    },
  );

  await emit("file-open", base);
  assert.deepEqual(readGroups(base), [["Open", "Done", "Old", null]]);
});

test("columns hidden by the user stay hidden", async () => {
  const base = createBase("Tasks.base", kanban(["Done"]));
  const { emit, state } = await loadPlugin([base]);

  await emit("file-open", base);
  await emit("modify", base);
  assert.deepEqual(readGroups(base), [["Done"]]);
  assert.equal(state.writes, 0);
});

test("opening a note fills the bases embedded in it", async () => {
  const base = createBase("Tasks.base", kanban());
  const note = new TFile("Note.md", "");
  const { emit, state } = await loadPlugin([base, note], {
    "Note.md": {
      embeds: [
        { link: "Tasks.base#Board" },
        { link: "Tasks.base" },
        { link: "Missing.base" },
      ],
    },
  });

  await emit("file-open", note);
  assert.deepEqual(readGroups(base), [["Open", "Done", null]]);
  assert.equal(state.writes, 1);
});

test("a new status is added to existing boards after closing the settings", async () => {
  const base = createBase(
    "Tasks.base",
    kanban(["Done", "Open"]),
    kanban(["X"], "other"),
  );
  const { plugin } = await loadPlugin([base]);

  plugin.settings.properties[0]?.options.push({ name: "Archived" });
  plugin.onSettingsClosed();
  await wait(5);
  assert.deepEqual(readGroups(base), [["Done", "Archived", "Open"], ["X"]]);
});

test("the command restores the defined order", async () => {
  const base = createBase("Tasks.base", kanban(["Old", "Done"]));
  const { plugin, state } = await loadPlugin([base]);
  const [command] = (
    plugin as unknown as {
      commands: { checkCallback(checking: boolean): boolean }[];
    }
  ).commands;

  assert.equal(command?.checkCallback(true), false);
  state.activeFile = base;
  assert.equal(command?.checkCallback(false), true);
  await wait(5);
  assert.deepEqual(readGroups(base), [["Open", "Done", "Old"]]);
});

test("the API returns the statuses and rejects unknown properties", async () => {
  const { plugin } = await loadPlugin([]);

  assert.deepEqual(plugin.api.getStatuses("Status"), ["Open", "Done"]);
  assert.throws(() => plugin.api.getStatuses("other"), /not a status property/);
});
