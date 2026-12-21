import { collectArray, sink } from "./collectors.mts";
import { fromArray } from "./producers.mts";
import type { Transformation, Producer, Consumer } from "./types.mts";

export function transform<In, Out, Final>(
    source: Producer<In>,
    transformation: Transformation<In, Out>,
    sink: Consumer<Out, Final>,
): Final {
    const getter = source();
    const k = transformation(sink)();

    let isDone = false;
    let produced: In;

    let done = () => {
        isDone = true;
        return undefined;
    };

    function step(value: In) {
        produced = value;
        return undefined;
    }

    while (true) {
        getter(step, done);
        if (isDone) break;
        isDone = k.step(produced!);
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
