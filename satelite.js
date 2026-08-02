function inicializarMapaNDVI(lat, lon) {
    if (!document.getElementById('mapa-ndvi')) return;

    const mapa = L.map('mapa-ndvi').setView([lat, lon], 14);

    // 1. Capa Satélite Base (Google)
    const sateliteBase = L.tileLayer('https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains:['mt0','mt1','mt2','mt3'],
        attribution: 'Alerta SAF Satelital'
    }).addTo(mapa);

    // 2. CAPA NDVI FORZADA (Cálculo matemático directo)
    // Este script calcula: (Infrarrojo Cercano - Rojo) / (Infrarrojo Cercano + Rojo)
    const scriptColores = btoa(`
        let ndvi = (B08 - B04) / (B08 + B04);
        if (ndvi <= 0.2) return [0.8, 0.2, 0.2, 1]; // ROJO (Deficiencia/Suelo)
        if (ndvi <= 0.4) return [0.9, 0.9, 0.2, 1]; // AMARILLO (Medio)
        return [0.1, 0.6, 0.1, 1]; // VERDE (Nitrógeno OK)
    `);

    const urlSentinel = `https://services.sentinel-hub.com/ogc/wms/cd109c1c-3981-4d76-a01e-4c83af6f8081?evalscript=${scriptColores}`;

    const capaNDVI = L.tileLayer.wms(urlSentinel, {
        layers: 'NDVI',
        format: 'image/png',
        transparent: true,
        version: '1.3.0',
        attribution: "Sentinel Hub / Alerta SAF",
        opacity: 0.8
    });

    const opcionesMapas = {
        "Vista Satélite": sateliteBase,
        "Salud Vegetal (NDVI)": capaNDVI
    };

    L.control.layers(null, opcionesMapas, { collapsed: false }).addTo(mapa);

    // 3. Herramienta de Clic
    mapa.on('click', function(e) {
        mapa.eachLayer(function(layer) {
            if (layer instanceof L.Circle) mapa.removeLayer(layer);
        });

        L.circle(e.latlng, {
            color: '#28a745',
            fillColor: '#28a745',
            fillOpacity: 0.4,
            radius: 150 
        }).addTo(mapa).bindPopup(`
            <b>Área de Muestreo</b><br>
            Lat: ${e.latlng.lat.toFixed(5)}<br>
            Lon: ${e.latlng.lng.toFixed(5)}<br>
            <button onclick="toggleBitacora()" style="margin-top:10px; cursor:pointer;">📝 Registrar Hallazgo</button>
        `).openPopup();
        
        const campoUbicacion = document.getElementById('campo-ubicacion');
        if(campoUbicacion) campoUbicacion.value = `Coordenadas: ${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`;
    });
}