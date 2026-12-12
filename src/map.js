
import * as d3 from 'd3'

// ==============================
// VARIABLES
// ==============================

let mapInstanceCounter = 0

export function createMap(container, geojson, options = {}) {
  const {
    interactive = false,
    zoomable = false,
    projectionType = 'mercator',
    featureFill = null,
    onFeatureHover = null,
    paddingX = 45,
    paddingY = 35,
    worldGeoJSON = null,
    revealedGeoJSON = null
  } = options

  const width = 900
  const height = 600

  const isFrenchPolynesia =
    geojson.features.length === 1 &&
    geojson.features[0].properties.code === '987'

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

  const svg = d3
    .select(container)
    .append('svg')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('width', '100%')
    .attr('height', '100%')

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

  if (worldGeoJSON) {
    const areas = worldGeoJSON.features.map(feature =>
      d3.geoArea(feature)
    )

    console.log(
      'SURFACE DU PREMIER TERRITOIRE :',
      areas[0]
    )

    console.log(
      'TERRITOIRES AVEC SURFACE SUPÉRIEURE À 2π :',
      areas.filter(area => area > 2 * Math.PI).length
    )

    console.log(
      'SURFACE MIN / MAX :',
      Math.min(...areas),
      Math.max(...areas)
    )
  }

  // ==============================
  // GROUPE COMMUN DES CARTES
  // ==============================

  const mapLayer = svg
    .append('g')
    .attr('class', 'map-zoom-layer')

  let fogRevealLayer = null
  let revealedTerritoriesLayer = null
  let revealedMarkersLayer = null

  // ==============================
  // COUCHE MONDIALE
  // ==============================

  if (worldGeoJSON) {
    mapLayer
      .append('g')
      .attr('class', 'world-map')
      .selectAll('path')
      .data(worldGeoJSON.features)
      .join('path')
      .attr('d', path)
      .attr('fill', '#b9b5aa')
      .attr('stroke', '#77766f')
      .attr('stroke-width', 0.65)
      .attr('stroke-opacity', 1)
      .attr('stroke-linejoin', 'round')
      .attr('vector-effect', 'non-scaling-stroke')
  }

  // ==============================
  // BROUILLARD DE GUERRE
  // ==============================

  if (worldGeoJSON) {
    const fogOpacity = 0.10
    const fogColor = 'var(--map-fog-fill)'

    const fogMaskId = `geoquiz-fog-mask-${++mapInstanceCounter}`
    const fogPatternId = `geoquiz-fog-pattern-${mapInstanceCounter}`

    const fogBounds = {
      x: -10000,
      y: -10000,
      width: 20900,
      height: 20600
    }

    const defs = svg.append('defs')

    // Masque : blanc = brouillard visible, noir = zone révélée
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

    // Zones révélées
    fogRevealLayer = fogMask
      .append('g')
      .attr('class', 'fog-revealed-areas')

    if (revealedGeoJSON) {
      fogRevealLayer
        .selectAll('path')
        .data(revealedGeoJSON.features)
        .join('path')
        .attr('d', path)
        .attr('fill', 'black')
        .attr('stroke', 'none')
    }

    // Motif discret du brouillard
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
      .attr('stroke', '#e4e5e3')
      .attr('stroke-width', 1)
      .attr('opacity', 0.16)

    fogPattern
      .append('circle')
      .attr('cx', 18)
      .attr('cy', 19)
      .attr('r', 1.2)
      .attr('fill', '#f0f0ed')
      .attr('opacity', 0.22)

    fogPattern
      .append('circle')
      .attr('cx', 65)
      .attr('cy', 57)
      .attr('r', 1)
      .attr('fill', '#f0f0ed')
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
      .attr('fill-opacity', fogOpacity)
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
      .attr('opacity', 0.12)
      .attr('mask', `url(#${fogMaskId})`)
      .attr('pointer-events', 'none')

    // ==============================
    // TERRITOIRES FRANÇAIS SUPPLÉMENTAIRES
    // ==============================

    if (revealedGeoJSON) {
      const currentCodes = new Set(
        geojson.features.map(feature => feature.properties.code)
      )

      const additionalTerritories = revealedGeoJSON.features.filter(
        feature => !currentCodes.has(feature.properties.code)
      )

      revealedTerritoriesLayer = svg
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
        .attr('stroke-width', getStrokeWidth(0.6))

      // Marqueurs des petits territoires et archipels
      const forcedMarkers = {
        '973': 1,
        '984': 2,
        '986': 2,
        '988': 1
      }

      const markerData = []

      additionalTerritories.forEach(feature => {
        const code = String(feature.properties.code)
        const forcedCount = forcedMarkers[code] || 0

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

        islands.sort((a, b) => path.area(b) - path.area(a))

        const count = forcedCount > 0
          ? Math.min(forcedCount, islands.length)
          : path.area(feature) < 4
            ? Math.min(1, islands.length)
            : 0

        islands.slice(0, count).forEach(island => {
          const point = path.centroid(island)

          if (
            Number.isFinite(point[0]) &&
            Number.isFinite(point[1])
          ) {
            markerData.push({
              code,
              point
            })
          }
        })
      })

      // Marqueur supplémentaire sur l'archipel Crozet
      const crozetPoint = path.projection()([51.7, -46.4])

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

      revealedMarkersLayer = svg
        .append('g')
        .attr('class', 'revealed-territory-markers')
        .attr('pointer-events', 'none')

      // Cercles pour les autres territoires
      // Les TAAF et Wallis-et-Futuna sont exclus
      revealedMarkersLayer
        .selectAll('circle')
        .data(
          markerData.filter(
            item => item.code !== '984' && item.code !== '986'
          )
        )
        .join('circle')
        .attr('cx', item => item.point[0])
        .attr('cy', item => item.point[1])
        .attr('r', 4.5)
        .attr('fill', 'var(--map-department-fill)')
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.2)

      // Losanges pour les TAAF
      // Carrés pour Wallis-et-Futuna
      revealedMarkersLayer
        .selectAll('rect')
        .data(
          markerData.filter(
            item => item.code === '984' || item.code === '986'
          )
        )
        .join('rect')
        .attr('x', item => item.point[0] - 4)
        .attr('y', item => item.point[1] - 4)
        .attr('width', 8)
        .attr('height', 8)
        .attr('transform', item =>
          item.code === '984'
            ? `rotate(45 ${item.point[0]} ${item.point[1]})`
            : null
        )
        .attr('fill', 'var(--map-department-fill)')
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.2)
    }
  }

  // ==============================
  // COUCHE DES DÉPARTEMENTS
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
    .attr('stroke-width', getStrokeWidth(0.6))

  console.log(
    'CHEMINS MONDE :',
    mapLayer.selectAll('.world-map path').size()
  )

  console.log(
    'PREMIER CHEMIN SVG :',
    mapLayer.select('.world-map path').attr('d')?.slice(0, 200)
  )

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

    function highlight(featureElement) {
      resetHighlights()

      d3.select(featureElement)
        .raise()
        .attr('fill', 'var(--map-hover-fill)')
        .attr('stroke', 'var(--map-hover-stroke)')
        .attr('stroke-width', getStrokeWidth(0.8))
    }

    paths
      .on('pointerenter', function (event, feature) {
        highlight(this)

        if (onFeatureHover) {
          onFeatureHover(feature.properties.nom)
        }
      })
      .on('pointerleave', function () {
        resetHighlights()

        if (onFeatureHover) {
          onFeatureHover(null)
        }
      })
  }

  // ==============================
  // ZOOM ET DÉZOOM
  // ==============================

  if (zoomable) {
    let initialScale = 1
    let initialTransform = d3.zoomIdentity

    // Cadrage initial sur la France
    if (worldGeoJSON) {
      const bounds = path.bounds(geojson)

      const franceWidth = bounds[1][0] - bounds[0][0]
      const franceHeight = bounds[1][1] - bounds[0][1]

      const centerX = (bounds[0][0] + bounds[1][0]) / 2
      const centerY = (bounds[0][1] + bounds[1][1]) / 2

      const availableWidth = width - paddingX * 2
      const availableHeight = height - paddingY * 2

      initialScale = Math.min(
        availableWidth / franceWidth,
        availableHeight / franceHeight
      ) * 0.9

      initialTransform = d3.zoomIdentity
        .translate(
          width / 2 - initialScale * centerX,
          height / 2 - initialScale * centerY
        )
        .scale(initialScale)
    }

    // Limites géographiques du monde
    const worldBounds = worldGeoJSON
      ? path.bounds(worldGeoJSON)
      : null

    const horizontalMargin = 25
    const verticalMargin = 25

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

      // Empêcher la carte de sortir du cadre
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
            (width - worldWidth) / 2 -
            worldBounds[0][0] * k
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
            (height - worldHeight) / 2 -
            worldBounds[0][1] * k
        }

        return d3.zoomIdentity
          .translate(x, y)
          .scale(k)
      })

      // Mise à jour pendant le zoom
      .on('zoom', event => {
        currentZoomScale = event.transform.k

        mapLayer.attr('transform', event.transform)

        if (fogRevealLayer) {
          fogRevealLayer.attr('transform', event.transform)
        }

        if (revealedTerritoriesLayer) {
          revealedTerritoriesLayer
            .attr('transform', event.transform)
            .selectAll('path')
            .attr('stroke-width', getStrokeWidth(0.6))
        }

        if (revealedMarkersLayer) {
          revealedMarkersLayer
            .attr('transform', event.transform)

          // Taille constante des cercles
          revealedMarkersLayer
            .selectAll('circle')
            .attr('r', 4.5 / currentZoomScale)
            .attr('stroke-width', 1.2 / currentZoomScale)

          // Taille constante des losanges et des carrés
          revealedMarkersLayer
            .selectAll('rect')
            .attr('x', item =>
              item.point[0] - 4 / currentZoomScale
            )
            .attr('y', item =>
              item.point[1] - 4 / currentZoomScale
            )
            .attr('width', 8 / currentZoomScale)
            .attr('height', 8 / currentZoomScale)
            .attr('transform', item =>
              item.code === '984'
                ? `rotate(45 ${item.point[0]} ${item.point[1]})`
                : null
            )
            .attr('stroke-width', 1.2 / currentZoomScale)
        }

        paths.attr(
          'stroke-width',
          getStrokeWidth(0.6)
        )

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

    // Activation du zoom
    svg
      .call(zoom)
      .on('dblclick.zoom', null)

      // Zoom ciblé à la souris, dézoom centré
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

        const position = zoomIn
          ? d3.pointer(event, this)
          : [width / 2, height / 2]

        zoom.scaleBy(
          d3.select(this),
          factor,
          position
        )
      })

    // Cadrage initial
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
