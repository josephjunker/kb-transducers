import { collectArray, mConcat, reduce } from "./collectors.mts";
import type { Monoid } from "./monoids.mts";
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
