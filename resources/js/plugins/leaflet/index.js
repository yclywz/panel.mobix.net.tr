import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import 'leaflet-fullscreen';
import 'leaflet-fullscreen/dist/leaflet.fullscreen.css';
import markerIconPath from './images/marker-icon.png';
import markerShadowPath from './images/marker-shadow.png';

export class MxMap {
    constructor(mapField) {
        this.map = null;
        this.marker = null;
        this.curLocation = [39.920269337633975, 32.85375595092774];
        this.markerIcon = null;
        this.lat = null;
        this.lon = null;
        this.mapField = mapField;
        this.detail = {}; // Marker popup için gerekli detayları tutar
        this.markersArray = []; // Çoklu marker'ları tutar
        this.clusterGroup = null; // Marker kümelemesi için
    }

    initializeMap() {
        if (this.map) {
            this.map.off();
            this.map.remove();
            this.map = null;
        }

        this.markerIcon = L.icon({
            iconSize: [25, 41],
            iconAnchor: [10, 41],
            popupAnchor: [2, -40],
            iconUrl: markerIconPath,
            shadowUrl: markerShadowPath
        });

        this.map = L.map(this.mapField, {
            minZoom: 4,
            maxZoom: 20,
            scrollWheelZoom: false,
            zoomControl: true,
            fullscreenControl: true,
        }).setView(this.curLocation, 5);
        this.map.attributionControl.setPrefix(false);

        // Kümeleme (Cluster) grubunu haritaya ekle
        this.clusterGroup = L.markerClusterGroup({
            spiderfyOnMaxZoom: true,
            showCoverageOnHover: false,
            zoomToBoundsOnClick: true,
            disableClusteringAtZoom: 15 // Bu yakınlığa gelindiğinde kümeler ayrılır
        });
        this.map.addLayer(this.clusterGroup);

        const baseLayers = {};
        const overlays = {};

        const layers = L.control.layers(baseLayers, overlays, {
            collapsed: true
        }).addTo(this.map);

        layers.addBaseLayer(L.tileLayer(
            'https://mts{s}.google.com/vt/hl=tr&x={x}&y={y}&z={z}', {
                maxZoom: 20,
                subdomains: "0123",
                isElliptical: false,
                minZoom: 0,
                attribution: 'MX MAP'
            }
        ).addTo(this.map), 'Harita');

        layers.addBaseLayer(L.tileLayer(
            'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
                maxZoom: 20,
                subdomains: "0123",
                isElliptical: false,
                minZoom: 0,
                attribution: 'MX MAP'
            }
        ), 'Uydu');

