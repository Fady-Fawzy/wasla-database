import { Router } from "express";
import { z } from "zod";
import type { Database } from "../../config/database.js";
import type { AppEnv } from "../../config/env.js";
import { requireAuth } from "../../middleware/authenticate.js";
import { validateRequest } from "../../middleware/validate.js";
import { sendJsonWithEtag } from "../../shared/http/etag.js";
import { loadRoleWorkspace } from "./workspace.service.js";

const workspaceQuery = z.object({
  includeMaterials: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v !== "false"),
});

/**
 * Single-round-trip workspace bootstrapper (`GET /api/v1/workspace`): authenticates once,
 * fetches all permitted collections for the signed-in role in parallel, and answers `304`
 * when the payload matches the client's `If-None-Match` ETag.
 */
export function createWorkspaceRouter({ env, getDb }: { env: AppEnv; getDb: () => Database }): Router {
  const router = Router();
  router.use(requireAuth(getDb));

  router.get("/", validateRequest({ query: workspaceQuery }), async (req, res, next) => {
    try {
      const { includeMaterials } = res.locals.validated!.query as z.output<typeof workspaceQuery>;
      const payload = await loadRoleWorkspace(getDb(), env, res.locals.auth!, { includeMaterials });
      sendJsonWithEtag(req, res, payload, "private, no-cache");
    } catch (error) {
      next(error);
    }
  });

  return router;
}
