import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { NodeFileSystem, NodeRuntime } from '@effect/platform-node'
import { Effect, FileSystem, Layer, Option, Schema } from 'effect'
import { FetchHttpClient } from 'effect/http'
import { parseDocument } from 'yaml'

import { fetchPreviewImage } from '../lib/LinkPreview'
import { wishlistEntryPattern, wishlistEntrySchema } from '../lib/Wishlist'

const directory = fileURLToPath(new URL('../data/wishlist/', import.meta.url))
const refreshConcurrency = 4

class WishlistEntryError extends Schema.TaggedError<WishlistEntryError>()('WishlistEntryError', {
  message: Schema.String,
  cause: Schema.Defect(),
}) {}

const readEntry = Effect.fn('Wishlist.readEntry')(function* (name: string) {
  const fs = yield* FileSystem.FileSystem
  const path = join(directory, name)
  const source = yield* fs.readFileString(path)

  return yield* Effect.try({
    try: () => {
      const document = parseDocument(source)
      if (document.errors.length > 0) throw document.errors[0]
      const data = wishlistEntrySchema.parse(document.toJS())
      return { name, path, document, data }
    },
    catch: (cause) => new WishlistEntryError({ message: `Invalid wishlist entry: ${name}`, cause }),
  })
})

const refreshWishlist = Effect.fn('Wishlist.refreshImages')(function* () {
  const fs = yield* FileSystem.FileSystem
  const names = yield* fs.glob(wishlistEntryPattern, { root: directory })
  const entries = yield* Effect.forEach(names, readEntry)
  const entriesByUrl = Map.groupBy(entries, ({ data }) => data.url)

  yield* Effect.forEach(
    entriesByUrl,
    ([url, matchingEntries]) =>
      Effect.gen(function* () {
        const image = yield* fetchPreviewImage(url).pipe(
          Effect.catch((error) =>
            Effect.logWarning(error.message).pipe(Effect.as(Option.none<string>())),
          ),
          Effect.annotateLogs({ entries: matchingEntries.map(({ name }) => name) }),
        )

        if (Option.isNone(image)) return

        for (const { path, document, data } of matchingEntries) {
          if (data.image === image.value) continue
          document.set('image', image.value)
          yield* fs.writeFileString(path, document.toString({ lineWidth: 0 }))
        }
      }),
    { concurrency: refreshConcurrency, discard: true },
  )
})

refreshWishlist().pipe(
  Effect.provide(Layer.merge(NodeFileSystem.layer, FetchHttpClient.layer)),
  NodeRuntime.runMain,
)
