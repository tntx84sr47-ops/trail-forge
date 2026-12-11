import validator from "gltf-validator"; // dev tool only: `npm i gltf-validator` in a temp dir (Apache-2.0), not a repo dependency
import fs from 'node:fs';
const bytes = new Uint8Array(fs.readFileSync(process.argv[2]));
const r = await validator.validateBytes(bytes, { uri: process.argv[2] });
console.log(JSON.stringify({ errors: r.issues.numErrors, warnings: r.issues.numWarnings, infos: r.issues.numInfos, hints: r.issues.numHints, generator: r.info.generator, version: r.info.version, drawCalls: r.info.drawCallCount, tris: r.info.totalTriangleCount, vertices: r.info.totalVertexCount, animations: r.info.animationCount, messages: r.issues.messages.slice(0, 6).map(m => m.code + ': ' + m.message) }, null, 1));
