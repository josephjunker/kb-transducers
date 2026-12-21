import type { Producer, Transformation, Consumer } from "./types.mts";

/**
 * Apply a transformation to a sequence of values. The values are provided
 * by the source producer and collected by the sink consumer.
 */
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
