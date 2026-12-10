import { describe, expect, it } from "vitest";
import { decimalFieldError, decimalInput, digitsInput, integerFieldError, isNonsensicalText, isValidRuc, textFieldError } from "../../src/domain/validation.js";

describe("validación compartida de campos", () => {
  it("valida textos obligatorios y sus límites", () => {
    expect(textFieldError("  ", { label: "Nombre", required: true })).toMatch(/completa este campo/i);
    expect(textFieldError("A", { label: "Nombre", min: 2 })).toMatch(/al menos 2/);
    expect(textFieldError("Ana", { label: "Nombre", min: 2, max: 20, required: true })).toBe("");
    expect(textFieldError("x".repeat(21), { label: "Nombre", max: 20 })).toMatch(/hasta 20/);
    for (const junk of ["aaaa", "111111", "abcabcabc", "testtesttest", "123456"]) expect(isNonsensicalText(junk)).toBe(true);
    expect(isNonsensicalText("123")).toBe(true);
    expect(isNonsensicalText("!!!")).toBe(true);
    expect(textFieldError("aaaaa", { label: "Nombre", min: 2 })).toMatch(/repetir/);
    expect(textFieldError("Taller TechFix", { label: "Nombre", min: 2 })).toBe("");
    expect(isNonsensicalText("ThinkPad T14 Gen 3 - no enciende" )).toBe(false);
  });

  it("restringe la escritura numérica a dígitos y un punto decimal", () => {
    expect(digitsInput("12ab-34.5", 5)).toBe("12345");
    expect(decimalInput("12ab.3.456", { maxFractionDigits: 2 })).toBe("12.34");
    expect(decimalInput("-10,5")).toBe("10.5");
    expect(decimalInput("00012.50")).toBe("12.50");
    expect(decimalInput(".")).toBe("0.");
  });

  it("acepta importes decimales con hasta dos posiciones y rechaza formatos inválidos", () => {
    expect(decimalFieldError("125", { min: 0 })).toBe("");
    expect(decimalFieldError("125.50", { min: 0 })).toBe("");
    expect(decimalFieldError("01.20", { min: 0 })).toBe("");
    for (const value of ["", "-1", "1,200.00", "1.234", "12abc", ".20", "1."]) {
      expect(decimalFieldError(value, { min: 0 })).not.toBe("");
    }
    expect(decimalFieldError("0", { min: 0.01 })).toMatch(/al menos/);
    expect(decimalFieldError("10", { min: 0, max: 5 })).toBe("El m\u00e1ximo permitido es 5.");
    expect(decimalFieldError("", { required: false })).toBe("");
  });

  it("acepta cantidades enteras dentro del rango y rechaza fracciones", () => {
    expect(integerFieldError("1", { min: 1, max: 1000 })).toBe("");
    expect(integerFieldError("1000", { min: 1, max: 1000 })).toBe("");
    for (const value of ["", "0", "1.5", "-2", "abc", "1001"]) {
      expect(integerFieldError(value, { min: 1, max: 1000 })).not.toBe("");
    }
  });

  it("valida que el RUC tenga exactamente once dígitos", () => {
    expect(isValidRuc("20123456789")).toBe(true);
    for (const value of ["", "123", "2012345678a", "201234567890", "11111111111"]) expect(isValidRuc(value)).toBe(false);
  });
});
