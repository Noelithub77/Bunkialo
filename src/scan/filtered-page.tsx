import { Canvas, Fill, ImageShader, Shader, Skia } from "@shopify/react-native-skia";
import { useEffect, useMemo, useState } from "react";
import type { SharedValue } from "react-native-reanimated";
import { FILTER_SHADER } from "./filters";
import { disposePage, readPage, type PageImage } from "./page-image";

const effect = Skia.RuntimeEffect.Make(FILTER_SHADER);

export type FilterUniforms = { before: number; after: number; progress: number };

/** Reads a scanned page at the size it is shown. Null while loading. */
export function usePageImage(uri: string, side: number, onError: () => void): PageImage | null {
  const [image, setImage] = useState<PageImage | null>(null);
  useEffect(() => {
    let active = true;
    let loaded: PageImage | null = null;
    void Skia.Data.fromURI(uri).then((data) => {
      if (!active) return;
      loaded = readPage(Skia, data, side);
      setImage(loaded);
    }).catch(() => { if (active) onError(); });
    return () => {
      active = false;
      setImage(null);
      // The canvas may still draw its last frame.
      const old = loaded;
      if (old) setTimeout(() => disposePage(old), 500);
    };
  }, [uri, side]);
  return image;
}

export function FilteredPage({ image, width, height, uniforms }: {
  image: PageImage; width: number; height: number; uniforms: FilterUniforms | SharedValue<FilterUniforms>;
}) {
  const rect = useMemo(() => Skia.XYWHRect(0, 0, width, height), [width, height]);
  if (!effect) return null;
  return (
    <Canvas style={{ width, height }}>
      <Fill>
        <Shader source={effect} uniforms={uniforms}>
          <ImageShader image={image.page} fit="fill" rect={rect} />
          <ImageShader image={image.paper} fit="fill" rect={rect} />
        </Shader>
      </Fill>
    </Canvas>
  );
}
