/** Internal: an independent frozen copy of a Quantia value that keeps its nominal TypeScript type. */
export function frozenCopy<T extends { clone(): T }>(quantity: T): T {
    const copy = quantity.clone();
    Object.freeze(copy);
    return copy;
}
