import JSZip from 'jszip';
import type { SolidMesh } from './mesh';

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
</Types>`;

const RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rel0" Target="3D/3dmodel.model" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Serialize a colored solid mesh to a 3MF (zip) Blob containing one printable object. */
export function buildThreeMF(mesh: SolidMesh, objectName: string): Promise<Blob> {
  // de-duplicate colors into a base materials palette so triangles can reference them by index
  const palette: string[] = [];
  const colorIndex = new Map<string, number>();
  for (const tri of mesh.triangles) {
    if (!colorIndex.has(tri.colorHex)) {
      colorIndex.set(tri.colorHex, palette.length);
      palette.push(tri.colorHex);
    }
  }

  const materialsXml = palette
    .map((hex, i) => `      <base name="color${i}" displaycolor="${hex.toUpperCase()}FF"/>`)
    .join('\n');

  const verticesXml = mesh.vertices
    .map((v) => `        <vertex x="${v.x.toFixed(4)}" y="${v.y.toFixed(4)}" z="${v.z.toFixed(4)}"/>`)
    .join('\n');

  const trianglesXml = mesh.triangles
    .map((t) => {
      const materialIndex = colorIndex.get(t.colorHex) ?? 0;
      return `        <triangle v1="${t.v[0]}" v2="${t.v[1]}" v3="${t.v[2]}" pid="1" p1="${materialIndex}" p2="${materialIndex}" p3="${materialIndex}"/>`;
    })
    .join('\n');

  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model version="2" unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/06">
  <resources>
    <basematerials id="1">
${materialsXml}
    </basematerials>
    <object id="2" name="${escapeXml(objectName)}" type="model">
      <mesh>
        <vertices>
${verticesXml}
        </vertices>
        <triangles>
${trianglesXml}
        </triangles>
      </mesh>
    </object>
  </resources>
  <build>
    <item objectid="2"/>
  </build>
</model>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', CONTENT_TYPES);
  zip.folder('_rels')!.file('.rels', RELS);
  zip.folder('3D')!.file('3dmodel.model', model);

  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.ms-package.3dmanufacturing-3dmodel' });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
