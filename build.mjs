import {build} from 'esbuild'
import fs from 'node:fs'
const read=f=>fs.readFileSync(f,'utf8')
const isTest=process.argv.includes('--test')
const repo=process.env.QINLING_REPO||JSON.parse(read('release.json')).repository
const js=(await build({entryPoints:[isTest?'tools/scene.js':'src/main.js'],define:{__REPO__:JSON.stringify(repo)},bundle:true,minify:true,write:false,legalComments:'none',loader:{'.bin':'binary'},target:'es2021'})).outputFiles[0].text
const font=(weight,style)=>'data:font/woff2;base64,'+fs.readFileSync('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-'+weight+'-'+style+'.woff2').toString('base64')
let html=isTest?'<meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas id="screen"></canvas>':read('src/shell.html').replace('/*STYLE*/',()=>read('src/style.css').replace('$digits',font(700,'italic')).replace('$text',font(600,'normal'))).replace('<!--BRUSH-->',()=>read('src/data/title.svg'))
if(!isTest)html=html.replace('</style>',()=>read('src/social.css')+'</style>')
const licenses=['node_modules/three/LICENSE','node_modules/@fontsource/barlow-condensed/LICENSE','reference/Ma-OFL.txt'].map(read).join('\n')
html+='<script>'+js.replaceAll('</script','<\\/script')+'</script>\n<!--\n'+licenses+'\n-->'
fs.writeFileSync(isTest?'tools/scene.html':'index.html',html)
