import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Field } from "../../src/shared/ui/ui.jsx";

describe("Field con error de validación", () => {
  it("muestra el error debajo del control", () => {
    render(<Field label="Correo" htmlFor="email" error="Ingresa un correo válido."><input id="email" /></Field>);
    const input = screen.getByLabelText("Correo");
    const error = screen.getByRole("alert");
    expect(error).toHaveTextContent("Ingresa un correo válido.");
    expect(error).toHaveAttribute("id", "email-error");
  });
});
