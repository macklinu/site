import { NodeFileSystem, NodePath, NodeRuntime } from '@effect/platform-node'
import { Effect, FileSystem, Layer, Option, Path, Schema } from 'effect'
import { FetchHttpClient } from 'effect/http'
import { parseDocument } from 'yaml'

import { fetchPreviewImage } from '../lib/LinkPreview'
import { wishlistEntryPattern, wishlistEntrySchema } from '../lib/Wishlist'

const refreshConcurrency = 4

class WishlistEntryError extends Schema.TaggedError<WishlistEntryError>()('WishlistEntryError', {
  message: Schema.String,
  cause: Schema.Defect(),
}) {}

const readEntry = Effect.fn('Wishlist.readEntry')(function* ({
  name,
  filePath,
}: {
  name: string
  filePath: string
}) {
  const fs = yield* FileSystem.FileSystem
  const source = yield* fs.readFileString(filePath)

  return yield* Effect.try({
    try: () => {
      const document = parseDocument(source)
      if (document.errors.length > 0) throw document.errors[0]
      const data = wishlistEntrySchema.parse(document.toJS())
      return { name, filePath, document, data }
    },
    catch: (cause) => new WishlistEntryError({ message: `Invalid wishlist entry: ${name}`, cause }),
  })
})

const refreshWishlist = Effect.fn('Wishlist.refreshImages')(function* () {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const directory = yield* path.fromFileUrl(new URL('../data/wishlist/', import.meta.url))
  const names = yield* fs.glob(wishlistEntryPattern, { root: directory })
  const entries = yield* Effect.forEach(names, (name) =>
    readEntry({ name, filePath: path.join(directory, name) }),
  )
  const entriesByImageSource = Map.groupBy(entries, ({ data }) => data.imageSource ?? data.url)

  yield* Effect.forEach(
    entriesByImageSource,
    ([url, matchingEntries]) =>
      Effect.gen(function* () {
        const image = yield* fetchPreviewImage(url).pipe(
          Effect.catch((error) =>
            Effect.logWarning(error.message).pipe(Effect.as(Option.none<string>())),
          ),
          Effect.annotateLogs({ entries: matchingEntries.map(({ name }) => name) }),
        )

        if (Option.isNone(image)) return

        for (const { filePath, document, data } of matchingEntries) {
          if (data.image === image.value) continue
          document.set('image', image.value)
          yield* fs.writeFileString(filePath, document.toString({ lineWidth: 0 }))
        }
      }),
    { concurrency: refreshConcurrency, discard: true },
  )
})

refreshWishlist().pipe(
  Effect.provide(Layer.mergeAll(NodeFileSystem.layer, NodePath.layer, FetchHttpClient.layer)),
  NodeRuntime.runMain,
)
