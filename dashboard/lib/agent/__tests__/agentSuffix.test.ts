import { describe, expect, it } from "vitest";
import { agentSuffixForRedirect, agentSuffixOf, stripAgentSuffix } from "../oauthStore";

describe("přípona asistenta (Lucie 11. 12. 2026)", () => {
  it("claude.ai = Claude, chatgpt.com = ChatGPT", () => {
    expect(agentSuffixForRedirect("https://claude.ai/api/mcp/auth_callback")).toBe(" (přes Claude)");
    expect(agentSuffixForRedirect("https://chatgpt.com/connector_platform_oauth_redirect")).toBe(" (přes ChatGPT)");
    expect(agentSuffixForRedirect(null)).toBe(" (přes ChatGPT)");
  });
  it("odstranění a rozpoznání přípony", () => {
    expect(stripAgentSuffix("Jaroslav Viner (přes Claude)")).toBe("Jaroslav Viner");
    expect(stripAgentSuffix("Jaroslav Viner (přes ChatGPT)")).toBe("Jaroslav Viner");
    expect(agentSuffixOf("Lucie (přes Claude)")).toBe(" (přes Claude)");
    expect(agentSuffixOf(null)).toBe(" (přes ChatGPT)");
  });
});
