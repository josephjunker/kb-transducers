import { suite } from "uvu";
import * as assert from "uvu/assert";
import {
    partitionLax,
    partitionBy,
    concat,
    filter,
    map,
    take,
    drop,
    takeWhile,
    dropWhile,
    first,
    identity,
    partitionStrict,
    constant,
    unique,
    uniqueBy,
    dedupe,
    dedupeBy,
    duplicate,
    intersperse,
} from "./basic-combinators.mts";
import { transformArray } from "./consumers.mts";
import { Pipeline } from "./pipeline.mts";
import * as fc from "fast-check";

const test_map = suite("map");

test_map("basic functionality", () => {
    const result = transformArray(
        map((x: string) => x.length),
        ["a", "bb", "ccc", "dddd"],
    );
    assert.equal(result, [1, 2, 3, 4]);
});

test_map("equivalence with array method", () => {
    fc.assert(
        fc.property(fc.func(fc.nat(5)), fc.array(fc.nat(5)), (fn, arr) => {
            const viaArray = arr.map((x) => fn(x));
            const viaTransduce = transformArray(map(fn), arr);
            assert.equal(viaArray, viaTransduce);
        }),
    );
});

test_map("composition", () => {
    fc.assert(
        fc.property(
            fc.func(fc.nat(5)),
            fc.func(fc.nat(5)),
            fc.array(fc.nat(5)),
            (fn1, fn2, arr) => {
                const composedFn = (x: number) => fn2(fn1(x));
                const firstResult = transformArray(
                    Pipeline.start(map(fn1)).into(map(fn2)).end(),
                    arr,
                );
                const secondResult = transformArray(map(composedFn), arr);

                assert.equal(firstResult, secondResult);
            },
        ),
    );
});

test_map.run();

const test_filter = suite("filter");

test_filter("basic functionality", () => {
    const result = transformArray(
        filter((x: number) => x % 2 === 0),
        [1, 2, 3, 4, 5],
    );

    assert.equal(result, [2, 4]);
});

test_filter("equivalence with array method", () => {
    fc.assert(
        fc.property(fc.func(fc.boolean()), fc.array(fc.nat(5)), (fn, arr) => {
            const viaArray = arr.filter((x) => fn(x));
            const viaTransduce = transformArray(filter(fn), arr);
            assert.equal(viaArray, viaTransduce);
        }),
    );
});

test_filter("composition", () => {
    fc.assert(
        fc.property(
            fc.func(fc.boolean()),
            fc.func(fc.boolean()),
            fc.array(fc.nat(5)),
            (fn1, fn2, arr) => {
                const first = transformArray(
                    filter((x) => fn1(x) && fn2(x)),
                    arr,
                );
                const second = transformArray(
                    Pipeline.start(filter(fn1)).into(filter(fn2)).end(),
                    arr,
                );
                assert.equal(first, second);
            },
        ),
    );
});

test_filter.run();

const test_take = suite("take");

test_take("basic functionality", () => {
    fc.assert(
        fc.property(
            fc.nat(10),
            fc.array(fc.nat(), { maxLength: 20 }),
            (size, arr) => {
                const taken = transformArray(take(size), arr);
                if (size < arr.length) {
                    assert.equal(taken.length, size);
                    assert.equal(taken, arr.slice(0, size));
                } else {
                    assert.equal(taken.length, arr.length);
                    assert.equal(taken, arr);
                }
            },
        ),
    );
});

test_take("commutes with map", () => {
    fc.assert(
        fc.property(
            fc.nat(10),
            fc.array(fc.nat(), { maxLength: 20 }),
            fc.func(fc.nat()),
            (size, arr, fn) => {
                const takenFirst = transformArray(
                    Pipeline.start(take(size)).into(map(fn)).end(),
                    arr,
                );

                const mappedFirst = transformArray(
                    Pipeline.start(map(fn)).into(take(size)).end(),
                    arr,
                );

                assert.equal(takenFirst, mappedFirst);
            },
        ),
    );
});

