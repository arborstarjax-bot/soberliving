import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { generateIntakePdf } from "./generate-pdf";

const baseFormData = {
  first_name: "Test",
  last_name: "Resident",
  date_of_birth: "1990-01-01",
  phone: "555-0100",
  email: "resident@example.com",
};

async function pageCount(pdfBase64: string) {
  const pdf = await PDFDocument.load(Buffer.from(pdfBase64, "base64"));
  return pdf.getPageCount();
}

describe("generateIntakePdf configuration", () => {
  it("omits optional application sections and standard forms", async () => {
    const fullPacket = await generateIntakePdf(
      baseFormData,
      {},
      null,
      "Test Facility"
    );
    const minimalPacket = await generateIntakePdf(
      baseFormData,
      {},
      null,
      "Test Facility",
      {
        sections: {
          vehicle: false,
          recovery_info: false,
          employment: false,
          emergency_contacts: false,
          background_check: false,
        },
        standardForms: {
          house_rules: false,
          good_neighbor: false,
          confidentiality: false,
          discharge: false,
          release_of_information: false,
          document_receipt: false,
        },
      }
    );

    expect(await pageCount(minimalPacket)).toBeLessThan(
      await pageCount(fullPacket)
    );
  });
});
