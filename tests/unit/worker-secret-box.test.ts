import { describe, expect, test } from "vitest";
import { seal, unseal } from "../../worker/security/secret-box";

const key = new Uint8Array(32).fill(1);

describe("locked logins", () => {
  const sealed = seal(key, "student-a:lms", "pässword");

  test("opens with the same key and place, and hides the text", () => {
    expect(unseal(key, "student-a:lms", sealed)).toBe("pässword");
    expect(Buffer.from(sealed.slice(3), "base64").toString("utf8")).not.toContain("ssword");
  });

  test("refuses another key, another student's row and a changed row", () => {
    expect(() => unseal(new Uint8Array(32).fill(2), "student-a:lms", sealed)).toThrow();
    expect(() => unseal(key, "student-b:lms", sealed)).toThrow();
    const bytes = Buffer.from(sealed.slice(3), "base64");
    bytes[bytes.length - 1] ^= 1;
    expect(() => unseal(key, "student-a:lms", `v1.${bytes.toString("base64")}`)).toThrow();
  });
});
