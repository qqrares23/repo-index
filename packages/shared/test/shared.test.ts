import { describe, expect, it } from "vitest";
import {
  activitySentence, buildDescription, classifySubcategory, focusFor, guessCategory, parseReadme, parseRepoSlug, tagsFor,
} from "../src";

describe("parseRepoSlug", () => {
  it.each([
    ["owner/name", "owner/name"],
    ["https://github.com/owner/name", "owner/name"],
    ["github.com/owner/name.git", "owner/name"],
    ["https://github.com/owner/name/tree/main/src", "owner/name"],
  ])("%s → %s", (input, out) => expect(parseRepoSlug(input)).toBe(out));
  it("rejects non-repos", () => {
    expect(parseRepoSlug("not a repo")).toBeNull();
    expect(parseRepoSlug("https://gitlab.com/a/b")).toBeNull();
  });
});

describe("taxonomy", () => {
  it("classifies subcategories with ordered rules", () => {
    expect(classifySubcategory("networking", "acme/wg", "WireGuard VPN with a web UI")).toBe("vpn-and-mesh-networks");
    expect(classifySubcategory("security", "acme/x", "Something unrelated")).toBe("offensive-tools-and-exploitation");
    expect(classifySubcategory("frameworks-backend", "laravel/laravel", "PHP web application framework")).toBe("php");
    expect(classifySubcategory("frameworks-backend", "acme/guard", "LLM guardrails toolkit")).toBe("other-backend");
  });

  it("splits frameworks by language, frontend and backend", () => {
    const front = (name: string, summary: string) => classifySubcategory("frameworks-frontend", name, summary);
    const back = (name: string, summary: string) => classifySubcategory("frameworks-backend", name, summary);
    // One subcategory per language on the backend.
    expect(back("django/django", "The Python web framework for perfectionists with deadlines")).toBe("python");
    expect(back("rails/rails", "Ruby on Rails, the full-stack web framework")).toBe("ruby");
    expect(back("gofiber/fiber", "Express-inspired web framework written in Go")).toBe("go");
    expect(back("tokio-rs/axum", "Ergonomic and modular web framework built with Rust")).toBe("rust");
    expect(back("honojs/hono", "Small, ultrafast web framework for any JavaScript runtime")).toBe("node");
    expect(back("payloadcms/payload", "Full-stack Next.js framework and headless CMS with an admin panel")).toBe("node");
    expect(back("spring-projects/spring-boot", "Spring Boot framework for Java services")).toBe("java-kotlin");
    expect(back("phoenixframework/phoenix", "Peace of mind from prototype to production in Elixir")).toBe("elixir");
    // Frontend keeps the ecosystem split, and the ordered rules resolve overlaps.
    expect(front("TanStack/query", "Data fetching for React, Vue and Svelte")).toBe("tanstack");
    expect(front("pmndrs/zustand", "Bear necessities for state management in React")).toBe("state-and-data");
    expect(front("reduxjs/redux", "Predictable state container for JavaScript apps")).toBe("state-and-data");
    expect(front("colinhacks/zod", "TypeScript-first schema validation with static type inference")).toBe("state-and-data");
    expect(front("facebook/react-native", "Build native apps with React")).toBe("mobile-and-desktop");
    expect(front("tauri-apps/tauri", "Build small desktop apps with a web frontend and Rust")).toBe("mobile-and-desktop");
    expect(front("sveltejs/svelte", "Compiler-based web UI framework")).toBe("svelte");
    expect(front("vuejs/core", "Progressive JavaScript framework; Vue component library")).toBe("vue");
    // Tailwind alone is CSS; Tailwind plus React stays with React.
    expect(front("tailwindlabs/tailwindcss", "Utility-first CSS framework")).toBe("css");
    expect(front("magicuidesign/magicui", "Animated UI components for React/Tailwind landing pages")).toBe("react");
    expect(front("acme/thing", "Some unlabelled web widget")).toBe("other-frontend");
  });
  it("guesses a category when none is given", () => {
    expect(guessCategory("acme/rbx", "Roblox Studio plugin")).toBe("game-dev");
    expect(guessCategory("acme/x", "Plain utility")).toBe("developer-tools");
    expect(guessCategory("laravel/framework", "The Laravel framework")).toBe("frameworks-backend");
    expect(guessCategory("vercel/next.js", "The React framework for full-stack web apps")).toBe("frameworks-frontend");
    expect(guessCategory("pallets/flask", "The Python micro framework for building web applications")).toBe("frameworks-backend");
  });
  it("derives tags and focus areas", () => {
    const tags = tagsFor("agent-infrastructure", "acme/srv", "MCP server written in Python");
    expect(tags).toEqual(expect.arrayContaining(["MCP", "Python"]));
    expect(focusFor("agent-infrastructure", "acme/srv", "MCP server", tags)).toContain("mcp");
  });
});

describe("content", () => {
  const md = "# X\n\n[![badge](b.svg)](x)\n\nX is a fast command-line tool that converts Markdown files into clean PDF documents.\n\n## Features\n\n- Converts whole folders at once\n- Custom CSS themes for output\n- Works offline without a browser\n";
  it("parses a README", () => {
    const r = parseReadme(md);
    expect(r.intro).toMatch(/^X is a fast command-line tool/);
    expect(r.highlights).toHaveLength(3);
  });
  it("builds a 2–4 sentence description", () => {
    const { intro, highlights } = parseReadme(md);
    const d = buildDescription({ summary: "Markdown to PDF converter", intro, highlights, tags: ["CLI / terminal"] });
    const sentences = d.split(/(?<=[.!?])\s+/);
    expect(sentences.length).toBeGreaterThanOrEqual(2);
    expect(sentences.length).toBeLessThanOrEqual(4);
    expect(d).toContain("Highlights include");
  });
  it("writes a live activity sentence", () => {
    expect(activitySentence(54321, new Date().toISOString())).toMatch(/most popular.*actively maintained/);
    expect(activitySentence(null, null)).toBe("");
  });
});
