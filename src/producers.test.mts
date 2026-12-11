import { suite } from "uvu";
import * as assert from "uvu/assert";
import {
    cycle,
    forever,
    foreverFrom,
    range,
    unfold,
    produceArray,
    fromArray,
    fromIterable,
} from "./producers.mts";
import { collectArray } from "./collectors.mts";
import { drop, identity, take } from "./basic-combinators.mts";
import { Pipeline } from "./pipeline.mts";
import * as fc from "fast-check";
import { transform } from "./consumers.mts";

const test_fromArray = suite("fromArray");

test_fromArray("identity", () => {
    fc.assert(
        fc.property(fc.array(fc.nat(10)), (arr) => {
            const result = produceArray(fromArray(arr), identity());
            assert.equal(arr, result);
        }),
    );
});

test_fromArray.run();

const test_fromIterable = suite("fromArray");

test_fromIterable("identity", () => {
    fc.assert(
        fc.property(fc.array(fc.nat(10)), (arr) => {
            const result = produceArray(fromIterable(arr), identity());
            assert.equal(arr, result);
        }),
    );
});

test_fromIterable.run();

const test_range = suite("range");

test_range("incrementing", () => {
    const result = transform(range(0, 5), identity(), collectArray());
    assert.equal(result, [0, 1, 2, 3, 4, 5]);
});

test_range("with transforms", () => {
    const result = transform(
        range(0, 10),
        Pipeline.start(drop(3)).into(take(3)).end(),
        collectArray(),
    );
    assert.equal(result, [3, 4, 5]);
});

test_range("decrementing", () => {
    const result = transform(range(5, 1), identity(), collectArray());
    assert.equal(result, [5, 4, 3, 2, 1]);
});

test_range("crossing zero", () => {
    const result = transform(range(5, -3), identity(), collectArray());
    assert.equal(result, [5, 4, 3, 2, 1, 0, -1, -2, -3]);
});

test_range.run();

const test_forever = suite("forever");

test_forever("works", () => {
    fc.assert(
        fc.property(fc.nat(), fc.nat(10), (value, takeCount) => {
            const result = produceArray(forever(value), take(takeCount));
            assert.equal(result.length, takeCount);
            for (const item of result) {
                assert.equal(item, value);
            }
        }),
    );
});

test_forever.run();

const test_foreverFrom = suite("foreverFrom");

test_foreverFrom("equivalence with forever", () => {
    fc.assert(
        fc.property(fc.nat(), fc.nat(10), (value, takeCount) => {
            const viaForever = produceArray(forever(value), take(takeCount));
            const viaForeverFrom = produceArray(
                foreverFrom(() => value),
                take(takeCount),
            );

            assert.equal(viaForever, viaForeverFrom);
        }),
    );
});

test_foreverFrom("equivalence with range", () => {
    fc.assert(
        fc.property(fc.nat(10), (takeCount) => {
            const state = { i: -1 };

            const viaForever = produceArray(
                range(0, Infinity),
                take(takeCount),
            );
            const viaForeverFrom = produceArray(
                foreverFrom(() => {
                    state.i++;
                    return state.i;
                }),
                take(takeCount),
            );

            assert.equal(viaForever, viaForeverFrom);
        }),
    );
});

test_foreverFrom.run();

const test_cycle = suite("cycle");

test_cycle("works", () => {
    fc.assert(
        fc.property(
            fc.array(fc.nat(), { minLength: 1, maxLength: 10 }),
            fc.nat(100),
            (arr, takeCount) => {
                const result = produceArray(cycle(arr), take(takeCount));
                assert.equal(result.length, takeCount);

                for (let i = 0; i < result.length; i++) {
                    const index = i % arr.length;
                    assert.equal(result[i], arr[index]);
                }
            },
        ),
    );
});

test_cycle.run();

const test_unfold = suite("unfold");

test_unfold("equivalence with range", () => {
    const viaRange = produceArray(range(0, 5), identity());
    const viaUnfold = produceArray(
        unfold(0, (i, end, step) => (i <= 5 ? step(i + 1, i) : end())),
        identity(),
    );
    assert.equal(viaRange, viaUnfold);
});

test_unfold.run();
