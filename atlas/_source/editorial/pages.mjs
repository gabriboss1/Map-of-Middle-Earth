// Export the atlas homepage and its assets. Leave /original/ and CNAME alone.
// The source images remain plain WebP files. Group neighbouring tiles and
// consecutive plates as standard uncompressed ZIPs for range-addressed reads.
// Nothing in this script writes to the original site or its Git repository.
import {readFileSync as read, writeFileSync as write, mkdirSync, cpSync, readdirSync, existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFileSync as run} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

if(!process.argv[2])throw Error('Provide an empty destination directory for the atlas.');
const root=resolve(process.argv[2]),out=join(root,'atlas'),src=resolve('dist');
if(existsSync(root)&&readdirSync(root).length)throw Error('Destination must be empty');
mkdirSync(join(out,'media'),{recursive:true});
for(const f of readdirSync(src)){
 if(['paintings','detail','scenes','relief','banks'].includes(f))continue;
 cpSync(join(src,f),join(out,f),{recursive:true});
}
// The root loads the existing asset URLs. Old bookmarks including a place,
// event or route fragment continue to work after moving the homepage.
const template=read(join(src,'index.html'),'utf8');
mkdirSync(join(out,'_source'),{recursive:true});
write(join(out,'_source','index.html'),template);
write(join(root,'index.html'),template
 .replace('<meta charset="utf-8">','<meta charset="utf-8">\n<base href="./atlas/">')
 .replace('href="atlas.css"','href="atlas.css?v=17"')
 .replace('src="atlas.js"','src="atlas.js?v=17"'));
write(join(out,'index.html'),`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Middle-earth Atlas</title>
<link rel="canonical" href="https://lotrmap.gabrielebosoni.com/">
<script>location.replace('../'+location.search+location.hash)</script>
</head>
<body><a href="../">Open the Middle-earth Atlas</a></body>
</html>
`);
const index={};
function pack(name,files){
 // zip writes a data descriptor after each item when streaming.
 // Locate the bytes by reading offsets from the central directory.
 const buf=run('zip',['-q','-X','-0','-',...files],{cwd:src,maxBuffer:16000000,env:{...process.env,TZ:'UTC'}});
 const entries=[];
 const end=buf.length-22;
 assert.equal(buf.readUInt32LE(end),0x06054b50);
 assert.equal(buf.readUInt16LE(end+10),files.length);
 let offset=buf.readUInt32LE(end+16);
 for(const file of files){
  assert.equal(buf.readUInt32LE(offset),0x02014b50);
  assert.equal(buf.readUInt16LE(offset+10),0,'Keep WebP bytes uncompressed');
  const length=buf.readUInt32LE(offset+24),header=buf.readUInt32LE(offset+42);
  const bytes=buf.readUInt16LE(offset+28);
  assert.equal(buf.subarray(offset+46,offset+46+bytes).toString(),file);
  const start=header+30+buf.readUInt16LE(header+26)+buf.readUInt16LE(header+28);
  assert(buf.subarray(start,start+length).equals(read(join(src,file))),file);
  // Keep the content address stable when checking out the same artwork
  // on a different day. ZIP's earliest representable date is 1980-01-01.
  for(const stamp of [header+10,offset+12])buf.writeUInt32LE(0x00210000,stamp);
  entries.push([file,start,length]);
  offset+=46+bytes+buf.readUInt16LE(offset+30)+buf.readUInt16LE(offset+32);
 }
 const suffix=createHash('sha256').update(buf).digest('hex').slice(0,12);
 const archive=name+'-'+suffix+'.zip';
 for(const [file,start,length] of entries){
  assert(!index[file]);index[file]=[archive,start,length];
 }
 write(join(out,'media',archive),buf);
}
for(let x=0;x<16;x+=4)for(let y=0;y<12;y+=2){
 const tiles=Array.from({length:8},(_,i)=>(x+i%4)+'-'+(y+Math.floor(i/4))+'.webp')
  .flatMap(file=>['detail/','relief/','banks/'].map(folder=>folder+file));
 pack('terrain-'+x+'-'+y,tiles);
}
for(const type of ['places','history']){
 const plates=JSON.parse(read(join(src,type+'.json'))).map(t=>t.art);
 for(let i=0;i<plates.length;i+=30)pack(type+'-'+i,plates.slice(i,i+30));
}
const media=read(join(src,'media.js'),'utf8');
assert(media.includes('const ranges={};'));
write(join(out,'media.js'),media.replace('const ranges={};','const ranges='+JSON.stringify(index)+';'));
// A returning visitor may have cached modules, JSON and the overview
// from an earlier atlas. Keep the whole release on a single cache key.
for(const file of readdirSync(out).filter(f=>f.endsWith('.js'))){
 const path=join(out,file);
 let js=read(path,'utf8').replace(/from '(\.\/[^']+\.js)(?:\?v=\d+)?'/g,"from '$1?v=17'");
 if(file==='atlas.js')js=js.replace("fetch(name+'.json')","fetch(name+'.json?v=17')");
 if(file==='terrain.js')js=js.replace(/loadImage\('(terrain.webp|water.png|elevation.png)'\)/g,"loadImage('$1?v=17')");
 write(path,js);
}
write(join(root,'index.html'),read(join(root,'index.html'),'utf8').replace('href="terrain.webp"','href="terrain.webp?v=17"'));
console.log('Verified',Object.keys(index).length,'WebP byte ranges in',readdirSync(join(out,'media')).length,'archives.');
