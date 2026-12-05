import { readFile, writeFile } from 'node:fs/promises'

import { Effect } from 'effect'

import { wishes } from '../data/wishlist'
import imageSnapshot from '../data/wishlist-images.json'
import { fetchPreviewImage } from '../lib/LinkPreview'

const snapshotPath = new URL('../data/wishlist-images.json', import.meta.url)
const previousImages: Readonly<Record<string, string | undefined>> = imageSnapshot
const urls = [...new Set(wishes.map(({ url }) => url))].sort()

const entries = await Effect.runPromise(
  Effect.forEach(
    urls,
    (url) =>
      fetchPreviewImage(url).pipe(
        Effect.map((freshImage) => {
          const image = freshImage ?? previousImages[url]
          if (!freshImage) {
            console.warn(
              `No preview image for ${url}; ${image ? 'keeping the previous image' : 'using the illustration'}.`,
            )
          }
          return [url, image] as const
        }),
      ),
    { concurrency: 4 },
  ),
)

const snapshot = `${JSON.stringify(Object.fromEntries(entries), null, 2)}\n`
if (snapshot !== (await readFile(snapshotPath, 'utf8'))) {
  await writeFile(snapshotPath, snapshot)
}
