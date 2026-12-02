import { describe, expect, it, vi } from "vitest";
import { getPendingIntakeAckDocumentIds } from "./intake-acknowledgments";

vi.mock("server-only", () => ({}));

function fakeAdmin(
  requiredDocs: { id: string }[],
  acknowledgments: { document_id: string }[]
) {
  return {
    from(table: string) {
      const builder = {
        select: () => builder,
        eq: () => builder,
        in: async () => ({
          data: table === "document_acknowledgments" ? acknowledgments : [],
          error: null,
        }),
        then: (resolve: (value: unknown) => unknown) =>
          resolve({
            data: table === "documents" ? requiredDocs : [],
            error: null,
          }),
      };
      return builder;
    },
  };
}

describe("getPendingIntakeAckDocumentIds", () => {
  it("returns required documents the user has not acknowledged", async () => {
    const admin = fakeAdmin(
      [{ id: "doc-1" }, { id: "doc-2" }],
      [{ document_id: "doc-1" }]
    );
    await expect(
      getPendingIntakeAckDocumentIds(
        "user-1",
        "workspace-1",
        admin as never
      )
    ).resolves.toEqual(["doc-2"]);
  });

  it("returns nothing without a workspace", async () => {
    await expect(
      getPendingIntakeAckDocumentIds("user-1", null, {} as never)
    ).resolves.toEqual([]);
  });
});
