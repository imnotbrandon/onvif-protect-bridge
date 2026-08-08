import { Camera } from "../domain/Camera";

function requireEnv(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

export function loadCameraFromEnv(): Camera {
  const insecureTls = process.env.SNAPSHOT_ALLOW_INSECURE_TLS;
  if (insecureTls && insecureTls !== "true" && insecureTls !== "false") {
    throw new Error('SNAPSHOT_ALLOW_INSECURE_TLS must be "true" or "false"');
  }

  return new Camera({
    id: requireEnv("CAMERA_ID"),
    name: requireEnv("CAMERA_NAME"),
    rtspUrl: requireEnv("CAMERA_RTSP_URL"),
    port: parseInt(process.env.CAMERA_PORT ?? "8080"),
    uuid: process.env.CAMERA_UUID,
    snapshotUrl: process.env.CAMERA_SNAPSHOT_URL,
    snapshotAllowInsecureTls: insecureTls === "true",
  });
}
