import { expect, test } from "vitest";
import { dynamic, generateStaticParams, revalidate } from "./page";

// The page is cached on first visit, but the Redis client fetches with no-store. Unless the
// route is force-static, Next throws DYNAMIC_SERVER_USAGE and every archive page is a 500.
test("the archive page may read Redis while it renders into the cache", async () => {
  expect(await generateStaticParams()).toEqual([]);
  expect(revalidate).toBe(3600);
  expect(dynamic).toBe("force-static");
});
