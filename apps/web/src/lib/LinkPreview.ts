import { Effect, Option } from 'effect'
import { HttpClient } from 'effect/http'
import { parse, type DefaultTreeAdapterTypes } from 'parse5'

const previewImageKeys = ['og:image:secure_url', 'og:image', 'twitter:image']
const previewTimeout = '3 seconds'

function findElement(parent: DefaultTreeAdapterTypes.ParentNode | undefined, tagName: string) {
  for (const node of parent?.childNodes ?? []) {
    if ('tagName' in node && node.tagName === tagName) return node
  }
}

function findPreviewImage({ html, pageUrl }: { html: string; pageUrl: string }) {
  const root = findElement(parse(html), 'html')
  const head = findElement(root, 'head')
  const images = new Map<string, string>()

  for (const node of head?.childNodes ?? []) {
    if (!('tagName' in node) || node.tagName !== 'meta') continue

    const key = node.attrs.find(({ name }) => name === 'property' || name === 'name')?.value
    const content = node.attrs.find(({ name }) => name === 'content')?.value.trim()
    if (!key || !content || !previewImageKeys.includes(key) || images.has(key)) continue

    const url = URL.parse(content, pageUrl)
    if (url?.protocol === 'https:' && !url.username && !url.password) images.set(key, url.href)
  }

  for (const key of previewImageKeys) {
    const image = images.get(key)
    if (image) return image
  }
}

export const fetchPreviewImage = Effect.fn('LinkPreview.fetchPreviewImage')(
  function* (url: string) {
    const client = (yield* HttpClient.HttpClient).pipe(
      HttpClient.withScope,
      HttpClient.filterStatusOk,
    )
    const response = yield* client.get(url, { headers: { accept: 'text/html' } })
    if (!response.headers['content-type']?.toLowerCase().startsWith('text/html')) {
      return Option.none<string>()
    }
    const html = yield* response.text
    return Option.fromNullishOr(findPreviewImage({ html, pageUrl: response.url }))
  },
  Effect.scoped,
  Effect.timeout(previewTimeout),
)
