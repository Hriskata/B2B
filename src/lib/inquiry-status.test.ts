import { describe, expect, it } from "vitest";
import {
  allowedNextStatuses,
  canMoveInquiry,
  isAdminSettableStatus,
  isInquiryStatus,
  statusSendsMail,
} from "./inquiry-status";

describe("inquiry status moves", () => {
  it("from received any of the three buttons works; from confirmed only sent and rejected", () => {
    expect(allowedNextStatuses("received")).toEqual(["confirmed", "sent", "rejected"]);
    expect(allowedNextStatuses("confirmed")).toEqual(["sent", "rejected"]);
  });

  it("sent and rejected are final", () => {
    for (const from of ["sent", "rejected"] as const) {
      expect(allowedNextStatuses(from)).toEqual([]);
      expect(canMoveInquiry(from, "confirmed")).toBe(false);
      expect(canMoveInquiry(from, "sent")).toBe(false);
      expect(canMoveInquiry(from, "rejected")).toBe(false);
    }
  });

  it("confirming twice is not a move", () => {
    expect(canMoveInquiry("confirmed", "confirmed")).toBe(false);
  });

  it("only sent and rejected email the customer", () => {
    expect(statusSendsMail("sent")).toBe(true);
    expect(statusSendsMail("rejected")).toBe(true);
    expect(statusSendsMail("confirmed")).toBe(false);
    expect(statusSendsMail("received")).toBe(false);
  });

  it("an admin can never set received, and unknown values are refused", () => {
    expect(isAdminSettableStatus("received")).toBe(false);
    expect(isAdminSettableStatus("done")).toBe(false);
    expect(isInquiryStatus("received")).toBe(true);
    expect(isInquiryStatus("done")).toBe(false);
  });
});
