import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read = file => readFileSync(file,'utf8');
// Bundle our named imports and exports in dependency order. No external runtime.
const bank={
 index:JSON.parse(read('voices/index.json')),
 mp3:[0,1,2,3].map(i=>readFileSync('voices/'+i+'.mp3').toString('base64')),
};
const code=['faces','tiles','rules','strategy','game','art','voice','app'].map(key=>{
 const src=read(key+'.js');
 const exports=[...src.matchAll(/export (?:const|function) (\w+)/g)].map(m=>m[1]);
 const body=src.replace(/import (\{[^}]+\}) from ['"]\.\/(\w+)\.js['"];/g,'const $1=modules.$2;').replace(/export (const|function) /g,'$1 ');
 return 'modules.'+key+'=(()=>{\n'+body+'\nreturn {'+exports.join(',')+'};\n})();';
}).join('\n');
const page=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b302b">
<title>南昌麻将 · 新手陪练</title>
<meta name="description" content="与三位电脑牌友练习南昌麻将。小雀教练跟着你的手牌讲解吃、碰、杠、胡和精牌用法。">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect x='6' y='1' width='36' height='46' fill='%23fffbdf' rx='6'/%3E%3Ctext x='8' y='35' font-size='32' fill='%23bd3029'%3E%E4%B8%AD%3C/text%3E%3C/svg%3E">
<style>${read('style.css')}</style></head>
<body><div id="app"></div><dialog id="modal" aria-labelledby="modalTitle"></dialog>
<script type="application/json" id="voiceBank">${JSON.stringify(bank)}</script>
<script>'use strict';const modules={};\n${code}</script></body></html>`;
writeFileSync('index.html',page);
console.log('Built index.html ('+Math.ceil(Buffer.byteLength(page)/1024)+' KB)');
