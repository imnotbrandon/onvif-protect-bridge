import { envelope } from "../../utils/envelope";

export function getServiceCapabilities(snapshotUri: boolean): string {
  return envelope(`
<GetServiceCapabilitiesResponse xmlns="http://www.onvif.org/ver10/media/wsdl">
  <Capabilities SnapshotUri="${snapshotUri}" />
</GetServiceCapabilitiesResponse>`);
}
