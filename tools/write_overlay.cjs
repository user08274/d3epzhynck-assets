const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),z=require('node:zlib'),assert=require('node:assert');
const md5=data=>crypto.createHash('md5').update(data).digest();
const u32=(...words)=>{const b=Buffer.alloc(words.length*4);words.forEach((w,i)=>b.writeUInt32LE(w,i*4));return b};
const str=s=>Buffer.from(s+'\0');
module.exports=function writeOverlay(items,out){
let tree=[],parts=[],pos=0;
for(const ext of [...new Set(items.map(f=>f.ext))].sort()){
 tree.push(str(ext));
 const group=items.filter(f=>f.ext===ext);
 for(const dir of [...new Set(group.map(f=>f.dir))].sort()){
  tree.push(str(dir));
  for(const file of group.filter(f=>f.dir===dir).sort((a,b)=>a.name.localeCompare(b.name))){
   tree.push(str(file.stem),u32(z.crc32(file.data),0,pos,file.data.length),Buffer.from([255,255]));
   parts.push(file.data);pos+=file.data.length;
  }
  tree.push(str(''));
 }
 tree.push(str(''));
}
tree.push(str(''));
const index=Buffer.concat(tree),archive=Buffer.concat(parts),hashes=[];
for(let i=0;i<archive.length;i+=1048576){
 const chunk=archive.subarray(i,i+1048576);hashes.push(u32(0,i,chunk.length),md5(chunk));
}
const table=Buffer.concat(hashes);
const prefix=Buffer.concat([u32(0x55aa1234,2,index.length,0,table.length,48,0),index,table,md5(index),md5(table)]);
const directory=Buffer.concat([prefix,md5(prefix)]);
fs.mkdirSync(out,{recursive:true});
const dirFile=path.join(out,'pak01_dir.vpk'),dataFile=path.join(out,'pak01_000.vpk');
fs.writeFileSync(dataFile,archive);fs.writeFileSync(dirFile,directory);
const b=fs.readFileSync(dirFile),data=fs.readFileSync(dataFile);
assert(md5(b.subarray(0,-16)).equals(b.subarray(-16)));
let p=28;const read=()=>{const end=b.indexOf(0,p);assert(end>=p);const s=b.toString('ascii',p,end);p=end+1;return s};
const check=new Map(items.map(f=>[f.name,f.data]));
for(let ext;ext=read();)for(let dir;dir=read();)for(let stem;stem=read();){
 const key=dir+'/'+stem+'.'+ext,offset=b.readUInt32LE(p+8),len=b.readUInt32LE(p+12),file=data.subarray(offset,offset+len);
 assert.equal(b.readUInt32LE(p),z.crc32(file));assert.equal(b.readUInt32LE(p+4),0);assert.equal(b.readUInt16LE(p+16),65535);
 assert(file.equals(check.get(key)));check.delete(key);p+=18;
}
assert.equal(check.size,0);assert.equal(p,b.readUInt32LE(8)+28);
console.log(items.length,'verified entries',data.length,'bytes');

}
