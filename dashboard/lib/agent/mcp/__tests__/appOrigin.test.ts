import { expect, test } from "vitest";
import { appOrigin, leadUrl } from "../define";

test("odkazy z asistenta vedou na moje.begina.cz", () => {
  expect(leadUrl("https://gpt-pilot.begina.cz", "x")).toBe("https://moje.begina.cz/rizeni-firmy/obchod/leady/x");
  expect(appOrigin("https://moje.begina.cz")).toBe("https://moje.begina.cz");
  expect(appOrigin("http://localhost:3000")).toBe("http://localhost:3000");
});
