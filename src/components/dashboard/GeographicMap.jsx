import { useState, useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { seattleTheme, applyCardStyle } from '../../styles/seattleTheme'

export default function GeographicMap({ data }) {
  const [selectedNeighborhood, setSelectedNeighborhood] = useState(null)
  const [map, setMap] = useState(null)
  const seattleCenter = [47.6062, -122.3321]

  const filteredCoordinates = selectedNeighborhood
    ? data.coordinates.filter(c => c.neighborhood === selectedNeighborhood)
    : data.coordinates

  useEffect(() => {
    if (!map) return
    if (selectedNeighborhood) {
      const targets = data.coordinates.filter(c => c.neighborhood === selectedNeighborhood)
      if (targets.length) {
        const bounds = targets.map(c => [c.lat, c.lon])
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 })
      }
    } else {
      map.setView(seattleCenter, 12)
    }
  }, [selectedNeighborhood, map, data.coordinates])

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.icon}>🗺️</span>
        <h2 style={styles.title}>Geographic Distribution</h2>
      </div>

      <div style={styles.neighborhoodGrid}>
        {data.neighborhoods.slice(0, 6).map(neighborhood => (
          <button
            key={neighborhood.neighborhood}
            style={{
              ...styles.neighborhoodCard,
              ...(selectedNeighborhood === neighborhood.neighborhood
                ? styles.neighborhoodCardActive
                : {}),
            }}
            onClick={() =>
              setSelectedNeighborhood(prev =>
                prev === neighborhood.neighborhood ? null : neighborhood.neighborhood
              )
            }
          >
            <div style={styles.neighborhoodName}>{neighborhood.neighborhood}</div>
            <div style={styles.neighborhoodCount}>{neighborhood.count}</div>
            <div style={styles.neighborhoodPercentage}>{neighborhood.percentage}%</div>
          </button>
        ))}
      </div>

      <div style={styles.mapContainer}>
        <MapContainer center={seattleCenter} zoom={12} style={styles.leafletMap} ref={setMap}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {filteredCoordinates.map((coord, idx) => (
            <CircleMarker
              key={`${coord.neighborhood}-${idx}`}
              center={[coord.lat, coord.lon]}
              radius={8}
              fillColor={getNeighborhoodColor(coord.neighborhood)}
              color="#fff"
              weight={2}
              opacity={1}
              fillOpacity={0.85}
            >
              <Popup>
                <div style={styles.popup}>
                  <strong style={{ color: getNeighborhoodColor(coord.neighborhood) }}>
                    {coord.neighborhood}
                  </strong>
                  <div style={styles.popupAddress}>{coord.address}</div>
                  {coord.topics.length > 0 && (
                    <div style={styles.popupTopics}>
                      Topics: {coord.topics.map(formatTopic).join(', ')}
                    </div>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>

      <div style={styles.zoneSection}>
        <h3 style={styles.sectionTitle}>Zoning Distribution</h3>
        <div style={styles.zoneList}>
          {data.zones.map(zone => (
            <div key={zone.zone} style={styles.zoneItem}>
              <div style={styles.zoneHeader}>
                <span style={styles.zoneName}>{zone.zone}</span>
                <span style={styles.zonePercentage}>{zone.percentage}%</span>
              </div>
              <div style={styles.zoneBar}>
                <div
                  style={{
                    ...styles.zoneBarFill,
                    width: `${zone.percentage}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function getNeighborhoodColor(name) {
  const palette = {
    'Capitol Hill': '#0F8A6B',
    Ballard: '#1F7EA8',
    Fremont: '#F2C14E',
    'Queen Anne': '#F59F6C',
    Wallingford: '#9F7AEA',
    'University District': '#38B2AC',
    'Green Lake': '#2F855A',
    'West Seattle': '#ED64A6',
    'Beacon Hill': '#C05621',
    Magnolia: '#667EEA',
  }
  return palette[name] || seattleTheme.colors.accentBlue
}

function formatTopic(topic) {
  const formatted = {
    adu: 'ADU',
    permits: 'Permits',
    trees: 'Trees',
    setbacks: 'Setbacks',
    parking: 'Parking',
    height: 'Height',
    enforcement: 'Enforcement',
    shoreline: 'Shoreline',
  }
  return formatted[topic] || topic
}

const styles = {
  container: applyCardStyle(),
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '20px',
  },
  icon: {
    fontSize: '24px',
  },
  title: {
    fontSize: '20px',
    fontWeight: 700,
    color: seattleTheme.colors.navy,
    margin: 0,
    fontFamily: seattleTheme.fonts.heading,
  },
  neighborhoodGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '12px',
    marginBottom: '20px',
  },
  neighborhoodCard: {
    border: `1px solid ${seattleTheme.colors.border}`,
    borderRadius: '12px',
    backgroundColor: seattleTheme.colors.sky,
    padding: '12px',
    textAlign: 'center',
    cursor: 'pointer',
    color: seattleTheme.colors.slate,
    transition: 'transform 0.2s ease, border-color 0.2s ease',
  },
  neighborhoodCardActive: {
    borderColor: seattleTheme.colors.accentBlue,
    backgroundColor: '#fff',
    transform: 'translateY(-2px)',
  },
  neighborhoodName: {
    fontSize: '14px',
    marginBottom: '2px',
  },
  neighborhoodCount: {
    fontSize: '20px',
    fontWeight: 700,
    color: seattleTheme.colors.navy,
  },
  neighborhoodPercentage: {
    fontSize: '12px',
    color: seattleTheme.colors.muted,
  },
  mapContainer: {
    borderRadius: '18px',
    overflow: 'hidden',
    border: `1px solid ${seattleTheme.colors.border}`,
    boxShadow: seattleTheme.shadows.card,
    marginBottom: '24px',
  },
  leafletMap: {
    height: '360px',
    width: '100%',
  },
  zoneSection: {
    marginTop: '12px',
  },
  sectionTitle: {
    fontSize: '16px',
    fontWeight: 600,
    color: seattleTheme.colors.slate,
    marginBottom: '12px',
  },
  zoneList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  zoneItem: {
    padding: '10px',
    backgroundColor: seattleTheme.colors.sky,
    borderRadius: '10px',
    border: `1px solid ${seattleTheme.colors.border}`,
  },
  zoneHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '6px',
  },
  zoneName: {
    fontWeight: 600,
    color: seattleTheme.colors.slate,
  },
  zonePercentage: {
    color: seattleTheme.colors.muted,
  },
  zoneBar: {
    width: '100%',
    height: '8px',
    backgroundColor: '#dfe8ef',
    borderRadius: '4px',
  },
  zoneBarFill: {
    height: '100%',
    backgroundColor: seattleTheme.colors.accentTeal,
    borderRadius: '4px',
  },
  popup: {
    fontSize: '13px',
    color: seattleTheme.colors.slate,
  },
  popupAddress: {
    color: seattleTheme.colors.muted,
  },
  popupTopics: {
    marginTop: '6px',
    color: seattleTheme.colors.accentBlue,
  },
}

