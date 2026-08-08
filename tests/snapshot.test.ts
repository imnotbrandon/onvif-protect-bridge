import http from "node:http";
import { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { Hono } from "hono";
import { Camera } from "../src/domain/Camera";
import { SnapshotController } from "../src/controllers/SnapshotController";
import { createSnapshotRoutes } from "../src/routes/snapshot.routes";
import { getSnapshotUri, getSnapshotUnavailableFault } from "../src/services/media/getSnapshotUri";
import { getServiceCapabilities } from "../src/services/media/getServiceCapabilities";

const servers: http.Server[] = [];

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) => new Promise<void>((resolve) => server.close(() => resolve()))
    )
  );
});

async function upstream(handler: http.RequestListener): Promise<string> {
  const server = http.createServer(handler);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}/snapshot.jpg`;
}

function camera(snapshotUrl?: string): Camera {
  return new Camera({
    id: "cam1",
    name: "Patio",
    port: 8080,
    rtspUrl: "rtsp://camera.local/stream",
    snapshotUrl,
  });
}

describe("snapshot support", () => {
  it("advertises a stable plain HTTP URI and ONVIF lifetime fields", () => {
    const xml = getSnapshotUri(
      [camera("http://camera.local/image.jpg")],
      "profile_cam1",
      "192.168.1.101",
      8080
    );

    expect(xml).toContain(
      "<Uri>http://192.168.1.101:8080/snapshot/profile_cam1.jpg</Uri>"
    );
    expect(xml).toContain("<InvalidAfterConnect>false</InvalidAfterConnect>");
    expect(xml).toContain("<InvalidAfterReboot>false</InvalidAfterReboot>");
    expect(xml).toContain("<Timeout>PT0S</Timeout>");
  });

  it("reports snapshot capability accurately", () => {
    expect(getServiceCapabilities(true)).toContain('SnapshotUri="true"');
    expect(getServiceCapabilities(false)).toContain('SnapshotUri="false"');
    expect(getSnapshotUnavailableFault()).toContain("Snapshot URI is not configured");
  });

  it("proxies a fresh plain HTTP JPEG on every request", async () => {
    let requests = 0;
    const source = await upstream((_request, response) => {
      requests += 1;
      response.writeHead(200, { "Content-Type": "image/jpeg" });
      response.end(Buffer.from([0xff, 0xd8, requests, 0xff, 0xd9]));
    });
    const app = new Hono();
    app.route("/snapshot", createSnapshotRoutes(new SnapshotController([camera(source)])));

    const first = await app.request("/snapshot/profile_cam1.jpg");
    const second = await app.request("/snapshot/profile_cam1.jpg");

    expect(first.status).toBe(200);
    expect(first.headers.get("content-type")).toContain("image/jpeg");
    expect(first.headers.get("cache-control")).toBe("no-store");
    expect(new Uint8Array(await first.arrayBuffer())[2]).toBe(1);
    expect(new Uint8Array(await second.arrayBuffer())[2]).toBe(2);
    expect(requests).toBe(2);
  });

  it("converts URL credentials into basic authentication", async () => {
    let authorization: string | undefined;
    const source = await upstream((request, response) => {
      authorization = request.headers.authorization;
      response.end(Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    });
    const authenticated = source.replace("http://", "http://user:pass@");
    const app = new Hono();
    app.route("/snapshot", createSnapshotRoutes(new SnapshotController([camera(authenticated)])));

    expect((await app.request("/snapshot/profile_cam1.jpg")).status).toBe(200);
    expect(authorization).toBe(`Basic ${Buffer.from("user:pass").toString("base64")}`);
  });

  it("returns 404 for unknown profiles and 502 for upstream failures", async () => {
    const source = await upstream((_request, response) => response.writeHead(503).end());
    const app = new Hono();
    app.route("/snapshot", createSnapshotRoutes(new SnapshotController([camera(source)])));

    expect((await app.request("/snapshot/profile_unknown.jpg")).status).toBe(404);
    expect((await app.request("/snapshot/profile_cam1.jpg")).status).toBe(502);
  });
});
