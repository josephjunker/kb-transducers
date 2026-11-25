import { suite } from "uvu";
import * as assert from "uvu/assert";
import * as fc from "fast-check";
import { consumeArray } from "./consumers.mts";
import { identity } from "./basic-combinators.mts";
import { mConcat } from "./collectors.mts";
import { allTrue, anyTrue, max, min, product, sum } from "./monoids.mts";

const test_sum = suite("sum");

test_sum("equivalence with loop", () => {
    fc.assert(
        fc.property(fc.array(fc.nat(1000)), (arr) => {
            const reduced = consumeArray(identity(), mConcat(sum), arr);
            let total = 0;
            for (const x of arr) {
                total += x;
            }

            assert.equal(total, reduced);
        }),
    );
});

test_sum.run();

const test_product = suite("product");

test_product("equivalence with loop", () => {
    fc.assert(
        fc.property(fc.array(fc.nat(5)), (arr) => {
            const reduced = consumeArray(identity(), mConcat(product), arr);
            let total = 1;
            for (const x of arr) {
                total *= x;
            }

            assert.equal(total, reduced);
        }),
    );
});

test_product.run();

const test_allTrue = suite("allTrue");

test_allTrue("equivalence with array method", () => {
    fc.assert(
        fc.property(fc.array(fc.boolean()), (arr) => {
            const reduced = consumeArray(identity(), mConcat(allTrue), arr);
            assert.equal(
                reduced,
                arr.every((x) => x),
            );
        }),
    );
});

test_allTrue.run();

const test_anyTrue = suite("anyTrue");

test_anyTrue("equivalence with array method", () => {
    fc.assert(
        fc.property(fc.array(fc.boolean()), (arr) => {
            const reduced = consumeArray(identity(), mConcat(anyTrue), arr);
            assert.equal(
                reduced,
                arr.some((x) => x),
            );
        }),
    );
});

test_anyTrue.run();

const test_max = suite("max");

test_max("equivalence with loop", () => {
    fc.assert(
        fc.property(fc.array(fc.float({ noNaN: true })), (arr) => {
            const reduced = consumeArray(identity(), mConcat(max), arr);
            let fromLoop = -Infinity;
            for (const x of arr) {
                if (x > fromLoop) fromLoop = x;
            }

            assert.equal(fromLoop, reduced);
        }),
    );
});

test_max.run();

const test_min = suite("min");

test_min("equivalence with loop", () => {
    fc.assert(
        fc.property(
            fc.array(
                fc.float({
                    noNaN: true,
                }),
            ),
            (arr) => {
                const reduced = consumeArray(identity(), mConcat(min), arr);
                let fromLoop = Infinity;
                for (const x of arr) {
                    if (x < fromLoop) fromLoop = x;
                }

                assert.equal(fromLoop, reduced);
            },
        ),
    );
});

test_min.run();
