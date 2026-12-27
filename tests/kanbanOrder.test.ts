import assert from "node:assert/strict";
import { test } from "node:test";
import {
  extractBaseBlocks,
  insertNewStatuses,
  sortByStatus,
} from "../src/kanbanOrder";

test("sorting puts statuses first and keeps all other groups", () => {
  assert.deepEqual(sortByStatus(["Old", "Done", null], ["Open", "Done"]), [
    "Open",
    "Done",
    "Old",
    null,
  ]);
});

test("a new status is inserted after its predecessor in the settings", () => {
  assert.deepEqual(
    insertNewStatuses(["Open", "Done"], ["Open", "Doing", "Done"], ["Doing"]),
    ["Open", "Doing", "Done"],
  );
});

test("a new first status is inserted at the start", () => {
  assert.deepEqual(insertNewStatuses(["Done"], ["Open", "Done"], ["Open"]), [
    "Open",
    "Done",
  ]);
});

test("inserting keeps the order of the user and does not restore hidden statuses", () => {
  assert.deepEqual(
    insertNewStatuses(
      ["Done", "Open"],
      ["Open", "Doing", "Hidden", "Done"],
      ["Doing"],
    ),
    ["Done", "Open", "Doing"],
  );
});

test("inserting reports no change if the status is already listed", () => {
  assert.equal(
    insertNewStatuses(["Open"], ["Open", "Done"], ["Open"]),
    undefined,
  );
});

test("base code blocks are extracted from a note", () => {
  const note = [
    "# Note",
    "```base",
    "first",
    "```",
    "```js",
    "ignored",
    "```",
    "~~~~base",
    "second",
    "~~~~",
  ].join("\n");

  assert.deepEqual(extractBaseBlocks(note), ["first\n", "second\n"]);
});

test("base code blocks are found in notes with Windows line endings", () => {
  assert.deepEqual(extractBaseBlocks("```base\r\nfirst\r\n```\r\n"), [
    "first\r\n",
  ]);
});
