/**
 * Reads a file the Python pipeline published to out/ (one folder up from web/), on the server.
 * Every feature's loader goes through here.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

const OUT = path.join(process.cwd(), "..", "out");

export async function readOut<T>(name: string): Promise<T> {
  return JSON.parse(await readFile(path.join(OUT, name), "utf8")) as T;
}

/** The file, or null when it does not exist (an empty square, say). */
export async function readOutIfAny<T>(name: string): Promise<T | null> {
  try {
    return await readOut<T>(name);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