test_take.run();

const test_drop = suite("drop");

test_drop("basic functionality", () => {
    fc.assert(
        fc.property(
            fc.nat(10),
            fc.array(fc.nat(), { maxLength: 20 }),
            (size, arr) => {
                const taken = transformArray(drop(size), arr);
                if (size < arr.length) {
                    assert.equal(taken.length, arr.length - size);
                    assert.equal(taken, arr.slice(size, arr.length));
                } else {
                    assert.equal(taken, []);
                }
            },
        ),
    );
});

test_drop("commutes with map", () => {
    fc.assert(
        fc.property(
            fc.nat(10),
            fc.array(fc.nat(), { maxLength: 20 }),
            fc.func(fc.nat()),
            (size, arr, fn) => {
                const takenFirst = transformArray(
                    Pipeline.start(drop(size)).into(map(fn)).end(),
                    arr,
                );

                const mappedFirst = transformArray(
                    Pipeline.start(map(fn)).into(drop(size)).end(),
                    arr,
                );

                assert.equal(takenFirst, mappedFirst);
            },
        ),
    );
});

test_drop.run();

const test_takeWhile = suite("takeWhile");

test_takeWhile("basic example", () => {
    const input = [1, 2, 3, 4, 5, 6, 1, 2, 3];
    const result = transformArray(
        takeWhile((x) => x < 5),
        input,
    );

    assert.equal(result, [1, 2, 3, 4]);
});

test_takeWhile("all or nothing", () => {
    fc.assert(
        fc.property(fc.array(fc.nat()), (arr) => {
            assert.equal(
                transformArray(
                    takeWhile(() => true),
                    arr,
                ),
                arr,
            );
            assert.equal(
                transformArray(
                    takeWhile(() => false),
                    arr,
                ),
                [],
            );
        }),
    );
});

test_takeWhile("idempotent", () => {
    fc.assert(
        fc.property(fc.array(fc.nat()), fc.func(fc.boolean()), (arr, fn) => {
            const once = transformArray(takeWhile(fn), arr);
            const twice = transformArray(
                Pipeline.start(takeWhile(fn)).into(takeWhile(fn)).end(),
                arr,
            );

            assert.equal(once, twice);
        }),
    );
});

test_takeWhile.run();

const test_dropWhile = suite("dropWhile");

test_dropWhile("basic example", () => {
    const input = [1, 2, 3, 4, 5, 6, 1, 2, 3];
    const result = transformArray(
        dropWhile((x) => x < 5),
        input,
    );

    assert.equal(result, [5, 6, 1, 2, 3]);
});

test_dropWhile("all or nothing", () => {
    fc.assert(
        fc.property(fc.array(fc.nat()), (arr) => {
            assert.equal(
                transformArray(
                    dropWhile(() => false),
                    arr,
                ),
                arr,
            );
            assert.equal(
                transformArray(
                    dropWhile(() => true),
                    arr,
                ),
                [],
            );
        }),
    );
});

test_dropWhile("idempotent", () => {
    fc.assert(
        fc.property(fc.array(fc.nat()), fc.func(fc.boolean()), (arr, fn) => {
            const once = transformArray(dropWhile(fn), arr);
            const twice = transformArray(
                Pipeline.start(dropWhile(fn)).into(dropWhile(fn)).end(),
                arr,
            );

            assert.equal(once, twice);
        }),
    );
});

test_dropWhile.run();

const test_concat = suite("concat");

test_concat("equivalence with array operations", () => {
    fc.assert(
        fc.property(fc.array(fc.array(fc.nat())), (input) => {
            const viaFlat = input.flat();
            const viaTransduce = transformArray(concat(), input);
            assert.equal(viaFlat, viaTransduce);
        }),
    );
});

test_concat.run();

const test_partitionLax = suite("partitionLax");

