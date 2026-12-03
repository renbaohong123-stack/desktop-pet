import { PETS } from "./petdata.js";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("图片加载失败：" + src));
    img.src = src;
  });
}

export async function loadAssets() {
  const loaded = await Promise.all(
    PETS.map(async (def) => ({ ...def, image: await loadImage(def.img) }))
  );
  return loaded;
}
