
import * as d3 from 'd3'

// ==============================
// VARIABLES
// ==============================

let mapInstanceCounter = 0

const OVERSEAS_CODES = new Set([
  '971', '972', '973', '974', '975', '976',
  '977', '978', '984', '986', '987', '988', '989'
])

export function createMap(container, geojson, options = {}) {
  const {
    interactive = false,
    zoomable = false,
    projectionType = 'mercator',
    featureFill = null,
    onFeatureHover = null,
    onFeatureClick = null,
    isFeatureFound = () => false,
    paddingX = 10,
    paddingY = 10,
    worldGeoJSON = null,
    revealedGeoJSON = null,
    initialFocusGeoJSON = null
  } = options

  // Dimensions fixes du repère SVG
  const width = 900
  const height = 600

  const isFrenchPolynesia =
    geojson.features.length === 1 &&
    String(geojson.features[0].properties.code) === '987'

  const baseFill = isFrenchPolynesia
    ? 'var(--map-island-fill)'
    : 'var(--map-department-fill)'

  const baseStroke = isFrenchPolynesia
    ? 'var(--map-island-stroke)'
    : 'var(--map-department-stroke)'

  let currentZoomScale = 1

  function getStrokeWidth(baseWidth) {
    return baseWidth / Math.max(1, currentZoomScale)
  }

  // ==============================
  // CRÉATION DU SVG
  // ==============================

  const svg = d3.select(container)
    .append('svg')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .attr('width', '100%')
    .attr('height', '100%')
    .style('display', 'block')

  // ==============================
  // PROJECTION GÉOGRAPHIQUE
  // ==============================

  const projection = (
    worldGeoJSON
      ? d3.geoEqualEarth()
      : projectionType === 'equalEarth'
        ? d3.geoEqualEarth()
        : d3.geoMercator()
  ).fitExtent(
    [
      [paddingX, paddingY],
      [width - paddingX, height - paddingY]
    ],
    worldGeoJSON || geojson
  )

  if (isFrenchPolynesia && !worldGeoJSON) {
    projection.scale(projection.scale() * 2.2)
  }

  const path = d3.geoPath().projection(projection)

  // ==============================
  // GROUPE UNIQUE DE LA CARTE
  // ==============================

  // Tous les éléments géographiques suivent la même transformation.
  const mapLayer = svg
    .append('g')
    .attr('class', 'map-zoom-layer')

  let fogRevealLayer = null
  let revealedTerritoriesLayer = null
  let revealedMarkersLayer = null

  // ==============================
  // CARTE MONDIALE
  // ==============================

  if (worldGeoJSON) {
    mapLayer
      .append('g')
      .attr('class', 'world-map')
      .selectAll('path')
      .data(worldGeoJSON.features)
      .join('path')
      .attr('d', path)
      .attr('fill', 'var(--map-world-fill)')
      .attr('stroke', 'var(--map-world-stroke)')
      .attr('stroke-width', 0.65)
      .attr('stroke-opacity', 1)
      .attr('stroke-linejoin', 'round')
      .attr('vector-effect', 'non-scaling-stroke')
  }

  // ==============================
  // BROUILLARD DE GUERRE
  // ==============================

  if (worldGeoJSON) {
    const fogColor = 'var(--map-fog-fill)'
    const fogTextureColor = 'var(--map-fog-texture)'

    const fogMaskId = `geoquiz-fog-mask-${++mapInstanceCounter}`
    const fogPatternId = `geoquiz-fog-pattern-${mapInstanceCounter}`

    const fogBounds = {
      x: -10000,
      y: -10000,
      width: 20900,
      height: 20600
    }

    const defs = svg.append('defs')

    const fogMask = defs
      .append('mask')
      .attr('id', fogMaskId)
      .attr('maskUnits', 'userSpaceOnUse')
      .attr('maskContentUnits', 'userSpaceOnUse')
      .attr('x', fogBounds.x)
      .attr('y', fogBounds.y)
      .attr('width', fogBounds.width)
      .attr('height', fogBounds.height)
      .style('mask-type', 'luminance')

    fogMask
      .append('rect')
      .attr('x', fogBounds.x)
      .attr('y', fogBounds.y)
      .attr('width', fogBounds.width)
      .attr('height', fogBounds.height)
      .attr('fill', 'white')

    const allFrenchFeatures = revealedGeoJSON
      ? revealedGeoJSON.features
      : geojson.features

    // Zones révélées dans le masque du brouillard.
    fogRevealLayer = fogMask
      .append('g')
      .attr('class', 'fog-revealed-areas')

    fogRevealLayer
      .selectAll('path')
      .data(allFrenchFeatures)
      .join('path')
      .attr('d', path)
      .attr('fill', 'black')
      .attr('stroke', 'none')

    // Texture du brouillard
    const fogPattern = defs
      .append('pattern')
      .attr('id', fogPatternId)
      .attr('patternUnits', 'userSpaceOnUse')
      .attr('width', 90)
      .attr('height', 90)

    fogPattern
      .append('path')
      .attr('d', 'M-10,25 L25,-10 M0,90 L90,0 M65,100 L100,65')
      .attr('fill', 'none')
      .attr('stroke', fogTextureColor)
      .attr('stroke-width', 1)
      .attr('opacity', 0.16)

    fogPattern
      .append('circle')
      .attr('cx', 18)
      .attr('cy', 19)
      .attr('r', 1.2)
      .attr('fill', fogTextureColor)
      .attr('opacity', 0.22)

    fogPattern
      .append('circle')
      .attr('cx', 65)
      .attr('cy', 57)
      .attr('r', 1)
      .attr('fill', fogTextureColor)
      .attr('opacity', 0.18)

    // Voile principal
    svg
      .append('rect')
      .attr('class', 'world-fog-overlay')
      .attr('x', fogBounds.x)
      .attr('y', fogBounds.y)
      .attr('width', fogBounds.width)
      .attr('height', fogBounds.height)
      .attr('fill', fogColor)
      .attr('fill-opacity', 'var(--map-fog-opacity)')
      .attr('mask', `url(#${fogMaskId})`)
      .attr('pointer-events', 'none')

    // Texture du brouillard
    svg
      .append('rect')
      .attr('class', 'world-fog-texture')
      .attr('x', fogBounds.x)
      .attr('y', fogBounds.y)
      .attr('width', fogBounds.width)
      .attr('height', fogBounds.height)
      .attr('fill', `url(#${fogPatternId})`)
      .attr('opacity', 'var(--map-fog-texture-opacity)')
      .attr('mask', `url(#${fogMaskId})`)
      .attr('pointer-events', 'none')

    // ==============================
    // TERRITOIRES FRANÇAIS SUPPLÉMENTAIRES
    // ==============================

    const currentCodes = new Set(
      geojson.features.map(feature =>
        String(feature.properties.code)
      )
    )

    const additionalTerritories = allFrenchFeatures.filter(
      feature =>
        !currentCodes.has(String(feature.properties.code))
    )

    revealedTerritoriesLayer = mapLayer
      .append('g')
      .attr('class', 'revealed-territories')
      .attr('pointer-events', 'none')

    revealedTerritoriesLayer
      .selectAll('path')
      .data(additionalTerritories)
      .join('path')
      .attr('d', path)
      .attr('fill', 'var(--map-department-fill)')
      .attr('stroke', 'var(--map-department-stroke)')
      .attr('stroke-width', 0.6)

    // ==============================
    // MARQUEURS DES TERRITOIRES ULTRAMARINS
    // ==============================

    const markerSource = allFrenchFeatures.filter(feature =>
      OVERSEAS_CODES.has(String(feature.properties.code))
    )

    const forcedMarkers = {
      '973': 1,
      '984': 2,
      '986': 2,
      '988': 1
    }

    const markerData = []

    markerSource.forEach(feature => {
      const code = String(feature.properties.code)

      if (!feature.geometry) return

      let islands = []

      if (feature.geometry.type === 'MultiPolygon') {
        islands = feature.geometry.coordinates.map(coordinates => ({
          type: 'Feature',
          properties: feature.properties,
          geometry: {
            type: 'Polygon',
            coordinates
          }
        }))
      } else if (feature.geometry.type === 'Polygon') {
        islands = [feature]
      }

      if (islands.length === 0) return

      islands.sort((a, b) => path.area(b) - path.area(a))

      const forcedCount = forcedMarkers[code] || 0

      const count = forcedCount > 0
        ? Math.min(forcedCount, islands.length)
        : path.area(feature) < 4
          ? 1
          : 0

      islands.slice(0, count).forEach(island => {
        const point = path.centroid(island)

        if (
          Number.isFinite(point[0]) &&
          Number.isFinite(point[1])
        ) {
          markerData.push({ code, point })
        }
      })
    })

    // Marqueur supplémentaire sur l'archipel Crozet
    const crozetPoint = projection([51.7, -46.4])

    if (
      crozetPoint &&
      Number.isFinite(crozetPoint[0]) &&
      Number.isFinite(crozetPoint[1])
    ) {
      markerData.push({
        code: '984',
        point: crozetPoint
      })
    }

    const featuresByCode = new Map(
      allFrenchFeatures.map(feature => [
        String(feature.properties.code),
        feature
      ])
    )

    revealedMarkersLayer = mapLayer
      .append('g')
      .attr('class', 'revealed-territory-markers')
      .attr('pointer-events', 'all')

    // Halo extérieur
    revealedMarkersLayer
      .selectAll('.marker-halo')
      .data(markerData)
      .join('circle')
      .attr('class', 'marker-halo')
      .attr('cx', item => item.point[0])
      .attr('cy', item => item.point[1])
      .attr('r', 8.5)
      .attr('fill', 'none')
      .attr('stroke', '#ffdf45')
      .attr('stroke-width', 3)
      .attr('opacity', 0)
      .attr('pointer-events', 'none')

    // Halo intérieur
    revealedMarkersLayer
      .selectAll('.marker-glow')
      .data(markerData)
      .join('circle')
      .attr('class', 'marker-glow')
      .attr('cx', item => item.point[0])
      .attr('cy', item => item.point[1])
      .attr('r', 6)
      .attr('fill', 'none')
      .attr('stroke', '#ffdf45')
      .attr('stroke-width', 2)
      .attr('opacity', 0)
      .attr('pointer-events', 'none')

    // Cercles principaux
    const markerCores = revealedMarkersLayer
      .selectAll('.marker-core')
      .data(markerData)
      .join('circle')
      .attr('class', 'marker-core')
      .attr('cx', item => item.point[0])
      .attr('cy', item => item.point[1])
      .attr('r', 4.5)
      .attr('fill', 'var(--map-department-fill)')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.2)
      .style('cursor', 'pointer')

    // ==============================
    // ILLUMINATION DES MARQUEURS
    // ==============================

    function highlightMarkers(code, active) {
      if (active && isFeatureFound(code)) return

      const matchingMarkers = revealedMarkersLayer
        .selectAll('circle')
        .filter(item => item.code === code)

      matchingMarkers
        .filter('.marker-halo')
        .interrupt()
        .transition()
        .duration(160)
        .attr('opacity', active ? 0.18 : 0)

      matchingMarkers
        .filter('.marker-glow')
        .interrupt()
        .transition()
        .duration(160)
        .attr('opacity', active ? 0.35 : 0)

      matchingMarkers
        .filter('.marker-core')
        .interrupt()
        .transition()
        .duration(160)
        .attr('stroke', active ? '#ffe45c' : '#ffffff')
        .attr(
          'stroke-width',
          (active ? 2 : 1.2) / currentZoomScale
        )
    }

    markerCores
      .on('pointerenter', function (event, item) {
        if (isFeatureFound(item.code)) return
        highlightMarkers(item.code, true)
      })
      .on('pointerleave', function (event, item) {
        highlightMarkers(item.code, false)
      })
      .on('click', function (event, item) {
        const feature = featuresByCode.get(item.code)

        if (feature && onFeatureClick) {
          event.stopPropagation()
          onFeatureClick(feature)

          if (isFeatureFound(item.code)) {
            highlightMarkers(item.code, false)
          }
        }
      })

    console.log('Marqueurs ultramarins créés :', markerData.length)
    console.log(
      'Codes disposant de marqueurs :',
      [...new Set(markerData.map(item => item.code))]
    )
  }

  // ==============================
  // TERRITOIRES INTERACTIFS
  // ==============================

  const paths = mapLayer
    .append('g')
    .attr('class', 'departments')
    .selectAll('path')
    .data(geojson.features)
    .join('path')
    .attr('d', path)
    .attr('fill', feature =>
      featureFill ? featureFill(feature) : baseFill
    )
    .attr('stroke', baseStroke)
    .attr('stroke-width', 0.6)

  // ==============================
  // CLIC SUR UN TERRITOIRE
  // ==============================

  if (onFeatureClick) {
    paths
      .style('cursor', 'pointer')
      .on('click', function (event, feature) {
        onFeatureClick(feature)
      })
  }

  // ==============================
  // SURVOL DES TERRITOIRES
  // ==============================

  if (interactive) {
    function resetHighlights() {
      paths
        .attr('fill', feature =>
          featureFill ? featureFill(feature) : baseFill
        )
        .attr('stroke', baseStroke)
        .attr('stroke-width', getStrokeWidth(0.6))
    }

    function highlight(featureElement, feature) {
      resetHighlights()

      if (isFeatureFound(feature.properties.code)) return

      d3.select(featureElement)
        .raise()
        .attr('fill', 'var(--map-hover-fill)')
        .attr('stroke', 'var(--map-hover-stroke)')
        .attr('stroke-width', getStrokeWidth(0.8))
    }

    paths
      .on('pointerenter', function (event, feature) {
        highlight(this, feature)

        if (
          onFeatureHover &&
          !isFeatureFound(feature.properties.code)
        ) {
          onFeatureHover(feature.properties.nom)
        }
      })
      .on('pointerleave', function () {
        resetHighlights()

        if (onFeatureHover) {
          onFeatureHover(null)
        }
      })

    svg
      .on('pointermove.hover-cleanup', function (event) {
        const target = event.target

        const isOverDepartment =
          target instanceof Element &&
          target.matches('.departments path')

        if (!isOverDepartment) {
          resetHighlights()

          if (onFeatureHover) {
            onFeatureHover(null)
          }
        }
      })
      .on('pointerleave.hover-cleanup', function () {
        resetHighlights()

        if (onFeatureHover) {
          onFeatureHover(null)
        }
      })
  }

  // ==============================
  // ZOOM ET DÉPLACEMENT
  // ==============================

  if (zoomable) {
    let initialScale = 1
    let initialTransform = d3.zoomIdentity

    // ==============================
    // CADRAGE INITIAL
    // ==============================

    if (worldGeoJSON) {
      const focusGeoJSON = initialFocusGeoJSON || geojson
      const bounds = path.bounds(focusGeoJSON)

      const focusWidth = bounds[1][0] - bounds[0][0]
      const focusHeight = bounds[1][1] - bounds[0][1]

      const centerX = (bounds[0][0] + bounds[1][0]) / 2
      const centerY = (bounds[0][1] + bounds[1][1]) / 2

      // Marges de sécurité pour la métropole.
      const availableWidth = width * 0.88
      const availableHeight = height * 0.78

      initialScale = Math.min(
        availableWidth / focusWidth,
        availableHeight / focusHeight
      )

      initialTransform = d3.zoomIdentity
        .translate(
          width / 2 - initialScale * centerX,
          height / 2 - initialScale * centerY
        )
        .scale(initialScale)
    }

    // ==============================
    // LIMITES DU MONDE
    // ==============================

    const worldBounds = worldGeoJSON
      ? path.bounds(worldGeoJSON)
      : null

    const horizontalMargin = 25
    const verticalMargin = 25

    // ==============================
    // COMPORTEMENT DU ZOOM
    // ==============================

    const zoom = d3.zoom()
      .scaleExtent([
        worldGeoJSON ? initialScale * 0.077 : 1,
        worldGeoJSON ? initialScale * 8 : 8
      ])
      .extent([[0, 0], [width, height]])

      .filter(function (event) {
        const defaultAllowed =
          (!event.ctrlKey || event.type === 'wheel') &&
          !event.button

        if (!defaultAllowed) return false

        if (worldGeoJSON && event.type === 'mousedown') {
          const minScale = initialScale * 0.077

          return d3.zoomTransform(this).k > minScale + 0.001
        }

        return true
      })

      // Contraintes de déplacement du monde.
      .constrain(transform => {
        if (!worldBounds) return transform

        const k = transform.k
        let x = transform.x
        let y = transform.y

        const worldWidth =
          (worldBounds[1][0] - worldBounds[0][0]) * k

        const worldHeight =
          (worldBounds[1][1] - worldBounds[0][1]) * k

        if (worldWidth >= width - horizontalMargin * 2) {
          x = Math.min(
            horizontalMargin - worldBounds[0][0] * k,
            Math.max(
              width - horizontalMargin - worldBounds[1][0] * k,
              x
            )
          )
        } else {
          x =
            width / 2 -
            k * (worldBounds[0][0] + worldBounds[1][0]) / 2
        }

        if (worldHeight >= height - verticalMargin * 2) {
          y = Math.min(
            verticalMargin - worldBounds[0][1] * k,
            Math.max(
              height - verticalMargin - worldBounds[1][1] * k,
              y
            )
          )
        } else {
          y =
            height / 2 -
            k * (worldBounds[0][1] + worldBounds[1][1]) / 2
        }

        return d3.zoomIdentity
          .translate(x, y)
          .scale(k)
      })

      .on('zoom', event => {
        currentZoomScale = event.transform.k

        // Une seule transformation pour toutes les couches géographiques.
        mapLayer.attr('transform', event.transform)

        // La zone révélée du brouillard suit la même transformation.
        if (fogRevealLayer) {
          fogRevealLayer.attr('transform', event.transform)
        }

        // Épaisseur constante des contours.
        paths.attr(
          'stroke-width',
          getStrokeWidth(0.6)
        )

        if (revealedTerritoriesLayer) {
          revealedTerritoriesLayer
            .selectAll('path')
            .attr('stroke-width', getStrokeWidth(0.6))
        }

        // Taille constante des marqueurs à l'écran.
        if (revealedMarkersLayer) {
          const markerRadius = 4.5 / currentZoomScale

          revealedMarkersLayer
            .selectAll('.marker-core')
            .attr('r', markerRadius)
            .attr('stroke-width', 1.2 / currentZoomScale)

          revealedMarkersLayer
            .selectAll('.marker-glow')
            .attr('r', markerRadius * 1.35)
            .attr('stroke-width', 2 / currentZoomScale)

          revealedMarkersLayer
            .selectAll('.marker-halo')
            .attr('r', markerRadius * 1.9)
            .attr('stroke-width', 3 / currentZoomScale)
        }

        // Visibilité progressive des contours départementaux.
        if (worldGeoJSON) {
          const minScale = initialScale * 0.077

          const opacity = d3.scaleLinear()
            .domain([
              minScale,
              initialScale * 3
            ])
            .range([0.05, 1])
            .clamp(true)

          paths.attr(
            'stroke-opacity',
            opacity(event.transform.k)
          )

          const atMinimumZoom =
            event.transform.k <= minScale + 0.001

          svg.style(
            'cursor',
            atMinimumZoom ? 'default' : 'grab'
          )
        }
      })

    // ==============================
    // ACTIVATION DU ZOOM
    // ==============================

    svg
      .call(zoom)
      .on('dblclick.zoom', null)

      // Dézoom centré sur le cadre.
      .on('wheel.zoom', function (event) {
        event.preventDefault()

        const factor = Math.pow(
          2,
          -event.deltaY * 0.002
        )

        const zoomIn = event.deltaY < 0

        const minScale = initialScale * 0.077
        const currentTransform = d3.zoomTransform(this)
        const targetScale = currentTransform.k * factor

        // Retour au zoom minimal : recentrage du monde.
        if (!zoomIn && targetScale <= minScale) {
          const centerX =
            (worldBounds[0][0] + worldBounds[1][0]) / 2

          const centerY =
            (worldBounds[0][1] + worldBounds[1][1]) / 2

          const centeredTransform = d3.zoomIdentity
            .translate(
              width / 2 - minScale * centerX,
              height / 2 - minScale * centerY
            )
            .scale(minScale)

          zoom.transform(
            d3.select(this),
            centeredTransform
          )

          return
        }

        // Zoom avant vers le curseur.
        // Dézoom arrière vers le centre du cadre.
        const position = zoomIn
          ? d3.pointer(event, this)
          : [width / 2, height / 2]

        zoom.scaleBy(
          d3.select(this),
          factor,
          position
        )
      })

    // Application du cadrage initial une seule fois.
    if (worldGeoJSON) {
      svg.call(zoom.transform, initialTransform)
    }
  }

  // ==============================
  // MARQUEURS DES ÎLES POLYNÉSIENNES
  // ==============================

  if (isFrenchPolynesia) {
    const islands = geojson.features.flatMap(feature =>
      feature.geometry.type === 'MultiPolygon'
        ? feature.geometry.coordinates.map(coordinates => ({
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'Polygon',
              coordinates
            }
          }))
        : []
    )

    const smallIslands = islands.filter(
      island => path.area(island) < 100
    )

    mapLayer
      .append('g')
      .attr('class', 'island-markers')
      .selectAll('circle')
      .data(smallIslands)
      .join('circle')
      .attr('cx', island => path.centroid(island)[0])
      .attr('cy', island => path.centroid(island)[1])
      .attr('r', 5)
      .attr('fill', 'var(--map-island-marker)')
  }

  return svg
}