test_partitionLax("basic example", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const oneGroups = transformArray(partitionLax(1), input);
    const twoGroups = transformArray(partitionLax(2), input);
    const threeGroups = transformArray(partitionLax(3), input);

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

test_partitionLax("identity with concat", () => {
    fc.assert(
        fc.property(
            fc.nat(10).map((x) => x + 1),
            fc.array(fc.nat()),
            (size, arr) => {
                assert.equal(
                    arr,
                    transformArray(
                        Pipeline.start(partitionLax(size)).into(concat()).end(),
                        arr,
                    ),
                );
            },
        ),
    );
});

test_partitionLax.run();

const test_partitionStrict = suite("partitionStrict");

test_partitionStrict("basic example", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const oneGroups = transformArray(partitionStrict(1), input);
    const twoGroups = transformArray(partitionStrict(2), input);
    const threeGroups = transformArray(partitionStrict(3), input);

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
    ]);
});

test_partitionStrict("length invariant", () => {
    fc.assert(
        fc.property(
            fc.nat(10).map((x) => x + 1),
            fc.array(fc.nat().map((x) => x + 1)),
            (size, arr) => {
                const partitions = transformArray(partitionStrict(size), arr);

                for (const part of partitions) {
                    assert.equal(part.length, size);
                }
            },
        ),
    );
});

test_partitionStrict.run();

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

    const actual = transformArray(
        partitionBy((x) => x),
        input,
    );
    assert.equal(actual, expected);
});

test_arrayPartitionsBy.run();

const test_first = suite("first");

test_first("basic functionality", () => {
    fc.assert(
        fc.property(fc.array(fc.nat()), (arr) => {
            const result = transformArray(first(), arr);

            if (arr.length) {
                assert.equal(result, [arr[0]]);
            } else {
                assert.equal(result, []);
            }
        }),
    );
});

test_first("commutes with map", () => {
    fc.assert(
        fc.property(fc.array(fc.nat()), fc.func(fc.nat()), (arr, fn) => {
            const mapFirst = transformArray(
                Pipeline.start(map(fn)).into(first()).end(),
                arr,
            );

            const mapSecond = transformArray(
                Pipeline.start(first()).into(map(fn)).end(),
                arr,
            );

            assert.equal(mapFirst, mapSecond);
        }),
    );
});

test_first("idempotent", () => {
    fc.assert(
        fc.property(fc.array(fc.nat()), (arr) => {
            const once = transformArray(first(), arr);

            const twice = transformArray(
                Pipeline.start(first()).into(first()).end(),
                arr,
            );

            assert.equal(once, twice);
        }),
    );
});

test_first.run();

const test_identity = suite("identity");

test_identity("duh", () => {
    fc.assert(
        fc.property(fc.array(fc.nat()), (arr) => {
            assert.equal(arr, transformArray(identity(), arr));
        }),
    );
});

test_identity("idempotent", () => {
    fc.assert(
        fc.property(fc.array(fc.nat()), (arr) => {
            assert.equal(
                arr,
                transformArray(
                    Pipeline.start(identity()).into(identity()).end(),
                    arr,
                ),
            );
        }),
    );
});

test_identity.run();

const test_constant = suite("constant");

test_constant("last write wins", () => {
    const str = constant("foo");
    const num = constant(1);

    const strs = transformArray(Pipeline.start(num).into(str).end(), [1, 2, 3]);
    const nums = transformArray(Pipeline.start(str).into(num).end(), [1, 2, 3]);

    assert.equal(strs, ["foo", "foo", "foo"]);
    assert.equal(nums, [1, 1, 1]);
});

test_constant.run();

const test_unique = suite("unique");

test_unique("basic functionality", () => {
    const input = ["a", "a", "b", "c", "b", "c", "d", "e"];
    const expected = ["a", "b", "c", "d", "e"];

    const actual = transformArray(unique(), input);
    assert.equal(actual, expected);
});

