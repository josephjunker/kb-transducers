import { suite } from "uvu";
import * as assert from "uvu/assert";
import { collectArray } from "./collectors.mts";
import { drop, identity, take } from "./basic-combinators.mts";
import { Pipeline } from "./pipeline.mts";
import * as fc from "fast-check";
