import { suite } from "uvu";
import * as assert from "uvu/assert";
import {
    partition,
    partitionBy,
    concat,
    filter,
    map,
    take,
    drop,
    takeWhile,
    dropWhile,
} from "./basic-combinators.mts";
import { consumeArray } from "./consumers.mts";
import { collectArray } from "./collectors.mts";
import { Pipeline } from "./pipeline.mts";
import * as fc from "fast-check";

const test_map = suite("map");

test_map("basic functionality", () => {
    const result = consumeArray(
        map((x: string) => x.length),
        collectArray,
        ["a", "bb", "ccc", "dddd"],
    );
    assert.equal(result, [1, 2, 3, 4]);
});

test_map("equivalence with array method", () => {
    fc.property(fc.func(fc.nat(5)), fc.array(fc.nat(5)), (fn, arr) => {
        const viaArray = arr.map(fn);
        const viaTransduce = consumeArray(map(fn), collectArray, arr);
        assert.equal(viaArray, viaTransduce);
    });
});

test_map("composition", () => {
    fc.property(
        fc.func(fc.nat(5)),
        fc.func(fc.nat(5)),
        fc.array(fc.nat(5)),
        (fn1, fn2, arr) => {
            const composedFn = (x: number) => fn2(fn1(x));
            const firstResult = consumeArray(
                Pipeline.start(map(fn1)).into(map(fn2)).end(),
                collectArray,
                arr,
            );
            const secondResult = consumeArray(
                map(composedFn),
                collectArray,
                arr,
            );

            assert.equal(firstResult, secondResult);
        },
    );
});

test_map.run();

const test_filter = suite("filter");

test_filter("basic functionality", () => {
    const result = consumeArray(
        filter((x: number) => x % 2 === 0),
        collectArray,
        [1, 2, 3, 4, 5],
    );

    assert.equal(result, [2, 4]);
});

test_filter("equivalence with array method", () => {
    fc.property(fc.func(fc.boolean()), fc.array(fc.nat(5)), (fn, arr) => {
        const viaArray = arr.filter(fn);
        const viaTransduce = consumeArray(filter(fn), collectArray, arr);
        assert.equal(viaArray, viaTransduce);
    });
});

test_filter("composition", () => {
    fc.property(
        fc.func(fc.boolean()),
        fc.func(fc.boolean()),
        fc.array(fc.nat(5)),
        (fn1, fn2, arr) => {
            const first = consumeArray(
                filter((x) => fn1(x) && fn2(x)),
                collectArray,
                arr,
            );
            const second = consumeArray(
                Pipeline.start(filter(fn1)).into(filter(fn2)).end(),
                collectArray,
                arr,
            );
            assert.equal(first, second);
        },
    );
});

test_filter.run();

const test_take = suite("take");

test_take("basic functionality", () => {
    fc.property(
        fc.nat(10),
        fc.array(fc.nat(), { maxLength: 20 }),
        (size, arr) => {
            const taken = consumeArray(take(size), collectArray, arr);
            if (size <= arr.length) {
                assert.equal(taken.length, size);
                assert.equal(taken, arr.slice(size));
            } else {
                assert.equal(taken.length, arr.length);
                assert.equal(taken, arr);
            }
        },
    );
});

test_take("commutes with map", () => {
    fc.property(
        fc.nat(10),
        fc.array(fc.nat(), { maxLength: 20 }),
        fc.func(fc.nat()),
        (size, arr, fn) => {
            const takenFirst = consumeArray(
                Pipeline.start(take(size)).into(map(fn)).end(),
                collectArray,
                arr,
            );

            const mappedFirst = consumeArray(
                Pipeline.start(map(fn)).into(take(size)).end(),
                collectArray,
                arr,
            );

            assert.equal(takenFirst, mappedFirst);
        },
    );
});

test_take.run();

const test_drop = suite("drop");

test_drop("basic functionality", () => {
    fc.property(
        fc.nat(10),
        fc.array(fc.nat(), { maxLength: 20 }),
        (size, arr) => {
            const taken = consumeArray(drop(size), collectArray, arr);
            if (size <= arr.length) {
                assert.equal(taken.length, size);
                assert.equal(taken, arr.slice(0, size));
            } else {
                assert.equal(taken.length, arr.length);
                assert.equal(taken, []);
            }
        },
    );
});

