import { collectArray, mConcat, reduce, sink } from "./collectors.mts";
import type { Monoid } from "./monoids.mts";
import type { Transformation, ConsumerFactory } from "./types.mts";

export function consumeArray<In, Out, Final>(
    transformation: Transformation<In, Out>,
    collector: () => ConsumerFactory<Out, Final>,
    arr: Array<In>,
): Final {
    const k = transformation(collector())();

    for (let i = 0; i < arr.length; i++) {
        const result = k.step(arr[i]!);

        if (result) break;
    }

    return k.collect();
}

export function transformArray<In, Out>(
    transformation: Transformation<In, Out>,
    arr: Array<In>,
): Out[] {
    return consumeArray<In, Out, Out[]>(transformation, collectArray, arr);
}

export function reduceArray<In, Out, Final>(
    transformation: Transformation<In, Out>,
    acc: Final,
    fn: (acc: Final, x: Out) => Final,
    arr: Array<In>,
): Final {
    return consumeArray(transformation, reduce(acc, fn), arr);
}

export function concatMapArray<In, Out>(
    transformation: Transformation<In, Out>,
    monoid: Monoid<Out>,
    arr: Array<In>,
): Out {
    return consumeArray(transformation, mConcat(monoid), arr);
}

export function consumeIterable<In, Out, Final>(
    transformation: Transformation<In, Out>,
    collector: () => ConsumerFactory<Out, Final>,
    iter: IterableIterator<In>,
): Final {
    const k = transformation(collector())();

    for (const item of iter) {
        const result = k.step(item);

        if (result) {
            return k.collect();
        }
    }

    return k.collect();
}

export function* transformIterable<In, Out>(
    transformation: Transformation<In, Out>,
    iter: IterableIterator<In>,
): IterableIterator<Out> {
    const buffer: Array<Out> = [];

    const k = transformation(sink((out: Out) => void buffer.push(out))())();

    for (const item of iter) {
        const done = k.step(item);
        if (done) return;

        while (buffer.length) {
            yield buffer.shift()!;
        }
    }
}
