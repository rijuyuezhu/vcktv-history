import assert from "node:assert/strict";
import { test } from "node:test";

test("navigation revalidates JSON and uses deployment-versioned assets", async () => {
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; }
    append(child) { this.children.push(child); }
    replaceChildren(...children) { this.children = children; }
    setAttribute() {}
    querySelector() { return null; }
  }
  const app = new Element("main");
  const listeners = {};
  globalThis.document = {
    getElementById: () => app,
    createElement: (tag) => new Element(tag),
  };
  globalThis.window = {
    addEventListener: (event, callback) => { listeners[event] = callback; },
    scrollTo() {},
  };
  globalThis.location = { hash: "#/event/example" };
  const event = { id: "example", name: "Example" };
  const calls = [];
  let playlists = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: new URL(url), options });
    return {
      ok: true,
      json: async () => url.includes("/data/events.json")
        ? { events: [event] }
        : { event, songs: [], playlists: [...playlists] },
    };
  };
  await import("../app.js?v=test-release");
  const elements = (root) => [root, ...root.children.flatMap(elements)];
  await listeners.hashchange();
  assert.equal(elements(app).some((el) => el.className === "playlist-link"), false);
  playlists = [{ platform: "bilibili", label: "B站收藏夹", url: "https://example.com" }];
  calls.length = 0;
  await listeners.hashchange();
  assert.equal(calls.length, 2);
  for (const { url, options } of calls) {
    assert.equal(url.searchParams.get("v"), "test-release");
    assert.equal(options.cache, "no-cache");
  }
  assert.ok(elements(app).some((el) => el.className === "playlist-link" && el.href === playlists[0].url));
  const img = elements(app).find((el) => el.tag === "img");
  assert.ok(img.src.endsWith("/icons/bilibili.svg?v=test-release"));
});
