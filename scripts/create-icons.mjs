// The SVG is the editable source. Commit the generated PNGs for CA and phones.
import sharp from 'sharp';
const source=new URL('../public/icons/my-family-v1.svg',import.meta.url);
for(const [filename,size] of [['my-family-512-v1.png',512],['my-family-192-v1.png',192],['apple-touch-icon-v1.png',180]]){
  await sharp(source.pathname).resize(size,size).png().toFile(new URL('../public/icons/'+filename,import.meta.url).pathname);
  console.log(`Generated ${filename} (${size} × ${size})`);
}
