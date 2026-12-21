import { suite } from "uvu";
import * as assert from "uvu/assert";
import { transformArray } from "./consumers.mts";
import {
    accumulatorFilter,
    accumulatorMap,
} from "./accumulator-combinators.mts";

const test_accumulatorMap = suite("accumulatorMap");

test_accumulatorMap("works", () => {
    const result = transformArray(
        [1, 2, 3, 4, 5],
        accumulatorMap((acc, x, k) => k(x + acc, acc * 10), 1),
    );

    assert.equal(result, [2, 12, 103, 1004, 10005]);
});

test_accumulatorMap.run();

const test_accumulatorFilter = suite("accumulatorFilter");

test_accumulatorFilter("works", () => {
    const result = transformArray(
        [1, 2, 3, 4, 5],
        accumulatorFilter((acc, x, k) => k(acc % 2 == 0, acc + 1), 1),
    );

    assert.equal(result, [2, 4]);
});

test_accumulatorFilter.run();
