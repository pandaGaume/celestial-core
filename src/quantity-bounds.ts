import type { Quantity } from "@spacexr/quantia";
/** Immutable descriptive bounds. Missing max means an unknown upper bound, never a zero interval. */
export class QuantityBounds<T extends Quantity> {
    /** Independent immutable lower bound. */ public readonly min: T;
    /** Independent immutable upper bound, or undefined when unknown. */ public readonly max?: T;
    /** Copy compatible, explicitly unit-tagged endpoints; reject reversed bounds. */
    public constructor(min: T, max?: T) {
        if (!min.unit || (max && !max.unit)) throw new TypeError("Bounds require explicit units");
        if (max && max.getValue(min.unit) < min.value) throw new RangeError("Upper bound is below lower bound");
        this.min = min.clone();
        this.max = max?.clone();
        Object.freeze(this.min);
        if (this.max) Object.freeze(this.max);
        Object.freeze(this);
    }
}
