import { describe, expect, it } from "vitest";
import { submittedProjectCity, quoteTemplateVariables } from "../../supabase/functions/_shared/quoteRequestCity";

describe("WhatsApp quote-request city", () => {
  it("carries the visitor's submitted city, not the dialing-code country", () => {
    expect(submittedProjectCity("Product: Angelo M/R Dining Table\nProject location: Johor Bahru\nPhone: +60 137881188"))
      .toBe("Johor Bahru");
  });
  it("supports the city-labelled field and preserves submitted spelling", () => {
    expect(submittedProjectCity("  Project Location (City):  Saint-Étienne\r\nPhone: +33 123456789"))
      .toBe("Saint-Étienne");
  });
  it("does not capture the next field when the city is blank", () => {
    expect(submittedProjectCity("Project location: \nPhone: +60 137881188")).toBe("Not provided");
  });
  it("never invents a city from a phone number or unrelated prose", () => {
    expect(submittedProjectCity("Phone: +60 137881188\nPlease quote this table.")).toBe("Not provided");
  });
  it("passes the city only to the six-field replacement template", () => {
    const vars = { "1": "Private client", "2": "Table", "3": "Marble", "4": "client@example.com", "5": "+60123456789", "6": "Johor Bahru" };
    expect(quoteTemplateVariables(vars, true)).toEqual(vars);
    expect(quoteTemplateVariables(vars, false)).toEqual({ "1": "Private client", "2": "Table", "3": "Marble", "4": "client@example.com", "5": "+60123456789" });
  });
});