test_unique("equivalence with Set", () => {
    fc.assert(
        fc.property(fc.array(fc.nat(5)), (arr) => {
            const fromSet = new Set(arr);
            const fromTransform = transformArray(unique(), arr);
            assert.equal(fromSet, new Set(fromTransform));
        }),
    );
});

test_unique.run();

const test_uniqueBy = suite("uniqueBy");

test_uniqueBy("basic functionality", () => {
    const input = [
        { a: 1, b: "a" },
        { a: 1, b: "b" },
        { a: 2, b: "a" },
        { a: 3, b: "a" },
        { a: 2, b: "b" },
    ];

    const expected = [
        { a: 1, b: "a" },
        { a: 2, b: "a" },
        { a: 3, b: "a" },
    ];

    assert.equal(
        expected,
        transformArray(
            uniqueBy((x) => x.a),
            input,
        ),
    );
});

test_uniqueBy.run();

const test_dedupe = suite("dedupe");

test_dedupe("basic functionality", () => {
    assert.equal(
        transformArray(
            dedupe(),
            [1, 2, 3, 3, 4, 5, 5, 5, 6, 6, 1, 2, 3, 3, 4, 5, 6],
        ),
        [1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6],
    );
});

test_dedupe("always removes sequential duplicates", () => {
    fc.assert(
        fc.property(fc.array(fc.nat(4)), (arr) => {
            const deduped = transformArray(dedupe(), arr);
            for (let i = 1; i < deduped.length; i++) {
                assert.not.equal(deduped[i - 1], deduped[i]);
            }
        }),
    );
});

test_dedupe.run();

const test_dedupeBy = suite("dedupeBy");

test_dedupeBy("basic functionality", () => {
    type Foo = { a: number; b: number };
    const input: Array<Foo> = [
        { a: 1, b: 1 },
        { a: 1, b: 2 },
        { a: 2, b: 2 },
        { a: 3, b: 3 },
        { a: 4, b: 3 },
        { a: 4, b: 4 },
        { a: 4, b: 4 },
        { a: 4, b: 5 },
    ];

    const expected = [
        { a: 1, b: 1 },
        { a: 2, b: 2 },
        { a: 3, b: 3 },
        { a: 4, b: 3 },
    ];

    assert.equal(
        transformArray(
            dedupeBy((x) => x.a),
            input,
        ),
        expected,
    );
});

test_dedupe("always removes sequential duplicates", () => {
    fc.assert(
        fc.property(
            fc.array(
                fc.record({
                    a: fc.nat(4),
                    b: fc.nat(4),
                }),
            ),
            (arr) => {
                const deduped = transformArray(
                    dedupeBy((x) => x.a),
                    arr,
                );
                for (let i = 1; i < deduped.length; i++) {
                    assert.not.equal(deduped[i - 1]!.a, deduped[i]!.a);
                }
            },
        ),
    );
});

test_dedupeBy.run();

const test_duplicate = suite("duplicate");

test_duplicate("works", () => {
    fc.assert(
        fc.property(
            fc.nat(5).map((x) => x + 1),
            fc.array(fc.nat()),
            (repeats, arr) => {
                const result = transformArray(duplicate(repeats), arr);

                assert.equal(result.length, arr.length * repeats);

                for (let i = 0; i < arr.length; i++) {
                    for (let j = 0; j < repeats; j++) {
                        assert.equal(arr[i], result[i * repeats + j]);
                    }
                }
            },
        ),
    );
});

test_duplicate.run();

const test_intersperse = suite("intersperse");

test_intersperse("works", () => {
    fc.assert(
        fc.property(fc.nat(), fc.array(fc.nat()), (inserted, arr) => {
            const result = transformArray(intersperse(inserted), arr);

            for (let i = 0; i < result.length; i++) {
                if (i % 2 === 1) {
                    assert.equal(result[i], inserted);
                } else {
                    assert.equal(result[i], arr[Math.floor(i / 2)]);
                }
            }
        }),
    );
});

test_intersperse.run();
