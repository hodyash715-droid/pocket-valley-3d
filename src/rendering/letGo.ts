import type * as THREE from 'three';

const nothing = (): void => {};

/**
 * The graphics card keeps its own copy of every picture, so the page's copy of a large photo is only
 * in the way once it has been sent. On a computer whose memory is nearly full that is what makes it
 * read from the disk in the middle of a battle.
 *
 * Only for pictures that stay as they are, are drawn by the world alone and are never taken off the
 * card: creatures are also drawn by the menus, on a surface of their own, and need theirs again.
 */
export function letGoOnceSent<T extends THREE.Texture>(tex: T): T {
  tex.onUpdate = () => {
    tex.onUpdate = nothing;
    const image = tex.source.data as (ImageBitmap | { data: unknown; width: number; height: number; depth?: number }) | null;
    if (!image) return;
    if ('close' in image) {
      const { width, height } = image;
      image.close();
      tex.source.data = { width, height };
    } else {
      tex.source.data = { ...image, data: null };
    }
  };
  return tex;
}

/**
 * For pictures that may be needed again, by the menus' own surface or after a creature has left: once sent, the
 * unpacked picture (four megabytes) gives its place to the file it came from (a few hundred kilobytes), which the
 * browser unpacks again by itself whenever it is asked for.
 */
const files = new WeakMap<THREE.Source, Blob>();
export function keepAsFile(tex: THREE.Texture, file: Blob): void {
  const { source } = tex, unpacked = source.data as unknown;
  if (!(unpacked instanceof ImageBitmap)) return;
  const pack = (): void => {
    window.clearTimeout(unworn);
    tex.onUpdate = nothing;
    if (source.data !== unpacked) return; // another texture with the same picture was first
    const url = URL.createObjectURL(file), packed = new Image();
    packed.onload = () => {
      URL.revokeObjectURL(url);
      if (source.data !== unpacked) return;
      source.data = packed;
      files.set(source, file);
      unpacked.close();
    };
    packed.onerror = () => URL.revokeObjectURL(url);
    packed.src = url;
  };
  // what a creature may turn into is fetched ahead too, and is often not needed for hours
  const unworn = window.setTimeout(pack, 20000);
  tex.onUpdate = pack;
}

/**
 * A picture that lies there as a file is unpacked by the browser at the moment it is sent, and everything stands still
 * meanwhile: a tenth of a second for one creature that walks in. This unpacks it off to the side first. Null when
 * there is nothing to unpack.
 */
export function unpackAhead(tex: THREE.Texture): Promise<void> | null {
  const { source } = tex, file = files.get(source), packed = source.data as unknown;
  if (!file || !(packed instanceof HTMLImageElement)) return null;
  return createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(
    (unpacked) => {
      source.data = unpacked;
      const pack = (): void => {
        window.clearTimeout(unworn);
        tex.onUpdate = nothing;
        if (source.data !== unpacked) return;
        source.data = packed;
        unpacked.close();
      };
      const unworn = window.setTimeout(pack, 20000);
      tex.onUpdate = pack;
    },
    nothing // the browser unpacks it by itself then, as before
  );
}

/**
 * A card that starts afresh (a new driver, a long sleep) has lost everything, also the ground and the
 * sky that were painted once at the start. The page then opens again from the saved game.
 */
export function openAgainAfterLoss(canvas: HTMLCanvasElement): void {
  canvas.addEventListener('webglcontextrestored', () => {
    const last = Number(sessionStorage.getItem('pv-card-lost') ?? 0);
    if (Date.now() - last < 60000) return;
    sessionStorage.setItem('pv-card-lost', String(Date.now()));
    window.location.reload();
  });
}
