import { describe, expect, it } from "vitest";
import { copy } from "../../src/copy";
import { LIMITS } from "../../src/domain/types";
import { cleanWishItem, validateWishItem, validateWishItems } from "../../src/domain/validation";

describe("wishlist item rules (FR-020)", () => {
  it("needs a title of 1–80 characters after trimming", () => {
    expect(validateWishItem({ title: "  " })).toEqual({ title: copy.errWishTitleRequired });
    expect(validateWishItem({ title: "x".repeat(80) })).toEqual({});
    expect(validateWishItem({ title: "x".repeat(81) })).toEqual({ title: copy.errWishTitleLong });
  });

  it("accepts only http and https links up to 500 characters", () => {
    expect(validateWishItem({ title: "Book", url: "https://example.com/book" })).toEqual({});
    expect(validateWishItem({ title: "Book", url: "http://example.com" })).toEqual({});
    expect(validateWishItem({ title: "Book", url: "" })).toEqual({});
    expect(validateWishItem({ title: "Book", url: null })).toEqual({});
    for (const bad of ["javascript:alert(1)", "ftp://x.io", "example.com", "data:text/html,hi", "https://"]) {
      expect(validateWishItem({ title: "Book", url: bad }), bad).toEqual({ url: copy.errWishUrl });
    }
    const long = "https://e.io/" + "a".repeat(LIMITS.wishUrl);
    expect(validateWishItem({ title: "Book", url: long })).toEqual({ url: copy.errWishUrlLong });
  });

  it("allows at most 20 items", () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ title: `Item ${i}` }));
    expect(validateWishItems(items)).toBeUndefined();
    expect(validateWishItems([...items, { title: "one more" }])).toBe(copy.errWishTooMany);
  });

  it("reports the first invalid item", () => {
    expect(validateWishItems([{ title: "ok" }, { title: "" }])).toBe(copy.errWishTitleRequired);
  });

  it("cleans titles and empty links", () => {
    expect(cleanWishItem({ title: "  Warm   socks ", url: "  " })).toEqual({ title: "Warm socks", url: null });
    expect(cleanWishItem({ title: "Book", url: " https://e.io " })).toEqual({ title: "Book", url: "https://e.io" });
  });
});
