import http from "node:http";
import https from "node:https";

const SNAPSHOT_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 5;

export class SnapshotFetchError extends Error {}

export function fetchSnapshot(
  source: string,
  allowInsecureTls: boolean,
  redirectsRemaining = MAX_REDIRECTS,
  inheritedAuthorization?: string
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const url = new URL(source);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      reject(new SnapshotFetchError("Snapshot redirect must use HTTP or HTTPS"));
      return;
    }
    const authorization = url.username
      ? `Basic ${Buffer.from(`${decodeURIComponent(url.username)}:${decodeURIComponent(url.password)}`).toString("base64")}`
      : inheritedAuthorization;
    url.username = "";
    url.password = "";

    const transport = url.protocol === "https:" ? https : http;
    const request = transport.get(
      url,
      {
        headers: authorization ? { Authorization: authorization } : undefined,
        agent:
          url.protocol === "https:" && allowInsecureTls
            ? new https.Agent({ rejectUnauthorized: false })
            : undefined,
      },
      (response) => {
        const status = response.statusCode ?? 0;
        const location = response.headers.location;

        if (status >= 300 && status < 400 && location) {
          response.resume();
          if (redirectsRemaining === 0) {
            reject(new SnapshotFetchError("Snapshot endpoint redirected too many times"));
            return;
          }
          const redirectedUrl = new URL(location, url).toString();
          const redirectAuthorization = new URL(redirectedUrl).origin === url.origin
            ? authorization
            : undefined;
          fetchSnapshot(
            redirectedUrl,
            allowInsecureTls,
            redirectsRemaining - 1,
            redirectAuthorization
          ).then(resolve, reject);
          return;
        }

        if (status < 200 || status >= 300) {
          response.resume();
          reject(new SnapshotFetchError(`Snapshot endpoint returned HTTP ${status}`));
          return;
        }

        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () => resolve(Buffer.concat(chunks)));
        response.on("error", (error) => reject(new SnapshotFetchError(error.message)));
      }
    );

    request.setTimeout(SNAPSHOT_TIMEOUT_MS, () => {
      request.destroy(new SnapshotFetchError("Snapshot endpoint timed out"));
    });
    request.on("error", (error) => {
      reject(
        error instanceof SnapshotFetchError
          ? error
          : new SnapshotFetchError(error.message)
      );
    });
  });
}
