import { describe, expect, it } from "vitest";
import { findNames, wordsOf } from "@/lib/search";

const list = [
  ["Paracetamol 650", "Paracetamol 650 mg"], ["Paracetamol 500", "Paracetamol 500 mg"], ["Combinol", "Ibuprofen + Paracetamol"],
  ["Cetirizine 10", "Cetirizine 10 mg"], ["Azithromycin 500", "Azithromycin 500 mg"], ["Amoxicillin 500", "Amoxicillin 500 mg"],
  ["Metformin 500", "Metformin 500 mg"], ["Telmisartan 40", "Telmisartan 40 mg"], ["Pantoprazole 40", "Pantoprazole 40 mg"],
  ["Amlodipine 5", "Amlodipine 5 mg"], ["Vitamin D3 60000", "Cholecalciferol 60000 IU"], ["Eye Drops 10 ml", "Carboxymethylcellulose 0.5%"],
].map(([brand, salt], i) => ({ id: String(i), brand, salt, text: `${brand} ${salt}`.toLowerCase() }));
const find = (q: string) => {
  const found = findNames(q, list);
  return { how: found.how, salt: found.salt, brands: found.ids.map((id) => list[Number(id)].brand) };
};

describe("medicine search", () => {
  it("splits names and numbers", () => expect(wordsOf("Paracetamol650mg")).toEqual(["paracetamol", "650", "mg"]));

  it.each([
    ["paracetamol", "Paracetamol 500"], ["para 650", "Paracetamol 650"], ["paracetamol650", "Paracetamol 650"], ["650 paracetamol tablet", "Paracetamol 650"],
    ["PARACETAMOL 650MG", "Paracetamol 650"], ["d3", "Vitamin D3 60000"], ["eyedrops", "Eye Drops 10 ml"], ["ibuprofen", "Combinol"],
  ])("finds %s", (q, first) => expect(find(q)).toMatchObject({ how: "exact", brands: expect.arrayContaining([first]) }));

  it.each([
    ["paracitamol", "Paracetamol 500"], ["parasitamol 650", "Paracetamol 650"], ["paracetmol", "Paracetamol 500"], ["citrizine", "Cetirizine 10"],
    ["ajithromycin", "Azithromycin 500"], ["amoxcilin", "Amoxicillin 500"], ["metformine", "Metformin 500"], ["पैरासिटामोल", "Paracetamol 500"],
    ["सेटिरिज़िन", "Cetirizine 10"], ["paracetamol 1000", "Paracetamol 500"], ["telmisarten", "Telmisartan 40"],
  ])("forgives %s", (q, first) => {
    const found = find(q);
    expect(found.how).toBe("close");
    expect(found.brands[0]).toBe(first);
  });

  it("offers the same salt for a brand the shop does not keep, never a mixture", () => {
    expect(find("Dolo 650")).toEqual({ how: "salt", salt: "Paracetamol", brands: ["Paracetamol 650", "Paracetamol 500"] });
    expect(find("डोलो").brands).toContain("Paracetamol 650");
    expect(find("combiflam")).toMatchObject({ salt: "Ibuprofen + Paracetamol", brands: ["Combinol"] });
  });

  it("does not guess when nothing is similar", () => {
    for (const q of ["insulin", "xyz", "dolphin", "a1b2", "999", ".*", "(", "amlodarone x", "clonazepam"]) expect(find(q).brands, q).toEqual([]);
  });
});