test_drop("commutes with map", () => {
    fc.property(
        fc.nat(10),
        fc.array(fc.nat(), { maxLength: 20 }),
        fc.func(fc.nat()),
        (size, arr, fn) => {
            const takenFirst = consumeArray(
                Pipeline.start(drop(size)).into(map(fn)).end(),
                collectArray,
                arr,
            );

            const mappedFirst = consumeArray(
                Pipeline.start(map(fn)).into(drop(size)).end(),
                collectArray,
                arr,
            );

            assert.equal(takenFirst, mappedFirst);
        },
    );
});

test_drop.run();

const test_takeWhile = suite("takeWhile");

test_takeWhile("basic example", () => {
    const input = [1, 2, 3, 4, 5, 6, 1, 2, 3];
    const result = consumeArray(
        takeWhile((x) => x < 5),
        collectArray,
        input,
    );

    assert.equal(result, [1, 2, 3, 4]);
});

test_takeWhile("all or nothing", () => {
    fc.property(fc.array(fc.nat()), (arr) => {
        assert.equal(
            consumeArray(
                takeWhile(() => true),
                collectArray,
                arr,
            ),
            arr,
        );
        assert.equal(
            consumeArray(
                takeWhile(() => false),
                collectArray,
                arr,
            ),
            [],
        );
    });
});

test_takeWhile("idempotent", () => {
    fc.property(fc.array(fc.nat()), fc.func(fc.boolean()), (arr, fn) => {
        const once = consumeArray(takeWhile(fn), collectArray, arr);
        const twice = consumeArray(
            Pipeline.start(takeWhile(fn)).into(takeWhile(fn)).end(),
            collectArray,
            arr,
        );

        assert.equal(once, twice);
    });
});

test_takeWhile.run();

const test_dropWhile = suite("dropWhile");

test_dropWhile("basic example", () => {
    const input = [1, 2, 3, 4, 5, 6, 1, 2, 3];
    const result = consumeArray(
        dropWhile((x) => x < 5),
        collectArray,
        input,
    );

    assert.equal(result, [5, 6, 1, 2, 3]);
});

test_dropWhile("all or nothing", () => {
    fc.property(fc.array(fc.nat()), (arr) => {
        assert.equal(
            consumeArray(
                dropWhile(() => false),
                collectArray,
                arr,
            ),
            arr,
        );
        assert.equal(
            consumeArray(
                dropWhile(() => true),
                collectArray,
                arr,
            ),
            [],
        );
    });
});

test_dropWhile("idempotent", () => {
    fc.property(fc.array(fc.nat()), fc.func(fc.boolean()), (arr, fn) => {
        const once = consumeArray(dropWhile(fn), collectArray, arr);
        const twice = consumeArray(
            Pipeline.start(dropWhile(fn)).into(dropWhile(fn)).end(),
            collectArray,
            arr,
        );

        assert.equal(once, twice);
    });
});

test_dropWhile.run();

const test_concatArrays = suite("concatArrays");

test_concatArrays("equivalence with array operations", () => {
    fc.property(fc.array(fc.array(fc.nat())), (input) => {
        const viaFlat = input.flat();
        const viaTransduce = consumeArray(concat(), collectArray, input);
        assert.equal(viaFlat, viaTransduce);
    });
});

test_concatArrays.run();

const test_arrayPartitions = suite("arrayPartitions");

test_arrayPartitions("basic example", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const oneGroups = consumeArray(partition(1), collectArray, input);
    const twoGroups = consumeArray(partition(2), collectArray, input);
    const threeGroups = consumeArray(partition(3), collectArray, input);

    assert.equal(oneGroups, [[1], [2], [3], [4], [5], [6], [7], [8]]);
    assert.equal(twoGroups, [
        [1, 2],
        [3, 4],
        [5, 6],
        [7, 8],
    ]);
    assert.equal(threeGroups, [
        [1, 2, 3],
        [4, 5, 6],
        [7, 8],
    ]);
});

test_arrayPartitions("identity with concat", () => {
    fc.property(fc.nat(10), fc.array(fc.nat()), (size, arr) => {
        assert.equal(
            arr,
            consumeArray(
                Pipeline.start(partition(size)).into(concat()).end(),
                collectArray,
                arr,
            ),
        );
    });
});

test_arrayPartitions.run();

const test_arrayPartitionsBy = suite("arrayPartitionsBy");

test_arrayPartitionsBy("basic example", () => {
    const input = [true, true, false, true, false, false, false, true];
    const expected = [
        [true, true],
        [false],
        [true],
        [false, false, false],
        [true],
    ];

    const actual = consumeArray(
        partitionBy((x) => x),
        collectArray,
        input,
    );
    assert.equal(actual, expected);
});

test_arrayPartitionsBy.run();
