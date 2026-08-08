import { Hono } from "hono";
import type { SnapshotController } from "../controllers/SnapshotController";

export function createSnapshotRoutes(controller: SnapshotController): Hono {
  const router = new Hono();
  router.get("/:filename", (c) => controller.get(c));
  return router;
}
