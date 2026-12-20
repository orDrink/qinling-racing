import {build} from 'esbuild'
const code=(await build({entryPoints:['tools/sim.js'],bundle:true,loader:{'.bin':'binary'},platform:'node',write:false})).outputFiles[0].text
new Function(code)()
