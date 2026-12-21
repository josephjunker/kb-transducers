import { suite } from "uvu";
import * as assert from "uvu/assert";
import { toArray } from "./collectors.mts";
import { drop, identity, take } from "./basic-combinators.mts";
import { Pipeline } from "./pipeline.mts";
import * as fc from "fast-check";
import { transformArray } from "./consumers.mts";
import { slidingWindowMap } from "./window-combinators.mts";

const test_slidingWindowMap = suite("slidingWindowMap");

test_slidingWindowMap("works", () => {
    let i = 0;

    const result = transformArray(
        [1, 2, 3, 4, 5, 6, 7, 8, 9],
        slidingWindowMap(5, (window) => {
            switch (i) {
                case 0:
                    assert.equal(window, [1, 2, 3, 4, 5]);
                    break;
                case 1:
                    assert.equal(window, [2, 3, 4, 5, 6]);
                    break;
                case 2:
                    assert.equal(window, [3, 4, 5, 6, 7]);
                    break;
                case 3:
                    assert.equal(window, [4, 5, 6, 7, 8]);
                    break;
                case 4:
                    assert.equal(window, [5, 6, 7, 8, 9]);
                    break;
                default:
                    throw new Error("bad");
            }

            i++;
            return window[0]! + window[1]!;
        }),
    );

    assert.equal(result, [3, 5, 7, 9, 11]);
});

test_slidingWindowMap.run();
