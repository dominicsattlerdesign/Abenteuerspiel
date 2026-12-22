import { defineConfig } from 'vite';
import { WebIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

/**
 * Beim Bauen (npm run build) alle 3D-Modelle (.glb) mit Meshopt komprimieren – kürzere Ladezeit,
 * vor allem auf Handys. Die Originale in /assets bleiben unverändert (Blender liest sie für die Icons).
 * Das Spiel entpackt sie beim Laden (src/systems/Models.js → MeshoptDecoder).
 * „Filter“-Verfahren: Positionen bleiben genau, Normalen/Drehungen werden kompakt gespeichert.
 */
function compressModels() {
  return {
    name: 'compress-glb',
    apply: 'build',
    async generateBundle(_, bundle) {
      await MeshoptEncoder.ready; await MeshoptDecoder.ready;
      const io = new WebIO().registerExtensions(ALL_EXTENSIONS)
        .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
      let before = 0, after = 0;
      for (const f of Object.values(bundle)) {
        if (f.type !== 'asset' || !f.fileName.endsWith('.glb')) continue;
        const src = new Uint8Array(f.source);
        const doc = await io.readBinary(src);
        if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) continue;
        doc.createExtension(EXTMeshoptCompression).setRequired(true)
          .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
        const out = await io.writeBinary(doc);
        before += src.byteLength; after += out.byteLength;
        f.source = out;
      }
      if (before) console.log(`\n3D-Modelle komprimiert: ${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB`);
    },
  };
}

export default defineConfig({
  plugins: [compressModels()],
});
