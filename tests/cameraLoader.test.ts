import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadCameraFromEnv } from "../src/config/CameraLoader";

const original = { ...process.env };

beforeEach(() => {
  process.env.CAMERA_ID = "cam1";
  process.env.CAMERA_NAME = "Patio";
  process.env.CAMERA_RTSP_URL = "rtsp://example.local:554/stream";
  delete process.env.CAMERA_UUID;
  delete process.env.CAMERA_SNAPSHOT_URL;
  delete process.env.SNAPSHOT_ALLOW_INSECURE_TLS;
});

afterEach(() => {
  process.env = { ...original };
});

describe("loadCameraFromEnv", () => {
  it("derives a stable uuid from CAMERA_ID across loads", () => {
    const a = loadCameraFromEnv();
    const b = loadCameraFromEnv();

    expect(a.deviceUuid).toBe(b.deviceUuid);
  });

  it("honours CAMERA_UUID when set", () => {
    process.env.CAMERA_UUID = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

    expect(loadCameraFromEnv().deviceUuid).toBe(
      "6ba7b810-9dad-11d1-80b4-00c04fd430c8"
    );
  });

  it("loads a plain HTTP snapshot URL", () => {
    process.env.CAMERA_SNAPSHOT_URL = "http://camera.local/snapshot.jpg";

    expect(loadCameraFromEnv().snapshotUrl).toBe(
      "http://camera.local/snapshot.jpg"
    );
  });

  it("loads an HTTPS snapshot URL with insecure TLS opt-in", () => {
    process.env.CAMERA_SNAPSHOT_URL = "https://camera.local/snapshot.jpg";
    process.env.SNAPSHOT_ALLOW_INSECURE_TLS = "true";

    const camera = loadCameraFromEnv();
    expect(camera.snapshotUrl).toBe("https://camera.local/snapshot.jpg");
    expect(camera.snapshotAllowInsecureTls).toBe(true);
  });

  it("keeps snapshot support optional", () => {
    expect(loadCameraFromEnv().snapshotUrl).toBeUndefined();
    expect(loadCameraFromEnv().snapshotAllowInsecureTls).toBe(false);
  });

  it("rejects unsupported snapshot URL protocols", () => {
    process.env.CAMERA_SNAPSHOT_URL = "ftp://camera.local/snapshot.jpg";

    expect(() => loadCameraFromEnv()).toThrow(
      "CAMERA_SNAPSHOT_URL must use http:// or https://"
    );
  });

  it("rejects invalid insecure TLS values", () => {
    process.env.SNAPSHOT_ALLOW_INSECURE_TLS = "yes";

    expect(() => loadCameraFromEnv()).toThrow(
      'SNAPSHOT_ALLOW_INSECURE_TLS must be "true" or "false"'
    );
  });
});
