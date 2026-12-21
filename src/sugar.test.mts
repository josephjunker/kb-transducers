import { suite } from "uvu";
import * as assert from "uvu/assert";
import { duplicate, map, partitionLax, take } from "./basic-combinators.mts";
import { transformArray, transformIterable } from "./sugar.mts";
import { Pipeline } from "./pipeline.mts";
import * as fc from "fast-check";

// consumeArray and transformArray don't have their own suite
// because they're used all over the other tests

const test_transformIterable = suite("transformIterable");

test_transformIterable("equivalent to transformArray", () => {
    fc.assert(
        fc.property(
            fc.func(fc.nat(5)),
            fc.array(fc.nat(5)),
            fc.nat(2).map((x) => x + 1),
            fc.nat(10),
            (mapFn, arr, dupes, size) => {
                const viaTransform = transformArray(
                    arr,
                    Pipeline.start(map(mapFn))
                        .into(duplicate(dupes))
                        .into(take(size))
                        .end(),
                );

                const viaConsumeIterable = transformIterable(
                    arr.values(),
                    Pipeline.start(map(mapFn))
                        .into(duplicate(dupes))
                        .into(take(size))
                        .end(),
                );

                assert.equal(viaTransform, [...viaConsumeIterable]);
            },
        ),
    );
});

test_transformIterable("works with partition", () => {
    const result = [
        ...transformIterable([1, 2, 3, 4, 5].values(), partitionLax(2)),
    ];

    assert.equal(result, [[1, 2], [3, 4], [5]]);
});

test_transformIterable.run();