        // ✅ Tile'ların yüklenmesi için invalidateSize geciktir
        setTimeout(() => {
            this.map.invalidateSize();
        }, 300);
    }

    markerChange(position, draggable = false, zoom = 18) {
        if (this.marker) {
            this.map.removeLayer(this.marker);
        }

        this.marker = L.marker(position, {
            draggable: draggable,
            icon: this.markerIcon
        });

        this.marker.on('dragend', (event) => {
            const position = event.target.getLatLng();
            this.lat = position.lat;
            this.lon = position.lng;
        });

        this.map.addLayer(this.marker);
        this.map.setView(position, zoom);
        this.map.invalidateSize();
    }

    markerStart(position, detail = {}, draggable = false, zoom = 18) {
        if (this.marker) {
            this.map.removeLayer(this.marker);
        }

        this.detail = detail; // Detayları sınıf özelliğine ata

        const lat = Array.isArray(position) ? position[0] : position.lat;
        const lng = Array.isArray(position) ? position[1] : (position.lng ?? position.lon);

        this.marker = L.marker(position, {
            draggable: draggable,
            icon: this.markerIcon
        });

        this.marker.on('dragend', (event) => {
            const pos = event.target.getLatLng();
            this.lat = pos.lat;
            this.lon = pos.lng;
            this._updatePopup(pos.lat, pos.lng);
        });

        this.marker.bindPopup(this._buildPopupContent(lat, lng), { closeButton: true });

        this.marker.on('popupopen', () => {
            const closeBtn = document.querySelector('.leaflet-popup-close-button');
            if (closeBtn) {
                closeBtn.removeAttribute('href');
                closeBtn.style.cursor = 'pointer';
            }
        });

        this.marker.on('popupclose', () => {
            history.replaceState(null, null, window.location.pathname + window.location.search);
        });

        this.marker.on('click', () => this.marker.openPopup());

        this.map.addLayer(this.marker);
        this.map.setView(position, zoom);
        this.map.invalidateSize();
    }

    markersStart(locations, zoom = 6) {
        if (!this.map) return;

        // Eski kümeleri ve markerları temizle
        if (this.clusterGroup) {
            this.clusterGroup.clearLayers();
        }
        this.markersArray = [];

        const bounds = [];

        locations.forEach(loc => {
            const position = loc.position;
            const detail = loc.detail || {};

            if (!position || position.length < 2 || !position[0] || !position[1]) return;

            const lat = position[0];
            const lng = position[1];

            const marker = L.marker(position, {
                icon: this.markerIcon
            });

            marker.bindPopup(this._buildPopupContentObj(lat, lng, detail), { closeButton: true });

            marker.on('popupopen', () => {
                const closeBtn = document.querySelector('.leaflet-popup-close-button');
                if (closeBtn) {
                    closeBtn.removeAttribute('href');
                    closeBtn.style.cursor = 'pointer';
                }
            });

            marker.on('click', () => marker.openPopup());

            this.clusterGroup.addLayer(marker); // Haritaya değil cluster grubuna ekliyoruz
            this.markersArray.push(marker);
            bounds.push(position);
        });

        if (bounds.length > 0) {
            this.map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
        } else {
            this.map.setView(this.curLocation, 5);
        }
        this.map.invalidateSize();
    }

    _buildPopupContent(lat, lng) {
        const latNum = parseFloat(lat);
        const lngNum = parseFloat(lng);

        const google = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
        const yandex = `https://yandex.com/maps/?rtext=~${lat},${lng}&rtt=auto`;
        const bing   = `https://www.bing.com/maps/default.aspx?rtp=~pos.${lat}_${lng}`;

        // Detay objesindeki verilerin varlığını kontrol et (undefined hatalarını önlemek için)
        const name = this.detail?.name || 'Bilinmeyen Yer';
        const address = this.detail?.address || '';
        const town = this.detail?.town?.name || '';
        const city = this.detail?.city?.name || '';
        const country = this.detail?.country?.name || '';
        const fullAddress = [address, town, city, country].filter(Boolean).join('/');

        return `
        <div style="min-width:180px; font-family:sans-serif; font-size:13px;">
            <div class="mb-2">
                <div style="font-weight:bold; margin-bottom:4px;">${name}</div>
                <div>${fullAddress}</div>
            </div>
            <div style="display:flex; flex-direction:column; gap:6px;">
                <a href="${google}" target="_blank" rel="noopener"
                   style="padding:6px 10px; background:#4285F4; color:#fff; border-radius:6px; text-decoration:none; text-align:center;">
                    Google Maps
                </a>
                <a href="${yandex}" target="_blank" rel="noopener"
                   style="padding:6px 10px; background:#FC3F1D; color:#fff; border-radius:6px; text-decoration:none; text-align:center;">
                    Yandex Maps
                </a>
                <a href="${bing}" target="_blank" rel="noopener"
                   style="padding:6px 10px; background:#008272; color:#fff; border-radius:6px; text-decoration:none; text-align:center;">
                    Bing Maps
                </a>
            </div>
        </div>
        `;
    }

    _buildPopupContentObj(lat, lng, detail) {
        const google = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
        const yandex = `https://yandex.com/maps/?rtext=~${lat},${lng}&rtt=auto`;
        const bing   = `https://www.bing.com/maps/default.aspx?rtp=~pos.${lat}_${lng}`;

        const name = detail?.name || 'Bilinmeyen Yer';
        const address = detail?.address || '';
        const town = detail?.town?.name || '';
        const city = detail?.city?.name || '';
        const country = detail?.country?.name || '';
        const fullAddress = [address, town, city, country].filter(Boolean).join(' / ');

        return `
        <div style="min-width:180px; font-family:sans-serif; font-size:13px;">
            <div style="margin-bottom:10px;">
                <div style="font-weight:bold; margin-bottom:4px; color:#334155;">${name}</div>
                <div style="font-size:11px; color:#64748b;">${fullAddress}</div>
            </div>
            <div style="display:flex; flex-direction:column; gap:6px;">
                <a href="${google}" target="_blank" rel="noopener"
                   style="padding:6px 10px; background:#4285F4; color:#fff; border-radius:6px; text-decoration:none; text-align:center; font-weight:bold; font-size:12px;">
                    Google Maps
                </a>
            </div>
        </div>
        `;
    }

    _updatePopup(lat, lng) {
        if (this.marker) {
            this.marker.setPopupContent(this._buildPopupContent(lat, lng));
        }
    }

    async getAddress(address) {
        const response = await fetch(`https://google-maps-geocoding3.p.rapidapi.com/geocode?address=${encodeURIComponent(address)}`,{
            method: 'GET',
            headers: {
                'x-rapidapi-key': '223bbb08femsh1173f56bce169c2p10420fjsnde32fb468624',
                'x-rapidapi-host': 'google-maps-geocoding3.p.rapidapi.com'
            }
        });

        const data = await response.json();

        if (data.status == 'success') {
            return [data.latitude,data.longitude];
        } else {
            throw new Error('Address not found');
        }
    }

    async getReverseAddress(corrdinate) {
        const response = await fetch(`https://google-maps-geocoding3.p.rapidapi.com/reversegeocode?lat=${corrdinate.lat}&long=-${corrdinate.lon}`,{
            method: 'GET',
            headers: {
                'x-rapidapi-key': '223bbb08femsh1173f56bce169c2p10420fjsnde32fb468624',
                'x-rapidapi-host': 'google-maps-geocoding3.p.rapidapi.com'
            }
        });

        const data = await response.json();

        return {address : data.resourceSets[0].resources[0].address , bbox : data.resourceSets[0].resources[0].bbox};
    }

    destroyMap() {
        if(this.map){
            if (this.marker) {
                this.map.removeLayer(this.marker);
            }
            if (this.clusterGroup) {
                this.clusterGroup.clearLayers();
            }
            this.markersArray = [];
            this.map.setView(this.curLocation, 5);
            this.map.invalidateSize();
        }
    }
}
