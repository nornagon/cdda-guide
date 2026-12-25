import { writable } from "svelte/store";

const fetchJson = async (url: string) => {
  const res = await fetch(`${url}/tile_config.json`, {
    mode: "cors",
  });
  if (!res.ok)
    throw new Error(
      `Error ${res.status} (${res.statusText}) fetching tile data`,
    );
  const json = await res.json();
  await Promise.all(
    json["tiles-new"].map(async (chunk: any) => {
      const blob = await fetch(`${url}/${chunk.file}`).then((b) => b.blob());
      const blobUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.src = blobUrl;
      try {
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
        });
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
      const nx =
        (img.width / (chunk.sprite_width ?? json.tile_info[0].width)) | 0;
      const ny =
        (img.height / (chunk.sprite_height ?? json.tile_info[0].height)) | 0;
      chunk.nx = nx;
      chunk.ny = ny;
    }),
  );
  return json;
};

const { subscribe, set } = writable<any>(null);
export const tileData = {
  subscribe,
  setURL(url: string | null) {
    if (url) {
      fetchJson(url).then(
        (x) => {
          set({ ...x, baseUrl: url });
        },
        (err) => {
          // 0.I-1 is the last release that had tiles in CleverRaven repo, this simple fallback checks there for any case where fetching the tileset fails
          if (url.includes("CleverRaven")) {
            console.error("Error fetching fallback tiles", err);
          } else {
            const fallback = url
              .replace(
                "nornagon/cdda-data/main/data",
                "CleverRaven/Cataclysm-DDA",
              )
              // These tileset folders had different names while in-repo in CleverRaven
              .replace("MShockXotto%2B", "MshockXotto%2B")
              .replace("NeoDays", "NeoDaysTileset")
              .replace("Retrodays", "RetroDaysTileset");
            if (fallback.includes("CleverRaven")) tileData.setURL(fallback);
          }
        },
      );
    } else {
      set(null);
    }
  },
};
