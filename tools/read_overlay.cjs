const fs=require('node:fs'),assert=require('node:assert/strict'),z=require('node:zlib');
module.exports=function readVpk(file,callback){
 const b=fs.readFileSync(file);
 assert.equal(b.readUInt32LE(),0x55aa1234);
 assert.equal(b.readUInt32LE(4),2);
 const end=28+b.readUInt32LE(8);
 let pos=28,external;
 function read(){
  const stop=b.indexOf(0,pos);assert(stop>=pos&&stop<end);
  const text=b.toString('utf8',pos,stop);pos=stop+1;return text;
 }
 for(let ext;ext=read();)for(let dir;dir=read();)for(let stem;stem=read();){
  const crc=b.readUInt32LE(pos),pre=b.readUInt16LE(pos+4),index=b.readUInt16LE(pos+6);
  const offset=b.readUInt32LE(pos+8),size=b.readUInt32LE(pos+12);
  assert.equal(b.readUInt16LE(pos+16),65535);pos+=18;
  assert(index===0x7fff||index===0);
  if(index===0&&!external)external=fs.readFileSync(file.replace(/_dir\.vpk$/,'_000.vpk'));
  const start=index?end+offset:offset;
  const data=Buffer.concat([b.subarray(pos,pos+pre),(index?b:external).subarray(start,start+size)]);
  pos+=pre;assert.equal(data.length,pre+size);assert.equal(z.crc32(data),crc);
  callback(dir+'/'+stem+'.'+ext,data);
 }
 assert.equal(pos,end);
}
