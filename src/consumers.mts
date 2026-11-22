import { collectArray } from "./collectors.mts";
import type { Transformation, ConsumerFactory } from "./types.mts";

export function consumeArray<In, Out, Final>(
    transformation: Transformation<In, Out>,
    collector: () => ConsumerFactory<Out, Final>,
    arr: Array<In>,
): Final {
    const k = transformation(collector())();

    if (arr.length === 0) return k.collect();

    for (const item of arr) {
        const result = k.step(item);

        if (result) {
            return k.collect();
        }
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
    arr: Array<In>,
    acc: Final,
    fn: (acc: Final, x: Out) => Final,
): Final {
    throw new Error("Not implemented");
}
