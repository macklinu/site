import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import {
  BinocularsIcon,
  BookOpenTextIcon,
  CoffeeIcon,
  CrosshairIcon,
  ForkKnifeIcon,
  HandHeartIcon,
  MapTrifoldIcon,
  PaletteIcon,
  PlantIcon,
  ShoppingBagIcon,
  TrainIcon,
} from '@phosphor-icons/react/ssr'
import type { CollectionEntry } from 'astro:content'
import * as maplibregl from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'

type PlaceData = CollectionEntry<'places'>['data']
type PlaceKind = Extract<PlaceData, { kind: 'place' }>['category']
type PlaceFilter = 'all' | PlaceKind
type LocationState = 'idle' | 'locating' | 'located' | 'error'

type PointPlace = Pick<
  Extract<PlaceData, { kind: 'place' }>,
  'kind' | 'title' | 'latitude' | 'longitude' | 'appleMapsUrl' | 'category'
> & {
  slug: string
  description: string
}

type Neighborhood = Pick<
  Extract<PlaceData, { kind: 'neighborhood' }>,
  'kind' | 'title' | 'boundary'
> & {
  description: string
}

interface Props {
  city: string
  places: (PointPlace | Neighborhood)[]
}

interface MarkerEntry {
  element: HTMLButtonElement
  iconRoot: Root
  kind: PlaceKind
  slug: string
  marker: maplibregl.Marker
}

const attribution = 'Sources: Esri, DeLorme, HERE, MapmyIndia'

function createMapStyle(tone: 'Light' | 'Dark'): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      esriBase: {
        type: 'raster',
        tiles: [
          `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_${tone}_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
        ],
        tileSize: 256,
        attribution,
      },
      esriReference: {
        type: 'raster',
        tiles: [
          `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_${tone}_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
        ],
        tileSize: 256,
        attribution,
      },
    },
    layers: [
      {
        id: 'paper',
        type: 'background',
        paint: { 'background-color': tone === 'Dark' ? '#231e20' : '#eee8df' },
      },
      { id: 'esri-base', type: 'raster', source: 'esriBase', paint: { 'raster-opacity': 0.8 } },
      { id: 'esri-reference', type: 'raster', source: 'esriReference' },
    ],
  }
}

const lightMapStyle = createMapStyle('Light')
const darkMapStyle = createMapStyle('Dark')
const overview = {
  padding: { top: 48, right: 32, bottom: 48, left: 32 },
  maxZoom: 12,
} satisfies maplibregl.FitBoundsOptions
const mapTransitionDuration = 800

const popupOptions = {
  closeButton: true,
  closeOnClick: true,
  offset: 20,
  padding: { top: 12, right: 12, bottom: 12, left: 12 },
} satisfies maplibregl.PopupOptions

const filterDefinitions: ReadonlyArray<{ kind: PlaceFilter; label: string }> = [
  { kind: 'all', label: 'All' },
  { kind: 'food', label: 'Food' },
  { kind: 'coffee', label: 'Coffee' },
  { kind: 'books', label: 'Books' },
  { kind: 'art', label: 'Art' },
  { kind: 'nature', label: 'Nature' },
  { kind: 'shopping', label: 'Shopping' },
  { kind: 'community', label: 'Community' },
  { kind: 'sights', label: 'Sights' },
  { kind: 'transit', label: 'Transit' },
]

const markerIcons: Record<PlaceKind, PhosphorIcon> = {
  food: ForkKnifeIcon,
  coffee: CoffeeIcon,
  books: BookOpenTextIcon,
  art: PaletteIcon,
  nature: PlantIcon,
  shopping: ShoppingBagIcon,
  community: HandHeartIcon,
  sights: BinocularsIcon,
  transit: TrainIcon,
}

function createPopupContent(place: PointPlace) {
  const content = document.createElement('article')
  content.className = 'places-map-popup'

  const title = document.createElement('h3')
  title.className = 'places-map-popup__title'
  title.textContent = place.title
  content.append(title)

  const descriptionText = place.description.trim()
  if (descriptionText) {
    const description = document.createElement('p')
    description.className = 'places-map-popup__description'
    description.textContent = descriptionText
    content.append(description)
  }

  const appleMapsLink = document.createElement('a')
  appleMapsLink.className = 'places-map-popup__link'
  appleMapsLink.href = place.appleMapsUrl
  appleMapsLink.target = '_blank'
  appleMapsLink.rel = 'noopener noreferrer'
  appleMapsLink.textContent = 'Apple Maps ↗'
  content.append(appleMapsLink)

  return content
}

