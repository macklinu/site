import type { APIRoute } from 'astro'
import { Effect } from 'effect'

import { renderOpenGraphImageResponse } from '~/lib/OpenGraph'
import { wishlistMetadata } from '~/lib/Wishlist'
import { entryImage } from '~/og'

export const GET: APIRoute = () =>
  Effect.runPromise(renderOpenGraphImageResponse(entryImage(wishlistMetadata)))
