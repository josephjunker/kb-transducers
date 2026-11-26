import { suite } from "uvu";
import * as assert from "uvu/assert";
import * as fc from "fast-check";
import { consumeArray } from "./consumers.mts";
import { identity } from "./basic-combinators.mts";
import { joinStrings, reduce, sink } from "./collectors.mts";

// collectArray is skipped because it's used all over the other tests

const test_reduce = suite("reduce");

test_reduce("equivalence with array reduce", () => {
    fc.assert(
        fc.property(
            fc.array(fc.nat()),
            fc.func(fc.string()),
            fc.string(),
            (arr, fn, acc) => {
                assert.equal(
                    arr.reduce((acc, x) => fn(acc, x), acc),
                    consumeArray(identity(), reduce(acc, fn), arr),
                );
            },
        ),
    );
});

test_reduce.run();

// If you're looking for mConcat's tests, check monoids.test.mts

const test_joinStrings = suite("joinStrings");

test_joinStrings("equivalence with String.join", () => {
    fc.assert(
        fc.property(fc.array(fc.string()), fc.string(), (arr, joiner) => {
            assert.equal(
                arr.join(joiner),
                consumeArray(identity(), joinStrings(joiner), arr),
            );
        }),
    );
});

test_joinStrings.run();

const test_sink = suite("sink");

test_sink("collects arguments", () => {
    fc.assert(
        fc.property(fc.array(fc.nat()), (arr) => {
            const output: Array<number> = [];
            const fn = (x: number) => void output.push(x);

            consumeArray(identity(), sink(fn), arr);

            assert.equal(output, arr);
        }),
    );
});

test_sink.run();
