import { readPrice, showPrice, tidyPrice } from "./price-text";

describe("price-text", () => {
    it("should read a price written with spaces or a comma", () => {
        expect(readPrice("15 000")).toBe(15000);
        expect(readPrice("15 000")).toBe(15000);
        expect(readPrice("2,5")).toBe(2.5);
        expect(readPrice("")).toBeNull();
        expect(readPrice("abc")).toBeNull();
    });

    it("should write a price with a space between thousands", () => {
        expect(showPrice(15000)).toBe("15 000");
        expect(tidyPrice("31000")).toBe("31 000");
        expect(tidyPrice("abc")).toBe("abc");
    });
});
