import { envelope } from "../../utils/envelope";
import { Camera } from "../../domain/Camera";

export function getSnapshotUri(
  cameras: Camera[],
  profileToken: string,
  host: string,
  onvifPort: number
): string {
  const camera =
    cameras.find((c) => c.profileToken === profileToken) ?? cameras[0];
  const snapshotUri = `http://${host}:${onvifPort}/snapshot/${encodeURIComponent(camera.profileToken)}.jpg`;

  return envelope(`
<GetSnapshotUriResponse xmlns="http://www.onvif.org/ver10/media/wsdl">
  <MediaUri>
    <Uri>${snapshotUri}</Uri>
    <InvalidAfterConnect>false</InvalidAfterConnect>
    <InvalidAfterReboot>false</InvalidAfterReboot>
    <Timeout>PT0S</Timeout>
  </MediaUri>
</GetSnapshotUriResponse>`);
}

export function getSnapshotUnavailableFault(): string {
  return envelope(`
<s:Fault>
  <s:Code>
    <s:Value>s:Receiver</s:Value>
    <s:Subcode><s:Value xmlns:ter="http://www.onvif.org/ver10/error">ter:ActionNotSupported</s:Value></s:Subcode>
  </s:Code>
  <s:Reason><s:Text xml:lang="en">Snapshot URI is not configured</s:Text></s:Reason>
</s:Fault>`);
}
