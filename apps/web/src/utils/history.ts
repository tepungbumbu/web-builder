/**
 * @file Undo/redo history built on the command pattern (spec 3.1).
 *
 * The editor document is immutable (every mutation returns a new
 * {@link BuilderDocument}), so a `Command` is expressed as a forward transform
 * plus its inverse. The {@link History} keeps `past` / `present` / `future`
 * document snapshots; applying a command commits a new present and clears the
 * redo stack. `undo`/`redo` walk the snapshot stacks. History is capped so it
 * never grows without bound.
 */

import type { BuilderDocument } from '@builder/core';

/** Default maximum number of undoable steps retained (spec: 50, configurable). */
export const DEFAULT_HISTORY_LIMIT = 50;

/**
 * A reversible operation on the document. `execute` produces the next document;
 * `undo` reverts it. Concrete commands live alongside the store actions that
 * create them.
 */
export interface Command {
  /** Human-readable label (used for tooltips / batching identity). */
  readonly label: string;
  /** Apply the command, returning the resulting document. */
  execute(doc: BuilderDocument): BuilderDocument;
  /** Revert the command, returning the prior document. */
  undo(doc: BuilderDocument): BuilderDocument;
}

/** Snapshot-based undo/redo state. */
export interface History {
  /** Prior document snapshots, oldest first. */
  past: BuilderDocument[];
  /** The current document. */
  present: BuilderDocument;
  /** Undone snapshots available for redo, next-to-redo first. */
  future: BuilderDocument[];
  /** Maximum number of `past` entries retained. */
  limit: number;
}

/**
 * Create an empty history around an initial document.
 * @param present - The starting document.
 * @param limit - Max undo depth (defaults to {@link DEFAULT_HISTORY_LIMIT}).
 */
export function createHistory(
  present: BuilderDocument,
  limit: number = DEFAULT_HISTORY_LIMIT,
): History {
  return { past: [], present, future: [], limit };
}

/**
 * Commit a new present document, pushing the old one onto `past`, clearing
 * `future`, and enforcing the history limit.
 *
 * @param history - Current history.
 * @param next - The new present document.
 * @returns The updated history.
 */
export function commit(history: History, next: BuilderDocument): History {
  const past = [...history.past, history.present];
  // Drop oldest entries beyond the limit.
  while (past.length > history.limit) past.shift();
  return { ...history, past, present: next, future: [] };
}

/** Apply a {@link Command} and commit its result. */
export function applyCommand(history: History, command: Command): History {
  return commit(history, command.execute(history.present));
}

/** @returns `true` if there is anything to undo. */
export function canUndo(history: History): boolean {
  return history.past.length > 0;
}

/** @returns `true` if there is anything to redo. */
export function canRedo(history: History): boolean {
  return history.future.length > 0;
}

/**
 * Undo one step: move `present` onto `future` and pop the latest `past`.
 * No-op if there is nothing to undo.
 */
export function undo(history: History): History {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return {
    ...history,
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

/**
 * Redo one step: move `present` onto `past` and shift the next `future`.
 * No-op if there is nothing to redo.
 */
export function redo(history: History): History {
  const next = history.future.at(0);
  if (next === undefined) return history;
  return {
    ...history,
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
}
