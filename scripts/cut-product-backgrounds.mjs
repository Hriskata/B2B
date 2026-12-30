// Cuts the white studio background off the product renders:
// public/images/products/<sku>.webp -> <sku>-transparent.webp.
// Run after replacing a render: node scripts/cut-product-backgrounds.mjs [sku...]
import { readdirSync } from "node:fs";
import sharp from "sharp";

const DIR = "public/images/products/";
// T: how white a pixel must be to count as backdrop. FLOOR and STEP: how far
// the smooth floor shadow is followed before the edge of the metal stops it.
const T = 244;
const FLOOR = 212;
const STEP = 3;

async function cut(name){
 const {data,info}=await sharp(DIR+name+'.webp').flatten({background:'#fff'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
 const {width:w,height:h}=info,n=w*h;
 const c=[0,1,2].map(k=>data[((4*w)+4)*3+k]); // backdrop colour, may be off-white
 for(let i=0;i<n;i++)for(let k=0;k<3;k++)data[i*3+k]=Math.min(255,Math.round(data[i*3+k]*255/Math.max(c[k]-1,1)));
 const lum=i=>Math.min(data[i*3],data[i*3+1],data[i*3+2]);
 const bg=new Uint8Array(n),q=[];
 const push=i=>{if(!bg[i]&&lum(i)>=T){bg[i]=1;q.push(i);}};
 for(let x=0;x<w;x++){push(x);push((h-1)*w+x);} for(let y=0;y<h;y++){push(y*w);push(y*w+w-1);}
 while(q.length){const i=q.pop(),x=i%w;if(x>0)push(i-1);if(x<w-1)push(i+1);if(i>=w)push(i-w);if(i<n-w)push(i+w);}
 // The floor shadow is a smooth fade: keep flooding from the backdrop while
 // the brightness changes only a little, so it stops at the metal's edges.
 const g=[];for(let i=0;i<n;i++)if(bg[i])g.push(i);
 while(g.length){const j=g.pop(),x=j%w;for(const i of [x>0?j-1:-1,x<w-1?j+1:-1,j-w,j+w]){if(i<0||i>=n||bg[i])continue;
  if(lum(i)>=FLOOR&&Math.abs(lum(i)-lum(j))<=STEP){bg[i]=1;g.push(i);}}}
 const out=Buffer.alloc(n*4);
 for(let i=0;i<n;i++){
  let a=255,rgb=[data[i*3],data[i*3+1],data[i*3+2]];
  if(bg[i])a=0;
  else{ // soften the two pixels next to the backdrop and remove the white fringe
   const x=i%w;let near=false;
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[2,0],[-2,0],[0,2],[0,-2]]){const xx=x+dx,j=i+dx+dy*w;if(xx>=0&&xx<w&&j>=0&&j<n&&bg[j]){near=true;break;}}
   if(near&&lum(i)>190){a=Math.max(0,Math.min(255,Math.round((T-lum(i))/(T-190)*255)));
    if(a>0)rgb=rgb.map(v=>Math.max(0,Math.round((v-255*(1-a/255))/(a/255))));}
  }
  out[i*4]=rgb[0];out[i*4+1]=rgb[1];out[i*4+2]=rgb[2];out[i*4+3]=a;
 }
 await sharp(out,{raw:{width:w,height:h,channels:4}}).webp({quality:86,alphaQuality:90,effort:6}).toFile(DIR+name+'-transparent.webp');
}

const names = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(DIR)
      .filter((f) => f.endsWith(".webp") && !/-(cutout|transparent)\.webp$/.test(f))
      .map((f) => f.slice(0, -5));
for (const name of names) await cut(name);
console.log(`cut ${names.length} pictures`);
