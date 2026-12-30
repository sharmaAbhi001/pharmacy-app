import { describe, expect, it } from "vitest";
import { calculateBill, calculatePurchase, shareOf } from "@/lib/bill-math";
import { addMonths, dayOf, monthRange, parseExpiry } from "@/lib/dates";
import { readTable } from "@/lib/import-columns";
import { formatMoney, parseMoney } from "@/lib/money";

describe("money", () => {
  it("reads rupees without decimal mistakes", () => {
    expect(parseMoney("92.80")).toBe(9280);
    expect(parseMoney("1,250")).toBe(125000);
    expect(parseMoney("0.1")).toBe(10);
    expect(parseMoney("₹ 30.00")).toBe(3000);
    for (const bad of ["", "abc", "-5", "1.234", "1e5"]) expect(parseMoney(bad)).toBeNull();
    expect(formatMoney(12345650)).toBe("Rs 1,23,456.50");
  });
});

describe("dates", () => {
  it("uses the Indian day, not the server's day", () => {
    expect(dayOf(new Date("2026-12-28T18:29:59Z"))).toBe("2026-12-28");
    expect(dayOf(new Date("2026-12-28T18:30:00Z"))).toBe("2026-12-29");
    expect(monthRange("2026-12").end.toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
  it("reads the ways people write an expiry", () => {
    for (const text of ["08/2028", "8/28", "08-2028", "2028-08", "2028-08-31", "Aug 2028", "Aug-28", "AUG28"]) {
      expect(parseExpiry(text), text).toBe(202808);
    }
    for (const bad of ["", "13/2028", "2028", "0/28", "soon"]) expect(parseExpiry(bad), bad).toBeNull();
    expect(addMonths(202611, 3)).toBe(202702);
  });
});

describe("bill", () => {
  it("matches the sample bill in the design", () => {
    const bill = calculateBill(
      [
        { mrp: 11900, unitsPerPack: 5, qty: 5, gstRate: 5 },
        { mrp: 15500, unitsPerPack: 15, qty: 10, gstRate: 5 },
        { mrp: 3000, unitsPerPack: 15, qty: 15, gstRate: 5 },
      ],
      0,
    );
    expect(bill).toMatchObject({ gross: 25233, total: 25200, roundOff: -33, gst: 1202, taxable: 24031 });
  });
  it("always adds up, for any quantity and discount", () => {
    for (let i = 1; i < 400; i++) {
      const bill = calculateBill(
        [
          { mrp: 1000 + i * 37, unitsPerPack: 7, qty: i, gstRate: 5 },
          { mrp: 99, unitsPerPack: 3, qty: 1 + (i % 5), gstRate: 18 },
        ],
        (i % 41) / 2,
      );
      expect(bill.taxable + bill.gst + bill.roundOff).toBe(bill.total);
      expect(bill.gross - bill.discount + bill.roundOff).toBe(bill.total);
    }
  });
  it("gives the same refund in parts as at once", () => {
    let sum = 0;
    for (let n = 0; n < 7; n++) sum += shareOf(10001, 7, n, n + 1);
    expect(sum).toBe(10001);
  });
  it("matches the sample purchase in the design", () => {
    const sums = calculatePurchase([
      { packs: 10, rate: 9280, discountPercent: 0, gstRate: 5 },
      { packs: 20, rate: 8500, discountPercent: 0, gstRate: 5 },
      { packs: 30, rate: 2140, discountPercent: 0, gstRate: 5 },
    ]);
    expect(sums).toMatchObject({ taxable: 327000, gst: 16350, roundOff: 50, total: 343400 });
  });
});

describe("import file", () => {
  it("finds the columns by name, below a title, in any order", () => {
    const rows = readTable([["Stock report"], ["Batch No.", "Item Name", "Qty"], ["A1", "Dolo", "5"], ["", "", ""]]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ medicine: "Dolo", batch: "A1", quantity: "5", salt: "" });
    expect(readTable([["hello"]])).toMatch(/not found/);
  });
});
