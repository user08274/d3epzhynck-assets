const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const [game,assets,local,cache]=process.argv.slice(2).map(p=>path.resolve(p));
const repo=path.resolve(__dirname,'..'),base=path.join(game,'csgo'),profile=path.join(game,'migi/quiet/csgo');
const backup=path.join(local,'backups',new Date().toISOString().replace(/:/g,'-'));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const plan=[],items=[],seen=new Set();
function queue(root,name,data,group){
 const dest=path.resolve(root,name);
 assert(dest.startsWith(root+path.sep)&&!seen.has(dest.toLowerCase()),dest);
 seen.add(dest.toLowerCase());
 for(let file=dest;file!==path.dirname(file);file=path.dirname(file))
  if(fs.existsSync(file))assert(!fs.lstatSync(file).isSymbolicLink(),'Linked destination: '+file);
 if(fs.existsSync(dest)&&fs.readFileSync(dest).equals(data))return;
 plan.push({dest,data,save:path.join(backup,group,name)});
}
console.log('Checking asset integrity...');
for(const line of fs.readFileSync(path.join(repo,'SHA256SUMS'),'utf8').trimEnd().split(/\r?\n/)){
 const name=line.slice(66);
 assert(/^[\w-]+\/[^\\:]+$/.test(name)&&!name.split('/').some(p=>p.startsWith('.')),name);
 const data=fs.readFileSync(path.join(repo,name));assert.equal(digest(data),line.slice(0,64),name);
 if(!name.startsWith('csgo/')){
  queue(assets,name,data,'assets');
  if(name.startsWith('gta/'))queue(cache,name,data,'cache');
  continue;
 }
 const key=name.slice(5);
 if(key.startsWith('panorama/')||key.startsWith('sound/dzy_iw4/')){
  queue(profile,key,data,'profile');
  if(key.startsWith('panorama/'))queue(base,key,data,'base');
  if(/\/(team_brodyagi|team_legavye|faction_128_arab|faction_128_rangers|dzy_leaf)\.png$/.test(key))
   for(const [dir,label] of [[base,'base'],[profile,'profile']])queue(dir,'materials/'+key,data,label);
 }else{
  assert(/^(materials|models|sound)\//.test(key));
  const ext=path.extname(key);
  items.push({name:key,data,dir:path.posix.dirname(key),stem:path.basename(key,ext),ext:ext.slice(1)});
 }
}
for(const key of ['gameinfo.txt','scripts/items/items_game.txt','scripts/items/items_game_live.txt','scripts/items/items_game_cdn.txt']){
 const src=path.join(base,key);
 if(fs.existsSync(src)||!key.includes('items_game_'))queue(profile,key,fs.readFileSync(src),'profile');
}
queue(profile,'cfg/dzy_music.cfg',fs.readFileSync(path.join(__dirname,'dzy_music.cfg')),'profile');
for(const bsp of fs.readdirSync(path.join(base,'maps')).filter(n=>n.endsWith('.bsp'))){
 const name=bsp.slice(0,-4)+'.nav',key='maps/'+name;
 if(fs.existsSync(path.join(profile,key)))continue;
 const src=path.join(base,key);
 const data=fs.existsSync(src)?fs.readFileSync(src):require('./map.cjs')(path.join(base,'maps',bsp),name);
 if(data&&data.length>=17&&data.readUInt32LE()===0xfeedface)queue(profile,key,data,'profile');
}
assert(items.length>0);
const packed=path.join(local,'build');
let unchanged=false;
try{
 const expected=new Map(items.map(i=>[i.name,i.data]));
 require('./read_overlay.cjs')(path.join(profile,'pak01_dir.vpk'),(n,b)=>{assert(b.equals(expected.get(n)));expected.delete(n)});
 unchanged=expected.size===0;
}catch{}
if(!unchanged){
 require('./write_overlay.cjs')(items,packed);
 for(const file of ['pak01_000.vpk','pak01_dir.vpk'])queue(profile,file,fs.readFileSync(path.join(packed,file)),'profile');
}
console.log(items.length,'packed assets;',plan.length,'files to update');
const done=[];
try{
 for(const {dest,data,save} of plan){
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  const exists=fs.existsSync(dest);
  if(exists){
   fs.mkdirSync(path.dirname(save),{recursive:true});
   fs.copyFileSync(dest,save,fs.constants.COPYFILE_EXCL);
  }
  const tmp=dest+'.'+crypto.randomUUID()+'.tmp';
  fs.writeFileSync(tmp,data,{flag:'wx'});
  try{fs.renameSync(tmp,dest)}catch(e){fs.unlinkSync(tmp);throw e}
  done.push({dest,save:exists?save:null});
  assert(fs.readFileSync(dest).equals(data),dest);
 }
}catch(e){
 for(const {dest,save} of done.reverse()){
  try{if(save)fs.copyFileSync(save,dest);else fs.unlinkSync(dest)}catch(err){console.error(err.message)}
 }
 throw e;
}
if(fs.existsSync(backup))console.log('Backup:',backup);