function createNeighborhoodPopupContent(neighborhood: Neighborhood) {
  const content = document.createElement('article')
  content.className = 'places-map-popup'

  const title = document.createElement('h3')
  title.className = 'places-map-popup__title'
  title.textContent = neighborhood.title
  content.append(title)

  const description = document.createElement('p')
  description.className = 'places-map-popup__description'
  description.textContent = neighborhood.description
  content.append(description)

  return content
}

export default function PlacesMap({ city, places }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<MarkerEntry[]>([])
  const activePopupRef = useRef<maplibregl.Popup | null>(null)
  const userMarkerRef = useRef<maplibregl.Marker | null>(null)
  const [selectedFilter, setSelectedFilter] = useState<PlaceFilter>('all')
  const [locationState, setLocationState] = useState<LocationState>('idle')
  const pointPlaces = useMemo(() => places.filter((place) => place.kind === 'place'), [places])
  const neighborhoods = useMemo(
    () => places.filter((place) => place.kind === 'neighborhood'),
    [places],
  )

  const bounds = useMemo(() => {
    const cityBounds = new maplibregl.LngLatBounds()
    for (const { longitude, latitude } of pointPlaces) cityBounds.extend([longitude, latitude])
    for (const { boundary } of neighborhoods) {
      for (const ring of boundary.coordinates) {
        for (const coordinate of ring) cityBounds.extend(coordinate)
      }
    }

    return cityBounds
  }, [neighborhoods, pointPlaces])

  const counts = useMemo(() => {
    const values: Record<PlaceKind, number> = {
      food: 0,
      coffee: 0,
      books: 0,
      art: 0,
      nature: 0,
      shopping: 0,
      community: 0,
      sights: 0,
      transit: 0,
    }

    for (const place of pointPlaces) {
      values[place.category] += 1
    }

    return values
  }, [pointPlaces])

  useEffect(() => {
    if (!container.current || pointPlaces.length === 0) return

    const colorScheme = window.matchMedia?.('(prefers-color-scheme: dark)')
    const map = new maplibregl.Map({
      attributionControl: false,
      container: container.current,
      style: colorScheme?.matches ? darkMapStyle : lightMapStyle,
      bounds,
      fitBoundsOptions: { ...overview, duration: 0 },
      cooperativeGestures: true,
    })
    map.addControl(new maplibregl.AttributionControl({ compact: true }))
    mapRef.current = map
    let applyingUrlSelection = false
    const selectedSlug = () => new URL(window.location.href).searchParams.get('place')
    const updateUrl = (slug: string | null) => {
      const url = new URL(window.location.href)
      if (slug) url.searchParams.set('place', slug)
      else url.searchParams.delete('place')
      window.history.replaceState(null, '', url)
    }
    const updateSelectedMarker = (slug: string | null) => {
      for (const entry of markersRef.current) {
        entry.element.dataset.selected = String(entry.slug === slug)
      }
    }
    const updateSystemTheme = ({ matches }: MediaQueryListEvent) => {
      map.setStyle(matches ? darkMapStyle : lightMapStyle)
    }
    colorScheme?.addEventListener('change', updateSystemTheme)

    const openPopup = (place: PointPlace) => {
      const previousPopup = activePopupRef.current
      activePopupRef.current = null
      previousPopup?.remove()

      const popup = new maplibregl.Popup(popupOptions)
        .setLngLat([place.longitude, place.latitude])
        .setDOMContent(createPopupContent(place))
        .addTo(map)

      popup.on('close', () => {
        if (activePopupRef.current !== popup) return

        activePopupRef.current = null
        updateSelectedMarker(null)
        if (!applyingUrlSelection && selectedSlug() === place.slug) updateUrl(null)
      })
      activePopupRef.current = popup
      updateSelectedMarker(place.slug)
    }

    const openNeighborhoodPopup = (neighborhood: Neighborhood, lngLat: maplibregl.LngLat) => {
      const previousPopup = activePopupRef.current
      activePopupRef.current = null
      previousPopup?.remove()
      updateSelectedMarker(null)
      updateUrl(null)

      const popup = new maplibregl.Popup(popupOptions)
        .setLngLat(lngLat)
        .setDOMContent(createNeighborhoodPopupContent(neighborhood))
        .addTo(map)

      popup.on('close', () => {
        if (activePopupRef.current === popup) activePopupRef.current = null
      })
      activePopupRef.current = popup
    }

    const neighborhoodOverlay =
      neighborhoods.length === 0
        ? undefined
        : document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const neighborhoodPaths = neighborhoods.map((neighborhood) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.style.pointerEvents = 'visiblePaint'
      path.style.cursor = 'pointer'
      path.setAttribute('role', 'button')
      path.setAttribute('tabindex', '0')
      path.setAttribute('aria-label', `View ${neighborhood.title} neighborhood`)
      path.setAttribute('fill', 'var(--brand)')
      path.setAttribute('fill-opacity', '0.14')
      path.setAttribute('stroke', 'var(--brand)')
      path.setAttribute('stroke-width', '2')
      path.addEventListener('click', (event) => {
        event.stopPropagation()
        const canvasRect = map.getCanvas().getBoundingClientRect()
        openNeighborhoodPopup(
          neighborhood,
          map.unproject([event.clientX - canvasRect.left, event.clientY - canvasRect.top]),
        )
      })
      path.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return

        event.preventDefault()
        openNeighborhoodPopup(
          neighborhood,
          maplibregl.LngLat.convert(neighborhood.boundary.coordinates[0][0]),
        )
      })
      neighborhoodOverlay?.append(path)
      return { path, coordinates: neighborhood.boundary.coordinates }
    })

    const renderNeighborhoodOverlay = () => {
      const canvas = map.getCanvas()
      neighborhoodOverlay?.setAttribute(
        'viewBox',
        `0 0 ${canvas.clientWidth} ${canvas.clientHeight}`,
      )
      for (const { path, coordinates } of neighborhoodPaths) {
        path.setAttribute(
          'd',
          coordinates
            .map((ring) => {
              const [first, ...rest] = ring.map((coordinate) => map.project(coordinate))
              return `M ${first.x} ${first.y} ${rest.map((point) => `L ${point.x} ${point.y}`).join(' ')} Z`
            })
            .join(' '),
        )
      }
    }

    if (neighborhoodOverlay) {
      neighborhoodOverlay.classList.add('absolute', 'inset-0', 'z-1', 'pointer-events-none')
      map.getCanvasContainer().append(neighborhoodOverlay)
      renderNeighborhoodOverlay()
      map.on('move', renderNeighborhoodOverlay)
      map.on('resize', renderNeighborhoodOverlay)
    }

    markersRef.current = pointPlaces.map((place) => {
      const kind = place.category

      const element = document.createElement('button')
      const iconRoot = createRoot(element)
      const Icon = markerIcons[kind]
      element.type = 'button'
      element.className = 'places-map-marker'
      element.dataset.kind = kind
      element.dataset.selected = 'false'
      element.setAttribute('aria-label', `View ${place.title}`)
      iconRoot.render(<Icon aria-hidden='true' focusable='false' size={20} weight='duotone' />)
      element.addEventListener('click', (event) => {
        event.stopPropagation()
        updateUrl(place.slug)
        openPopup(place)
      })

      const marker = new maplibregl.Marker({ element, anchor: 'center' })
        .setLngLat([place.longitude, place.latitude])
        .addTo(map)

      return { element, iconRoot, kind, slug: place.slug, marker }
    })

    const selectPlaceFromUrl = () => {
      applyingUrlSelection = true
      const place = pointPlaces.find((entry) => entry.slug === selectedSlug())

      if (place) openPopup(place)
      else {
        activePopupRef.current?.remove()
        updateSelectedMarker(null)
      }
      applyingUrlSelection = false
    }
    selectPlaceFromUrl()
    window.addEventListener('popstate', selectPlaceFromUrl)

    return () => {
      applyingUrlSelection = true
      colorScheme?.removeEventListener('change', updateSystemTheme)
      window.removeEventListener('popstate', selectPlaceFromUrl)
      map.off('move', renderNeighborhoodOverlay)
      map.off('resize', renderNeighborhoodOverlay)
      neighborhoodOverlay?.remove()
      activePopupRef.current?.remove()
      activePopupRef.current = null
      userMarkerRef.current?.remove()
      userMarkerRef.current = null
      markersRef.current.forEach(({ iconRoot, marker }) => {
        iconRoot.unmount()
        marker.remove()
      })
      markersRef.current = []
      mapRef.current = null
      map.remove()
    }
  }, [bounds, neighborhoods, pointPlaces])

  useEffect(() => {
    if (selectedFilter !== 'all') {
      activePopupRef.current?.remove()
      activePopupRef.current = null
    }

    for (const { element, kind } of markersRef.current) {
      // MapLibre owns marker elements outside React's render tree.
      // oxlint-disable-next-line react/immutability
      element.hidden = selectedFilter !== 'all' && kind !== selectedFilter
    }
  }, [selectedFilter])

  const resetMap = () => {
    mapRef.current?.fitBounds(bounds, {
      ...overview,
      duration: mapTransitionDuration,
      essential: true,
    })
  }

  const locateUser = () => {
    if (!navigator.geolocation) {
      setLocationState('error')
      return
    }

    setLocationState('locating')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const map = mapRef.current
        if (!map) return

        userMarkerRef.current?.remove()
        const element = document.createElement('span')
        element.className = 'places-map-user-marker'
        element.setAttribute('role', 'img')
        element.setAttribute('aria-label', 'Your location')
        userMarkerRef.current = new maplibregl.Marker({ element })
          .setLngLat([coords.longitude, coords.latitude])
          .addTo(map)
        map.easeTo({
          center: [coords.longitude, coords.latitude],
          zoom: Math.max(map.getZoom(), 13),
          duration: mapTransitionDuration,
          essential: true,
        })
        setLocationState('located')
      },
      () => setLocationState('error'),
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 10_000 },
    )
  }

  // These non-form control groups and live status messages use their correct ARIA roles.
  /* oxlint-disable jsx-a11y/prefer-tag-over-role */
  return (
    <section
      className='places-map border-site-line bg-site-surface font-body isolate border'
      aria-label={`Map of saved ${city} places`}
    >
      <div className='border-site-line bg-site-surface handset:items-start flex items-center justify-between gap-3 border-b p-3'>
        <div className='handset:hidden min-w-0 flex-1'>
          <select
            className='border-site-line bg-site-paper text-site-ink box-border h-9 w-full border px-2 text-sm'
            aria-label='Filter places'
            value={selectedFilter}
            onChange={(event) => {
              const filter = filterDefinitions.find(
                ({ kind }) => kind === event.currentTarget.value,
              )
              if (filter) setSelectedFilter(filter.kind)
            }}
          >
            {filterDefinitions.map(({ kind, label }) => {
              const count = kind === 'all' ? pointPlaces.length : counts[kind]

              return (
                <option key={kind} value={kind} disabled={kind !== 'all' && count === 0}>
                  {label} — {count}
                </option>
              )
            })}
          </select>
        </div>
        <div
          className='handset:flex hidden flex-wrap gap-1.5'
          role='group'
          aria-label='Filter places'
        >
          {filterDefinitions.map(({ kind, label }) => {
            const count = kind === 'all' ? pointPlaces.length : counts[kind]
            const unavailable = kind !== 'all' && count === 0
            const accessibleLabel =
              kind === 'all'
                ? `Show all ${count} places`
                : `Show ${count} ${count === 1 ? 'place' : 'places'} in the ${label} category`

            return (
              <button
                key={kind}
                type='button'
                className='border-site-line bg-site-paper text-site-ink hover:enabled:border-site-muted aria-pressed:border-site-brand aria-pressed:bg-site-brand aria-pressed:text-site-paper aria-pressed:hover:border-site-brand disabled:text-site-muted inline-flex min-h-9 items-center gap-1.5 border px-2.5 py-1.5 text-xs leading-none font-semibold disabled:cursor-not-allowed'
                aria-label={accessibleLabel}
                aria-pressed={selectedFilter === kind}
                disabled={unavailable}
                onClick={() => setSelectedFilter(kind)}
              >
                {kind !== 'all' && (
                  <span className='places-map__filter-swatch' data-kind={kind} aria-hidden='true' />
                )}
                {label}{' '}
                <span className={selectedFilter === kind ? undefined : 'text-site-muted'}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>
        <div
          className='flex shrink-0 flex-wrap gap-1.5 self-start'
          role='group'
          aria-label='Map view'
        >
          <button
            className='border-site-line bg-site-paper text-site-ink hover:border-site-brand hover:text-site-brand grid size-9 place-items-center border p-0 [&_svg]:size-4'
            type='button'
            aria-label={`Reset map to ${city}`}
            title={`Reset map to ${city}`}
            onClick={resetMap}
          >
            <MapTrifoldIcon aria-hidden='true' focusable='false' weight='bold' />
          </button>
          <button
            className='border-site-line bg-site-paper text-site-ink hover:enabled:border-site-brand hover:enabled:text-site-brand disabled:text-site-muted grid size-9 place-items-center border p-0 disabled:cursor-not-allowed [&_svg]:size-4'
            type='button'
            aria-busy={locationState === 'locating'}
            aria-label={locationState === 'locating' ? 'Locating you' : 'Locate me'}
            title={locationState === 'locating' ? 'Locating you' : 'Locate me'}
            disabled={locationState === 'locating'}
            onClick={locateUser}
          >
            <CrosshairIcon aria-hidden='true' focusable='false' weight='bold' />
          </button>
        </div>
      </div>
      {locationState === 'located' && (
        <p
          className='border-site-line bg-site-paper text-site-muted m-0 border-b px-3 py-2 text-sm leading-snug'
          role='status'
        >
          Your location is shown on the map.
        </p>
      )}
      {locationState === 'error' && (
        <p
          className='border-site-line bg-site-paper text-site-muted m-0 border-b px-3 py-2 text-sm leading-snug'
          role='status'
        >
          Location is unavailable. Check your browser permission and try again.
        </p>
      )}
      <div ref={container} className='min-h-[clamp(25rem,72svh,40rem)]' />
    </section>
  )
  /* oxlint-enable jsx-a11y/prefer-tag-over-role */
}
