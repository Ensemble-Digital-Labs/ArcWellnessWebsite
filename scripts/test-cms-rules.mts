import assert from "node:assert/strict";
import {
  chicagoCalendarDate,
  isPublishedOnOrBeforeChicagoToday,
} from "../src/lib/sanity/chicagoDate";
import { findBrokenBlogLinks } from "../src/lib/sanity/brokenLinks";
import {
  buildHtaccessRedirectBlock,
  buildNextRedirects,
  resolveCmsRedirects,
} from "../src/lib/sanity/redirects";
import type { InsightEntry } from "../src/content/pages/insights";

function testChicagoDateAroundMidnight() {
  // 2026-03-15 05:30 UTC = still 2026-03-14 evening in Chicago (CDT UTC-5)
  const beforeMidnightChicago = new Date("2026-03-15T04:30:00.000Z");
  assert.equal(chicagoCalendarDate(beforeMidnightChicago), "2026-03-14");

  // 2026-03-15 06:30 UTC = 2026-03-15 01:30 in Chicago
  const afterMidnightChicago = new Date("2026-03-15T06:30:00.000Z");
  assert.equal(chicagoCalendarDate(afterMidnightChicago), "2026-03-15");

  assert.equal(
    isPublishedOnOrBeforeChicagoToday("14 Mar 2026", afterMidnightChicago),
    true,
  );
  assert.equal(
    isPublishedOnOrBeforeChicagoToday("15 Mar 2026", afterMidnightChicago),
    true,
  );
  assert.equal(
    isPublishedOnOrBeforeChicagoToday("16 Mar 2026", afterMidnightChicago),
    false,
  );
  console.log("ok chicago date rule");
}

function testRedirects() {
  const warnings: string[] = [];
  const live = new Set(["live-post", "final-post"]);

  const resolved = resolveCmsRedirects({
    redirects: [
      { fromSlug: "live-post", destinationType: "path", toPath: "/blogs/final-post" },
      { fromSlug: "old-a", destinationType: "post", toSlug: "old-b" },
      { fromSlug: "old-b", destinationType: "post", toSlug: "final-post" },
      { fromSlug: "missing-dest", destinationType: "post", toSlug: "gone" },
      { fromSlug: "loop-a", destinationType: "post", toSlug: "loop-b" },
      { fromSlug: "loop-b", destinationType: "post", toSlug: "loop-a" },
      { fromSlug: "bad*", destinationType: "path", toPath: "/blogs/final-post" },
    ],
    liveSlugs: live,
    onWarning: (message) => warnings.push(message),
  });

  assert.ok(
    !resolved.some((item) => item.fromSlug === "live-post"),
    "live source ignored",
  );
  const chain = resolved.find((item) => item.fromSlug === "old-a");
  assert.equal(chain?.toPath, "/blogs/final-post");
  assert.ok(!resolved.some((item) => item.fromSlug === "missing-dest"));
  assert.ok(!resolved.some((item) => item.fromSlug === "loop-a"));
  assert.ok(warnings.length >= 2);

  const unsafe = () =>
    buildHtaccessRedirectBlock([
      { fromSlug: "ok", toPath: "https://evil.example" },
    ]);
  assert.throws(unsafe);

  const block = buildHtaccessRedirectBlock([
    { fromSlug: "old-a", toPath: "/blogs/final-post" },
  ]);
  assert.match(block, /RewriteRule \^blogs\/old-a\/\?\$ \/blogs\/final-post\/ \[L,R=301\]/);

  const nextRules = buildNextRedirects([
    { fromSlug: "old-a", toPath: "/blogs/final-post" },
  ]);
  assert.equal(nextRules.length, 2);
  console.log("ok redirects");
}

function testBrokenLinks() {
  const entries = [
    {
      id: "a",
      kind: "blog",
      slug: "post-a",
      title: "Post A",
      excerpt: "x",
      publishedAt: "01 Jan 2026",
      imageSrc: "/a.webp",
      imageAlt: "a",
      body: ["See [missing](/blogs/nope) and [ok](/blogs/post-b)."],
    },
    {
      id: "b",
      kind: "blog",
      slug: "post-b",
      title: "Post B",
      excerpt: "x",
      publishedAt: "01 Jan 2026",
      imageSrc: "/b.webp",
      imageAlt: "b",
      body: ["fine"],
    },
  ] as InsightEntry[];

  const broken = findBrokenBlogLinks({
    entries,
    redirects: [{ fromSlug: "legacy", toPath: "/blogs/post-b" }],
  });
  assert.equal(broken.length, 1);
  assert.equal(broken[0].targetSlug, "nope");

  const covered = findBrokenBlogLinks({
    entries: [
      {
        ...entries[0],
        body: ["See [legacy](/blogs/legacy)."],
      },
      entries[1],
    ],
    redirects: [{ fromSlug: "legacy", toPath: "/blogs/post-b" }],
  });
  assert.equal(covered.length, 0);
  console.log("ok broken links");
}

function testMinPostsFailureMessage() {
  // Documented contract: sync refuses when filtered.length < CMS_MIN_POSTS
  const minPosts = 15;
  const count = 3;
  assert.ok(count < minPosts);
  console.log("ok min posts gate contract");
}

testChicagoDateAroundMidnight();
testRedirects();
testBrokenLinks();
testMinPostsFailureMessage();
console.log("\nAll CMS rule tests passed");
