import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const manifestPath=process.argv[2];
if(!manifestPath){console.error('Usage: node rasterize_map_tiles.mjs <manifest.json>');process.exit(1);}
const jobs=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
let cursor=0,finished=0;
async function worker(){
  while(cursor<jobs.length){
    const index=cursor++,job=jobs[index];
    fs.mkdirSync(path.dirname(job.output),{recursive:true});
    await sharp(job.input).flatten({background:'#f8ebc9'}).webp({quality:79,effort:4}).toFile(job.output);
    finished++;
    if(finished%20===0||finished===jobs.length)console.log(`已壓縮 ${finished}/${jobs.length} 塊底圖`);
  }
}
await Promise.all(Array.from({length:4},()=>worker()));
