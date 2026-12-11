import { suite } from "uvu";
import * as assert from "uvu/assert";
import * as fc from "fast-check";
import { transform } from "./consumers.mts";
import { identity } from "./basic-combinators.mts";
import { mConcat } from "./collectors.mts";
import { allTrue, anyTrue, max, min, product, sum } from "./monoids.mts";
import { fromArray } from "./producers.mts";

const test_sum = suite("sum");

test_sum("equivalence with loop", () => {
    fc.assert(
        fc.property(fc.array(fc.nat(1000)), (arr) => {
            const reduced = transform(fromArray(arr), identity(), mConcat(sum));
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
            const reduced = transform(
                fromArray(arr),
                identity(),
                mConcat(product),
            );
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
            const reduced = transform(
                fromArray(arr),
                identity(),
                mConcat(allTrue),
            );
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
            const reduced = transform(
                fromArray(arr),
                identity(),
                mConcat(anyTrue),
            );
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
            const reduced = transform(fromArray(arr), identity(), mConcat(max));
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
                const reduced = transform(
                    fromArray(arr),
                    identity(),
                    mConcat(min),
                );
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
