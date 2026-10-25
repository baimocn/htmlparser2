import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { Parser, type ParserOptions } from "./Parser.js";

// V8 lets a slice of 13 or more characters share the string it was cut from.
setFlagsFromString("--expose-gc");
const collectGarbage = runInNewContext("gc") as () => void;

const chunks = 20;
const chunkLength = 1_000_000;

/**
 * Keeps one attribute value from each of `chunks` large input chunks.
 * @param options Parser options.
 * @returns The growth of the heap after a full garbage collection.
 */
function retainedBytes(options: ParserOptions): number {
    const kept: string[] = [];
    collectGarbage();
    const before = process.memoryUsage().heapUsed;
    for (let index = 0; index < chunks; index++) {
        new Parser(
            {
                onattribute(_name, value) {
                    kept.push(value);
                },
            },
            options,
        ).end(`<a b="a value of 24 chars ${index}">${"x".repeat(chunkLength)}`);
    }
    collectGarbage();
    expect(kept).toHaveLength(chunks);
    return process.memoryUsage().heapUsed - before;
}

describe("detachStrings", () => {
    it("lets kept strings free their input chunk unless set to false", () => {
        expect(retainedBytes({})).toBeLessThan((chunks * chunkLength) / 4);
        expect(retainedBytes({ detachStrings: false })).toBeGreaterThan(
            (chunks * chunkLength) / 2,
        );
    });
});
