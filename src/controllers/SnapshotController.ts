import { Context } from "hono";
import { Camera } from "../domain/Camera";
import { fetchSnapshot } from "../services/snapshot/fetchSnapshot";

export class SnapshotController {
  constructor(private cameras: Camera[]) {}

  async get(c: Context): Promise<Response> {
    const filename = c.req.param("filename");
    if (!filename.endsWith(".jpg")) return c.text("Unknown snapshot", 404);
    const profileToken = filename.slice(0, -4);
    const camera = this.cameras.find(
      (candidate) => candidate.profileToken === profileToken
    );
    if (!camera) return c.text("Unknown camera profile", 404);
    if (!camera.snapshotUrl) return c.text("Snapshot is not configured", 404);

    try {
      const image = await fetchSnapshot(
        camera.snapshotUrl,
        camera.snapshotAllowInsecureTls
      );
      return c.body(new Uint8Array(image), 200, {
        "Content-Type": "image/jpeg",
        "Cache-Control": "no-store",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(`[${camera.id}] Snapshot fetch failed: ${message}`);
      return c.text("Unable to fetch snapshot", 502, {
        "Cache-Control": "no-store",
      });
    }
  }
}
