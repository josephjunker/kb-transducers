import type { Transformation, ConsumerFactory } from "./types.mts";

export function consumeArray<In, Out, Final>(
    transformation: Transformation<In, Out>,
    collector: () => ConsumerFactory<Out, Final>,
): (arr: Array<In>) => Final {
    const k = transformation(collector())();

    return (arr: Array<In>) => {
        if (arr.length === 0) return k.collect();

        for (const item of arr) {
            const result = k.step(item);

            if (result) {
                return k.collect();
            }
        }

        return k.collect();
    };
}
