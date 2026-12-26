import {build} from 'esbuild'
import fs from 'node:fs'
import {packMaps} from './tools/pack_maps.mjs'
const android=process.argv.includes('--android')
if(android)fs.mkdirSync('.build/assets',{recursive:true})
const read=f=>fs.readFileSync(f,'utf8')
const isTest=process.argv.includes('--test')
const repo=process.env.QINLING_REPO||JSON.parse(read('release.json')).repository
const js=(await build({entryPoints:[isTest?'tools/scene.js':'src/main.js'],plugins:isTest?[]:[packMaps(android)],define:{__REPO__:JSON.stringify(repo)},bundle:true,minify:true,write:false,legalComments:'none',loader:{'.bin':'binary'},target:'es2021'})).outputFiles[0].text
const font=(weight,style)=>'data:font/woff2;base64,'+fs.readFileSync('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-'+weight+'-'+style+'.woff2').toString('base64')
let html=isTest?'<meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas id="screen"></canvas>':read('src/shell.html').replace('/*STYLE*/',()=>read('src/style.css').replace('$digits',font(700,'italic')).replace('$text',font(600,'normal'))).replace('<!--BRUSH-->',()=>read('src/data/title.svg'))
if(!isTest)html=html.replace('</style>',()=>read('src/social.css')+read('src/atlas.css')+read('src/flow.css')+read('src/graphics.css')+read('src/duo.css')+'</style>')
const licenses=read('node_modules/three/LICENSE').replace(/Copyright[^\n]*/,'Copyright (c) 2023 Arjun Barrett (fflate)')+'\n'+['node_modules/three/LICENSE','node_modules/@fontsource/barlow-condensed/LICENSE','reference/Ma-OFL.txt'].map(read).join('\n')
html+='<script>'+js.replaceAll('</script','<\\/script')+'</script>\n<!--\n'+licenses+'\n-->'
if(!android&&!isTest&&Buffer.byteLength(html)>50000000)throw Error('Exceeds legacy Windows updater limit: '+Buffer.byteLength(html))
fs.writeFileSync(android?'.build/assets/index.html':isTest?'tools/scene.html':'index.html',html)
