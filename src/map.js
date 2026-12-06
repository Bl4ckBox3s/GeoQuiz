
import * as d3 from 'd3';

export function createMap(container, geojson, options = {}) {
  const {
    interactive = false,
    idfDepartments = null,
    onFeatureHover = null,
    paddingX = 45,
    paddingY = 35,
  } = options;

  const width = 900;
  const height = 600;

  const isFrenchPolynesia =
    geojson.features.length === 1 &&
    geojson.features[0].properties.code === '987';

    const baseFill = isFrenchPolynesia
    ? 'var(--map-island-fill)'
    : 'var(--map-department-fill)';

    const baseStroke = isFrenchPolynesia
    ? 'var(--map-island-stroke)'
    : 'var(--map-department-stroke)';
    const baseStrokeWidth = isFrenchPolynesia ? 4 : 1.2;

    const svg = d3
    .select(container)
    .append('svg')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('width', '100%')
    .attr('height', '100%');

  const projection = d3
    .geoMercator()
    .fitExtent(
      [
        [paddingX, paddingY],
        [width - paddingX, height - paddingY],
      ],
      geojson
    );

  if (isFrenchPolynesia) {
    projection.scale(projection.scale() * 2.2);
  }

  const path = d3.geoPath().projection(projection);

  const paths = svg
    .append('g')
    .attr('class', 'departments')
    .selectAll('path')
    .data(geojson.features)
    .join('path')
    .attr('d', path)
    .attr('fill', baseFill)
    .attr('stroke', baseStroke)
    .attr('stroke-width', baseStrokeWidth);

  
  // Survol des territoires : un seul département actif à la fois
  if (interactive) {
    function resetHighlights() {
      paths
        .attr('fill', baseFill)
        .attr('stroke', baseStroke)
        .attr('stroke-width', baseStrokeWidth);
    }

    function highlight(featureElement) {
      resetHighlights();

      d3.select(featureElement)
        .raise()
        .attr('fill', 'var(--map-hover-fill)')
        .attr('stroke', 'var(--map-hover-stroke)')
        .attr('stroke-width', 2);
    }

    paths
      .filter(feature => feature.properties.code !== 'IDF')
      .on('pointerenter', function (event, feature) {
        highlight(this);

        if (onFeatureHover) {
          onFeatureHover(feature.properties.nom);
        }
      })
      .on('pointerleave', function () {
        resetHighlights();

        if (onFeatureHover) {
          onFeatureHover(null);
        }
      });
  }

  // Fenêtre spéciale pour l'Île-de-France
  if (interactive && idfDepartments) {
    let hideTimer;

    const popup = d3
      .select(container)
      .append('div')
      .attr('class', 'idf-popup')
      .style('display', 'none');

    popup
      .append('div')
      .attr('class', 'idf-popup-header')
      .html(`
        <div>
          <strong>Île-de-France</strong>
        </div>
      `);

    const miniMap = popup
      .append('div')
      .attr('class', 'idf-popup-map');

    function showPopup() {
      clearTimeout(hideTimer);
      popup.style('display', 'block');

      requestAnimationFrame(() => {
        const idfFeature = paths
          .filter(feature => feature.properties.code === 'IDF')
          .datum();

        if (!idfFeature) return;

        const center = path.centroid(idfFeature);

        const svgRect = svg.node().getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();

        const x =
          svgRect.left -
          containerRect.left +
          center[0] * (svgRect.width / width);

        const y =
          svgRect.top -
          containerRect.top +
          center[1] * (svgRect.height / height);

        const popupWidth = popup.node().offsetWidth;

        const left = Math.max(
          popupWidth / 2 + 8,
          Math.min(containerRect.width - popupWidth / 2 - 8, x)
        );

        popup
          .style('left', `${left}px`)
          .style('top', `${Math.max(10, y + 100)}px`);
      });
    }

    function hidePopup() {
      hideTimer = setTimeout(() => {
        popup.style('display', 'none');
      }, 120);
    }

    // Permet de passer de la carte à la fenêtre sans la fermer
    popup
      .on('pointerenter', () => clearTimeout(hideTimer))
      .on('pointerleave', hidePopup);

    // Mini-carte contenant les 8 vrais départements
    createMap(miniMap.node(), idfDepartments, {
      interactive: true,
      paddingX: 12,
      paddingY: 12,
    });

    // Survol du bloc Île-de-France sur la carte principale
    paths
      .filter(feature => feature.properties.code === 'IDF')
      .on('pointerenter', function () {
        d3.select(this)
          .raise()
          .attr('fill', '#719987')
          .attr('stroke', '#315e4b')
          .attr('stroke-width', 2);

        showPopup();
      })
      .on('pointerleave', function () {
        d3.select(this)
          .attr('fill', baseFill)
          .attr('stroke', baseStroke)
          .attr('stroke-width', baseStrokeWidth);

        hidePopup();
      });
  }

  // Marqueurs supplémentaires pour les petites îles polynésiennes
  if (isFrenchPolynesia) {
    const islands = geojson.features.flatMap(feature =>
      feature.geometry.type === 'MultiPolygon'
        ? feature.geometry.coordinates.map(coordinates => ({
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'Polygon',
              coordinates,
            },
          }))
        : []
    );

    const smallIslands = islands.filter(
      island => path.area(island) < 100
    );

    svg
      .append('g')
      .attr('class', 'island-markers')
      .selectAll('circle')
      .data(smallIslands)
      .join('circle')
      .attr('cx', island => path.centroid(island)[0])
      .attr('cy', island => path.centroid(island)[1])
      .attr('r', 5)
      .attr('fill', 'var(--map-hover-stroke)');
  }

  return svg;
}
