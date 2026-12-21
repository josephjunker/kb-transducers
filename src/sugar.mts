import { toArray, sink } from "./collectors.mts";
import { fromArray } from "./producers.mts";
import { transform } from "./transform.mts";
import type { Transformation } from "./types.mts";

/**
 * Transform one array to another using the given transformation.
 */
export function transformArray<In, Out>(
    arr: Array<In>,
    transformation: Transformation<In, Out>,
): Out[] {
    return transform<In, Out, Out[]>(fromArray(arr), transformation, toArray());
}

/**
 * Transform one iterable to another using the given transformation.
 */
export function* transformIterable<In, Out>(
    iter: Iterable<In>,
    transformation: Transformation<In, Out>,
): IterableIterator<Out> {
    const buffer: Array<Out> = [];

    const k = transformation(sink((out: Out) => void buffer.push(out)))();

    for (const item of iter) {
        const done = k.step(item);
        if (done) break;

        while (buffer.length) {
            yield buffer.shift()!;
        }
    }

    k.collect();

    while (buffer.length) {
        yield buffer.shift()!;
    }
}
