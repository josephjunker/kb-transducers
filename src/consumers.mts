import { collectArray, mConcat, reduce, sink } from "./collectors.mts";
import { fromArray } from "./producers.mts";
import type { Transformation, Producer, ConsumerFactory } from "./types.mts";

export function transform<In, Out, Final>(
    source: Producer<In>,
    transformation: Transformation<In, Out>,
    sink: ConsumerFactory<Out, Final>,
): Final {
    const getter = source();
    const k = transformation(sink)();

    let isDone = false;
    let setDone = () => {
        isDone = true;
        return undefined;
    };

    while (true) {
        const item = getter(setDone);
        if (isDone) break;

        isDone = k.step(item!);
        if (isDone) break;
    }

    return k.collect();
}

export function transformArray<In, Out>(
    arr: Array<In>,
    transformation: Transformation<In, Out>,
): Out[] {
    return transform<In, Out, Out[]>(
        fromArray(arr),
        transformation,
        collectArray(),
    );
}

export function* transformIterable<In, Out>(
    iter: Iterable<In>,
    transformation: Transformation<In, Out>,
): IterableIterator<Out> {
    const buffer: Array<Out> = [];

    const k = transformation(sink((out: Out) => void buffer.push(out)))();

    for (const item of iter) {
        const done = k.step(item);
        if (done) return;

        while (buffer.length) {
            yield buffer.shift()!;
        }
    }
}
