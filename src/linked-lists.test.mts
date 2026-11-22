import type { ConsumerFactory, Transformation } from "./types.mts";

export type List<T> = Cons<T> | Nil;

type Cons<T> = {
    tag: "Cons";
    head: T;
    tail: List<T>;
};

type Nil = {
    tag: "Nil";
};

export function cons<T>(head: T, tail: List<T>): List<T> {
    return {
        tag: "Cons",
        head,
        tail,
    };
}

export function nil(): Nil {
    return { tag: "Nil" };
}

function reverse<T>(list: List<T>): List<T> {
    let result: List<T> = nil();
    let current = list;

    while (current.tag === "Cons") {
        result = cons(current.head, result);
        current = current.tail;
    }

    return result;
}

export function collectList<T>(): ConsumerFactory<T, List<T>> {
    let result: List<T> = nil();

    return () => ({
        step: (input: T) => {
            result = cons(input, result);
            return false;
        },
        collect: () => reverse(result),
    });
}

export function consumeList<In, Out, Final>(
    transformation: Transformation<In, Out>,
    collector: () => ConsumerFactory<Out, Final>,
): (list: List<In>) => Final {
    const k = transformation(collector())();

    return (list: List<In>) => {
        let current = list;
        while (current.tag === "Cons") {
            const result = k.step(current.head);

            if (result) {
                return k.collect();
            }

            current = current.tail;
        }

        return k.collect();
    };
}
