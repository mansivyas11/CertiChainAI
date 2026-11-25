import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

function createTestRouter(path: string) {
  const queryClient = new QueryClient();
  return createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}

describe("App routing", () => {
  it("matches the index route", () => {
    const router = createTestRouter("/");
    const routeIds = router.matchRoutes("/").map((match) => match.routeId);

    expect(routeIds).toContain("/");
  });

  it("does not resolve an unknown path to the index route", () => {
    const router = createTestRouter("/this-route-does-not-exist");
    const routeIds = router.matchRoutes("/this-route-does-not-exist").map((match) => match.routeId);

    expect(routeIds).not.toContain("/");
  });
});
