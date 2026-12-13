const fs=require('node:fs'),assert=require('node:assert/strict'),{crc32}=require('node:zlib');
// Stock BSPs may include an uncompressed nav file inside the pakfile lump.
function embedded(bsp,name) {
 const fd=fs.openSync(bsp,'r');
 try {
  const size=fs.fstatSync(fd).size;
  function read(offset,n) {
   assert(offset>=0 && n>=0 && offset+n<=size && n<=33554432);
   const data=Buffer.alloc(n);
   assert.equal(fs.readSync(fd,data,0,n,offset),n);
   return data;
  }
  const lump=read(8+40*16,8),start=lump.readUInt32LE(),length=lump.readUInt32LE(4);
  if(!length)return;
  const end=start+length;
  const tail=read(end-Math.min(length,2097152),Math.min(length,2097152));
  const needle='maps/'+name;
  for(let at=tail.lastIndexOf(needle);at>=46;at=tail.lastIndexOf(needle,at-1)){
   const c=at-46;
   if(tail.readUInt32LE(c)!==0x02014b50||tail.readUInt16LE(c+28)!==needle.length||tail.readUInt16LE(c+10)!==0)continue;
   const local=start+tail.readUInt32LE(c+42),h=read(local,30);
   if(h.readUInt32LE()!==0x04034b50)continue;
   const pos=local+30+h.readUInt16LE(26)+h.readUInt16LE(28),n=tail.readUInt32LE(c+24);
   assert(pos+n<=end);
   const data=read(pos,n);
   assert.equal(crc32(data),tail.readUInt32LE(c+16));
   return data;
  }
 } finally {fs.closeSync(fd)}
}

module.exports=embedded;
