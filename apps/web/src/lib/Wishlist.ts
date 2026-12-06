import { z } from 'astro/zod'

export const wishlistEntryPattern = '*.yaml'

const httpsUrl = z.url({ protocol: /^https$/ })

export const wishlistEntrySchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  merchant: z.string().trim().min(1),
  url: httpsUrl,
  icon: z.string().trim().min(1),
  imageSource: httpsUrl.optional(),
  image: httpsUrl.optional(),
})
