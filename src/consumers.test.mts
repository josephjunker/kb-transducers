import { suite } from "uvu";
import * as assert from "uvu/assert";
import { identity, map, take } from "./basic-combinators.mts";
import {
    concatMapArray,
    consumeArray,
    consumeIterable,
    reduceArray,
    transformArray,
    transformIterable,
} from "./consumers.mts";
import { Pipeline } from "./pipeline.mts";
import * as fc from "fast-check";
import type { Monoid } from "./monoids.mts";
import { collectArray, reduce } from "./collectors.mts";

// consumeArray and transformArray don't have their own suite
// because they're used all over the other tests

const test_reduceArray = suite("reduceArray");

test_reduceArray("is equivalent to array methods", () => {
    fc.assert(
        fc.property(
            fc.func(fc.nat(5)),
            fc.func(fc.nat(5)),
            fc.array(fc.nat(5)),
            fc.nat(5),
            (mapFn, reduceFn, arr, acc) => {
                const viaArray = arr
                    .map((x) => mapFn(x))
                    .reduce((acc, x) => reduceFn(acc, x), acc);
                const viaTransduce = reduceArray(
                    map(mapFn),
                    acc,
                    (acc, x) => reduceFn(acc, x),
                    arr,
                );

                assert.equal(viaArray, viaTransduce);
            },
        ),
    );
});

test_reduceArray("works with take", () => {
    fc.assert(
        fc.property(
            fc.func(fc.nat(5)),
            fc.func(fc.nat(5)),
            fc.array(fc.nat(5)),
            fc.nat(5),
            fc.nat(5),
            (mapFn, reduceFn, arr, acc, size) => {
                const viaArray = arr
                    .slice(0, size)
                    .map((x) => mapFn(x))
                    .reduce((acc, x) => reduceFn(acc, x), acc);
                const viaTransduce = reduceArray(
                    Pipeline.start(map(mapFn)).into(take(size)).end(),
                    acc,
                    (acc, x) => reduceFn(acc, x),
                    arr,
                );

                assert.equal(viaArray, viaTransduce);
            },
        ),
    );
});

test_reduceArray.run();

const test_concatMapArray = suite("concatMapArray");

test_concatMapArray("equivalent with array method", () => {
    let arrMonoid: Monoid<Array<number>> = {
        empty: () => [],
        concat: (left, right) => left.concat(right),
    };

    fc.assert(
        fc.property(fc.func(fc.nat(5)), fc.array(fc.nat(5)), (mapFn, arr) => {
            const viaArray = arr.map((x) => mapFn(x));
            const viaTransduce = concatMapArray(
                map((x) => [mapFn(x)]),
                arrMonoid,
                arr,
            );
            assert.equal(viaArray, viaTransduce);
        }),
    );
});

test_concatMapArray.run();

const test_consumeIterable = suite("consumeIterable");

test_consumeIterable(
    "equivalence with consumeArray when collecting arrays",
    () => {
        fc.assert(
            fc.property(
                fc.func(fc.nat(5)),
                fc.array(fc.nat(5)),
                fc.nat(5),
                (mapFn, arr, size) => {
                    const viaConsumeArray = consumeArray(
                        Pipeline.start(map(mapFn)).into(take(size)).end(),
                        collectArray,
                        arr,
                    );

                    const viaConsumeIterable = consumeIterable(
                        Pipeline.start(map(mapFn)).into(take(size)).end(),
                        collectArray,
                        arr.values(),
                    );

                    assert.equal(viaConsumeArray, viaConsumeIterable);
                },
            ),
        );
    },
);

test_consumeIterable(
    "equivalence with consumeArray when reducing arrays",
    () => {
        fc.assert(
            fc.property(
                fc.func(fc.nat(5)),
                fc.func(fc.nat(5)),
                fc.array(fc.nat(5)),
                fc.nat(5),
                fc.nat(5),
                (mapFn, reduceFn, arr, acc, size) => {
                    const viaConsumeArray = consumeArray(
                        Pipeline.start(map(mapFn)).into(take(size)).end(),
                        reduce(acc, reduceFn),
                        arr,
                    );

                    const viaConsumeIterable = consumeIterable(
                        Pipeline.start(map(mapFn)).into(take(size)).end(),
                        reduce(acc, reduceFn),
                        arr.values(),
                    );

                    assert.equal(viaConsumeArray, viaConsumeIterable);
                },
            ),
        );
    },
);

test_consumeIterable.run();

const test_transformIterable = suite("transformIterable");

test_transformIterable("equivalent to transformArray", () => {
    fc.assert(
        fc.property(
            fc.func(fc.nat(5)),
            fc.array(fc.nat(5)),
            fc.nat(5),
            (mapFn, arr, size) => {
                const viaTransform = transformArray(
                    Pipeline.start(map(mapFn)).into(take(size)).end(),
                    arr,
                );

                const viaConsumeIterable = transformIterable(
                    Pipeline.start(map(mapFn)).into(take(size)).end(),
                    arr.values(),
                );

                assert.equal(viaTransform, [...viaConsumeIterable]);
            },
        ),
    );
});

test_transformIterable.run();
