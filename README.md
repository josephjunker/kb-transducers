# kb-transducers

Another TypeScript transducer library, based on the formulation described [here](https://jnkr.tech/blog/reconstructing-transducers). This library seeks to provide a wider range of transducers than many alternative projects, including combinators for concurrent pipelines.

The name is short for "continuation-based transducers", a reference to the choice of internal implementation.

## Install

```
npm install --save kb-transducers
```

## Usage

A basic example:

```typescript
transform(
    fromArray([1, 2, 3, 4]),
    Pipeline.start(filter((x: number) => x % 2 === 0))
        .into(map((x) => x * x))
        .end(),
    toArray(),
); // result is [4, 16]
```

### Runners

Four main runners are provided by this project:

- `transform(source, transformation, sink)`: Transform an input and put it into an output.
- `transformArray(input, transformation)`: Transform an array, producing another array.
- `transformIterable(input, transformation)`: Transform an iterable, producing a lazy iterable.
- `produceArray(source, transformation)`: Produce an array, pulling from the given source.

### Producers

A full list of producers may be found in [src/producers](./src/producers.mts). Producers wrap an input type, like `fromArray`, or generate sequences of values, like `range`.

### Transformations

Basic transformations may be found in [src/basic-combinators](./src/basic-combinators.mts). Accumulating transformations may be found in [src/accumulator-combinators](./src/accumulator-combinators.mts). Sliding window transformations may be found in [src/window-combinators](./src/window-combinators.mts) Transformations may be composed via pipelines.

### Sinks

Collectors turn sequences into a final value. A full list may be found in [src/collectors](./src/collectors.mts).

### Concurrent transducers

Transducers may be used to write logically-concurrent workflows.

Consider this problem. Given an array of strings, keep the first three strings that are at least 6 characters long, and then drop the rest. Also, drop the first two strings that are under 6 letters, and keep the rest. Maintain the order of the array. So, given this input:

```
[
    "cat",
    "dog",
    "crow",
    "ferret",
    "rat",
    "marmot",
    "wombat",
    "beaver",
    "camel"
]
```

We should get this output:

```
[
    "crow",
    "ferret",
    "rat",
    "marmot",
    "wombat",
    "camel"
]
```

This is a naturally-concurrent problem. It describes multiple unrelated streams of work, to be applied to separate subsets of the input. With concurrent transducers we can describe this in a single pass:

```typescript
transform(
    fromArray(input),
    forkJoin((input: string) => input.length >= 6, {
        truePath: take(3),
        falsePath: drop(2),
    }),
    toArray(),
);
```

The following concurrent transducers are available:

- `forkJoin`: Take a binary split and interleave results as they arrive.
- `forkZip`: Take a binary split and zip values from each branch together in pairs.
- `branchJoin`: Split across more than two branches and interleave results as they arrive
- `branchZip`: Split across more than two branches and zip together results.
- `tap`: Take a binary split, but only apply a transformation to the `true` branch, while the `false` branch passes through unchanged.
- `tee`: Take a binary split and pass the `true` branch into a side-effecting function without modifying the ultimate output.

## Docs

JS doc annotations are provided on all exports. PRs to set up doc generation based off of them would be welcome.

## Contributing

Please see [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT
