// --- 1. CONFIGURACIÓN DE LLAVES ---
const KEY_TOMORROW = "Li6JSvOiUITiRHjSLZzQg6g3RPZUvJ0I";    
const KEY_OPENWEATHER = "88c3e89034bb0a44364aa287ead3fdc5"; 

// --- 2. MEMORIA DE LA APP ---
let ultimoClima = null;      
let perfilUsuario = null;    
let milatitud = null;    
let milongitud = null;   

const panelClima = document.getElementById("panel-clima");
const panelAccion = document.getElementById("panel-accion");

// --- 3. ARRANQUE (GEOLOCALIZACIÓN CON MEMORIA) ---
function iniciarApp() {
    // 1. MEMORIA: Si ya tenemos coordenadas guardadas
    if (milatitud && milongitud) {
        buscarClimaInteligente(milatitud, milongitud);
        if (window.inicializarMapaNDVI) inicializarMapaNDVI(milatitud, milongitud);
        return; 
    }

    if (!ultimoClima && panelClima) panelClima.innerHTML = "<h2>📍 Iniciando sistemas...</h2>";

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                milatitud = pos.coords.latitude;
                milongitud = pos.coords.longitude;
                
                buscarClimaInteligente(milatitud, milongitud);
                // Activamos el mapa del nuevo módulo satelite.js
                if (window.inicializarMapaNDVI) inicializarMapaNDVI(milatitud, milongitud);
            },
            (err) => {
                console.warn("Fallo GPS:", err);
                milatitud = -38.95; // Fallback Neuquén
                milongitud = -68.05;
                buscarClimaInteligente(milatitud, milongitud);
                if (window.inicializarMapaNDVI) inicializarMapaNDVI(milatitud, milongitud);
            }
        );
    } else {
        milatitud = -38.95;
        milongitud = -68.05;
        buscarClimaInteligente(milatitud, milongitud);
    }
}

// --- 4. GESTOR INTELIGENTE (REDUNDANCIA) ---
async function buscarClimaInteligente(lat, lon) {
    try {
        await consultarTomorrow(lat, lon);
    } catch (error) {
        console.warn("⚠️ Falló Tomorrow.io, activando respaldo...", error);
        try {
            await consultarOpenWeather(lat, lon);
        } catch (errorSecundario) {
            if(panelClima) panelClima.innerHTML = "<h2>❌ SISTEMA CAÍDO</h2><p>No hay conexión.</p>";
        }
    }
}

// --- 5. CONSULTA PRINCIPAL (TOMORROW.IO) ---
async function consultarTomorrow(lat, lon) {
    const url = `https://api.tomorrow.io/v4/weather/realtime?location=${lat},${lon}&apikey=${KEY_TOMORROW}&units=metric`;
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error("Fallo Tomorrow");
    
    const datos = await respuesta.json();
    const valores = datos.data.values;

    let viento = parseFloat((valores.windSpeed * 3.6).toFixed(1));
    let rafaga = valores.windGust ? parseFloat((valores.windGust * 3.6).toFixed(1)) : viento;
    let estadoCielo = analizarTormenta(valores.weatherCode, "tomorrow");

    ultimoClima = {
        fuente: "Sistema Primario (Alta Precisión)",
        ciudad: "Ubicación GPS",
        viento: viento,
        rafaga: Math.max(viento, rafaga),
        dir: convertirDireccion(valores.windDirection),
        temp: valores.temperature.toFixed(1),
        estado: estadoCielo 
    };

    generarAlertasHSE(valores.temperature, viento);
    actualizarPantalla();
}

// --- 6. CONSULTA RESPALDO (OPENWEATHER) ---
async function consultarOpenWeather(lat, lon) {
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${KEY_OPENWEATHER}&units=metric&lang=es`;
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error("Fallo OpenWeather");

    const datos = await respuesta.json();
    let viento = parseFloat((datos.wind.speed * 3.6).toFixed(1));
    let rafaga = datos.wind.gust ? parseFloat((datos.wind.gust * 3.6).toFixed(1)) : viento;
    let estadoCielo = analizarTormenta(datos.weather[0].id, "openweather");

    ultimoClima = {
        fuente: "⚠️ Sistema Respaldo Activado (OpenWeather)",
        ciudad: datos.name,
        viento: viento,
        rafaga: Math.max(viento, rafaga),
        dir: convertirDireccion(datos.wind.deg),
        temp: datos.main.temp.toFixed(1),
        estado: estadoCielo
    };
    
    generarAlertasHSE(datos.main.temp, viento);
    actualizarPantalla();
}

// --- 7. CONTROL DE BOTONES ---
function setPerfil(nuevoPerfil) {
    perfilUsuario = nuevoPerfil;
    actualizarPantalla();        
}

// --- 8. CEREBRO LÓGICO (PANTALLA) ---
function actualizarPantalla() {
    if (!ultimoClima || !panelClima) return;

    let datos = ultimoClima;
    let vCritica = datos.rafaga;
    let temp = datos.temp;
    let descripcion = datos.estado.texto.toLowerCase();
    let hayTormenta = descripcion.includes("tormenta") || descripcion.includes("eléctrica") || descripcion.includes("truenos");
    let colorFuente = datos.fuente.includes("Respaldo") ? "orange" : "#00ffcc";

    panelClima.innerHTML = `
        <p style="font-size: 12px; color: ${colorFuente}; margin-bottom: 5px;">📡 ${datos.fuente}</p>
        <h2 style="margin: 5px 0;">📍 ${datos.ciudad}</h2>
        <div style="background: #333; padding: 8px; border-radius: 8px; margin: 10px 0; border: 1px solid ${datos.estado.color};">
            <strong style="color: ${datos.estado.color}; font-size: 16px;">
                ${datos.estado.icono} ${datos.estado.texto}
            </strong>
        </div>
        <hr style="border-color: #444; margin: 10px 0;">
        <h3>Viento: ${datos.viento} km/h</h3>
        <p>Ráfaga: <strong style="color: #ffcc00;">${vCritica} km/h</strong></p>
        <p>🌡️ Temp: ${datos.temp}°C | Dir: ${datos.dir}</p>
    `;

    if (!panelAccion) return;
    panelAccion.className = "tarjeta-accion"; 

    if (perfilUsuario === null) {
        mostrarAlerta("neutral", "BIENVENIDO", "Seleccione su perfil para iniciar análisis.");
        return;
    }

    if (perfilUsuario === "HSE" && datos.estado.esPeligroso) {
        mostrarAlerta("alerta-roja", "RIESGO ELÉCTRICO ⚡", "Actividad eléctrica detectada. Suspender izajes.");
        return; 
    }

    if (perfilUsuario === "CIVIL") {
        let clase = vCritica >= 75 ? "alerta-roja" : (vCritica >= 40 ? "alerta-amarilla" : "alerta-verde");
        let titulo = vCritica >= 75 ? "⛔ PELIGRO" : (vCritica >= 40 ? "⚠️ PRECAUCIÓN" : "TRANQUILO ✅");
        mostrarAlerta(clase, titulo, "Evaluación de condiciones civiles completada.");
    } else if (perfilUsuario === "HSE") {
        let clase = vCritica >= 50 ? "alerta-roja" : (vCritica >= 30 ? "alerta-amarilla" : "alerta-verde");
        let titulo = vCritica >= 50 ? "⛔ STOP WORK" : (vCritica >= 30 ? "⚠️ ALERTA IZAJES" : "OPERATIVO ✅");
        if (hayTormenta && clase !== "alerta-roja") {
            clase = "alerta-violeta";
            titulo = "⛈️ ALERTA TORMENTA";
        }
        mostrarAlerta(clase, titulo, "Análisis de riesgo operativo finalizado.");
    }
} 

function mostrarAlerta(clase, titulo, mensaje) {
    if (!panelAccion) return;
    panelAccion.className = "tarjeta-accion " + clase;
    panelAccion.innerHTML = `<h3>${titulo}</h3><p>${mensaje}</p>`;
}

function convertirDireccion(grados) {
    if (grados === undefined) return "N/A";
    const val = Math.floor((grados / 22.5) + 0.5);
    const arr = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
    return arr[(val % 16)];
}

function analizarTormenta(codigo, api) {
    let resultado = { texto: "Cielo Normal", icono: "☁️", color: "#ddd", esPeligroso: false };
    if (api === "tomorrow") {
        if (codigo === 8000) resultado = { texto: "TORMENTA ELÉCTRICA", icono: "⚡", color: "#ff4444", esPeligroso: true };
        else if (codigo >= 4000) resultado = { texto: "Lluvia", icono: "🌧️", color: "#4da6ff", esPeligroso: false };
    } else {
        if (codigo >= 200 && codigo <= 232) resultado = { texto: "TORMENTA ELÉCTRICA", icono: "⚡", color: "#ff4444", esPeligroso: true };
    }
    return resultado;
}

function generarAlertasHSE(temp, viento) {
    const contenedor = document.getElementById('alertas-hse');
    if (!contenedor) return; 
    contenedor.innerHTML = ""; 
    if (temp >= 32) contenedor.innerHTML += `<div style="background:rgba(255,69,58,0.2); border-left:4px solid #ff453a; padding:10px; color:#ffbba1; border-radius:4px; margin-bottom:5px;"><strong>🔥 ALERTA CALOR:</strong> Hidratación obligatoria.</div>`;
    if (viento >= 30) contenedor.innerHTML += `<div style="background:rgba(255,214,10,0.2); border-left:4px solid #ffd60a; padding:10px; color:#fff8c4; border-radius:4px; margin-bottom:5px;"><strong>💨 ALERTA VIENTO:</strong> Suspender izajes y trabajos en altura.</div>`;
}

// --- BITÁCORA ---
function toggleBitacora() {
    const form = document.getElementById('formulario-campo');
    if (!form) return;
    form.style.display = form.style.display === 'none' ? 'block' : 'none';
}

function guardarRegistro() {
    const tipo = document.getElementById('campo-tipo').value; 
    const ubicacion = document.getElementById('campo-ubicacion').value;
    const notas = document.getElementById('campo-notas').value;
    if (!ubicacion) return alert("⚠️ Ingresa una ubicación.");

    const nuevoRegistro = {
        id: Date.now(),
        fecha: new Date().toLocaleString(),
        tipo, ubicacion, notas,
        clima: ultimoClima ? `T:${ultimoClima.temp}°C | V:${ultimoClima.viento}km/h` : "N/A"
    };

    let historial = JSON.parse(localStorage.getItem('bitacoraSAF')) || [];
    historial.unshift(nuevoRegistro);
    localStorage.setItem('bitacoraSAF', JSON.stringify(historial));
    document.getElementById('campo-ubicacion').value = "";
    document.getElementById('campo-notas').value = "";
    toggleBitacora(); 
    mostrarHistorial(); 
}

function mostrarHistorial() {
    const contenedor = document.getElementById('lista-registros');
    if (!contenedor) return; 
    const historial = JSON.parse(localStorage.getItem('bitacoraSAF')) || [];
    contenedor.innerHTML = historial.map(reg => `
        <div class="registro-item">
            <button class="btn-borrar" onclick="borrarRegistro(${reg.id})">X</button>
            <div class="registro-fecha">📅 ${reg.fecha}</div>
            <div style="color: #ffd700;">📋 ${reg.tipo}</div>
            <strong>📍 ${reg.ubicacion}</strong>
            <p>"${reg.notas}"</p>
            <div style="color: #00d2ff;">🌥️ ${reg.clima}</div>
        </div>
    `).join('');
}

function borrarRegistro(id) {
    if(!confirm("¿Borrar registro?")) return;
    let historial = JSON.parse(localStorage.getItem('bitacoraSAF')) || [];
    localStorage.setItem('bitacoraSAF', JSON.stringify(historial.filter(reg => reg.id !== id)));
    mostrarHistorial();
}

function toggleInfo() {
    const modal = document.getElementById('modal-info');
    if (modal) modal.style.display = modal.style.display === 'flex' ? 'none' : 'flex';
}

// --- 10. CEREBRO LEGAL Y GESTOR CAA ---

function verificarNormativa() {
    const inputCiudad = document.getElementById("input-ciudad-legal").value.trim().toLowerCase();
    const panelNormativa = document.getElementById("panel-normativa");
    if (!inputCiudad) return;

    let normativaHTML = "";

    // Base de datos normativa: PROVINCIA DE BUENOS AIRES
    if (inputCiudad.includes("tolosa") || inputCiudad.includes("la plata") || inputCiudad.includes("buenos aires") || inputCiudad.includes("caba")) {
        normativaHTML = `
            <div style="background: rgba(52, 152, 219, 0.1); border-left: 4px solid #3498db; padding: 12px; border-radius: 4px;">
                <strong style="color: #3498db;">📜 Jurisdicción: Provincia de Buenos Aires (Min. Ambiente / ADA)</strong>
                <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 0.85rem; color: #ddd; line-height: 1.6;">
                    <li><b>Ley 11.459:</b> Radicación Industrial y exigencia de Certificado de Aptitud Ambiental (CAA).</li>
                    <li><b>Decreto 1074/18:</b> Reglamentación del CAA y recategorizaciones.</li>
                    <li><b>ADA (Res. 333/17):</b> Explotación del recurso hídrico y perforaciones. Requisito de factibilidad.</li>
                    <li><b>Ley 11.720:</b> Generación y tratamiento de Residuos Especiales.</li>
                </ul>
            </div>
        `;
    } 
    // Base de datos normativa: NEUQUÉN
    else if (inputCiudad.includes("neuquén") || inputCiudad.includes("neuquen") || inputCiudad.includes("añelo")) {
        normativaHTML = `
            <div style="background: rgba(46, 204, 113, 0.1); border-left: 4px solid #2ecc71; padding: 12px; border-radius: 4px;">
                <strong style="color: #2ecc71;">📜 Jurisdicción: Provincia del Neuquén (Subsecretaría de Ambiente)</strong>
                <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 0.85rem; color: #ddd; line-height: 1.6;">
                    <li><b>Ley 1875:</b> Medio Ambiente. Obligatoriedad de Estudio de Impacto Ambiental (EIA).</li>
                    <li><b>Decreto 2656/99:</b> Reglamentación de la Ley 1875.</li>
                    <li><b>Ley 2861:</b> Gestión de Residuos Peligrosos.</li>
                </ul>
            </div>
        `;
    }
    // GENÉRICO / NACIONAL
    else {
        normativaHTML = `
            <div style="background: rgba(149, 165, 166, 0.1); border-left: 4px solid #95a5a6; padding: 12px; border-radius: 4px;">
                <strong style="color: #95a5a6;">📜 Jurisdicción: Normativa Nacional Aplicable</strong>
                <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 0.85rem; color: #ddd; line-height: 1.6;">
                    <li><b>Ley 25.675:</b> Ley General del Ambiente (Presupuestos Mínimos).</li>
                    <li><b>Ley 24.051:</b> Residuos Peligrosos.</li>
                    <li><i>Verifique ordenanzas municipales locales para ${inputCiudad.toUpperCase()}.</i></li>
                </ul>
            </div>
        `;
    }

    panelNormativa.innerHTML = normativaHTML;
}

function guardarVencimientoCAA() {
    const fechaInput = document.getElementById("fecha-vencimiento-caa").value;
    if (!fechaInput) return alert("Seleccione una fecha primero.");

    localStorage.setItem("vencimientoCAA", fechaInput);
    chequearEstadoCAA();
}

function chequearEstadoCAA() {
    const fechaGuardada = localStorage.getItem("vencimientoCAA");
    const estadoTexto = document.getElementById("estado-caa");
    if (!fechaGuardada || !estadoTexto) return;

    // Colocamos la fecha guardada en el input al recargar
    document.getElementById("fecha-vencimiento-caa").value = fechaGuardada;

    const fechaVto = new Date(fechaGuardada);
    const hoy = new Date();
    
    // Calculamos la diferencia en días
    const diferenciaTiempo = fechaVto.getTime() - hoy.getTime();
    const diasRestantes = Math.ceil(diferenciaTiempo / (1000 * 3600 * 24));

    if (diasRestantes < 0) {
        estadoTexto.innerHTML = `❌ CAA VENCIDO HACE ${Math.abs(diasRestantes)} DÍAS. PARADA DE PLANTA INMINENTE.`;
        estadoTexto.style.color = "#ff4444";
    } else if (diasRestantes <= 60) {
        estadoTexto.innerHTML = `⚠️ ALERTA: Faltan ${diasRestantes} días para el vencimiento. ¡Inicie renovación!`;
        estadoTexto.style.color = "#f1c40f";
    } else {
        estadoTexto.innerHTML = `✅ CAA VIGENTE. Faltan ${diasRestantes} días.`;
        estadoTexto.style.color = "#2ecc71";
    }
}

// Hacemos que el estado del CAA se chequee apenas abre la app
// (Agregamos esto al flujo de arranque)
setTimeout(chequearEstadoCAA, 1000);


// --- 11. REGISTRO DE PERFORACIONES Y SUELOS ---

// Variables para el mini-mapa
let miniMapaPozo = null;
let marcadorPozo = null;

function obtenerGPSPozo() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(pos => {
            document.getElementById('pozo-lat').value = pos.coords.latitude.toFixed(6);
            document.getElementById('pozo-lon').value = pos.coords.longitude.toFixed(6);
            alert("📍 Coordenadas GPS obtenidas y cargadas.");
        }, err => alert("⚠️ No se pudo obtener la ubicación. Revise los permisos."));
    }
}

function abrirMapaPozos() {
    const contenedor = document.getElementById('contenedor-mini-mapa');
    contenedor.style.display = 'block';

    if (!miniMapaPozo) {
        // Centramos por defecto cerca de donde detectó tu ubicación inicial
        let latInicial = (typeof milatitud !== 'undefined' && milatitud) ? milatitud : -34.9;
        let lonInicial = (typeof milongitud !== 'undefined' && milongitud) ? milongitud : -57.9;
        
        miniMapaPozo = L.map('contenedor-mini-mapa').setView([latInicial, lonInicial], 16);
        
        L.tileLayer('https://{s}.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}', {
            maxZoom: 20,
            subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
        }).addTo(miniMapaPozo);

        miniMapaPozo.on('click', function(e) {
            let lat = e.latlng.lat;
            let lon = e.latlng.lng;
            document.getElementById('pozo-lat').value = lat.toFixed(6);
            document.getElementById('pozo-lon').value = lon.toFixed(6);
            
            if (marcadorPozo) miniMapaPozo.removeLayer(marcadorPozo);
            marcadorPozo = L.marker([lat, lon]).addTo(miniMapaPozo);
            
            // Ocultar tras medio segundo para que sea fluido
            setTimeout(() => { contenedor.style.display = 'none'; }, 600);
        });
    } else {
        miniMapaPozo.invalidateSize(); // Truco de Leaflet para divs ocultos
    }
}

// Reemplazamos la función guardarPozo para que sume lat y lon
function guardarPozo() {
    const id = document.getElementById("pozo-id").value.trim();
    const cota = parseFloat(document.getElementById("pozo-cota").value);
    const nivel = parseFloat(document.getElementById("pozo-nivel").value);
    const lat = parseFloat(document.getElementById("pozo-lat").value);
    const lon = parseFloat(document.getElementById("pozo-lon").value);

    if (!id || isNaN(cota) || isNaN(nivel)) {
        alert("⚠️ Por favor, completá los datos básicos del freatímetro.");
        return;
    }

    const cotaPiezometrica = (cota - nivel).toFixed(2);

    const nuevoPozo = {
        idSecuencia: Date.now(),
        fecha: new Date().toLocaleDateString(),
        id, cota, nivel, cotaPiezometrica, 
        lat: isNaN(lat) ? 0 : lat, 
        lon: isNaN(lon) ? 0 : lon
    };

    let historialPozos = JSON.parse(localStorage.getItem("pozosSAF")) || [];
    historialPozos.unshift(nuevoPozo);
    localStorage.setItem("pozosSAF", JSON.stringify(historialPozos));

    document.getElementById("pozo-id").value = "";
    document.getElementById("pozo-cota").value = "";
    document.getElementById("pozo-nivel").value = "";
    document.getElementById("pozo-lat").value = "";
    document.getElementById("pozo-lon").value = "";

    mostrarPozos();
}

function mostrarPozos() {
    const contenedor = document.getElementById("lista-pozos");
    if (!contenedor) return;

    let historialPozos = JSON.parse(localStorage.getItem("pozosSAF")) || [];
    
    if (historialPozos.length === 0) {
        contenedor.innerHTML = "<p style='color: #666; font-size: 0.9rem; text-align: center;'>No hay freatímetros registrados.</p>";
        return;
    }

    contenedor.innerHTML = historialPozos.map(pozo => `
        <div style="background: #222; border-left: 4px solid #e67e22; padding: 12px; margin-bottom: 10px; border-radius: 4px; position: relative;">
            <button onclick="borrarPozo(${pozo.idSecuencia})" style="position: absolute; right: 10px; top: 10px; background: none; border: none; color: #ff4444; font-weight: bold; cursor: pointer; font-size: 1.1rem;">✕</button>
            
            <strong style="color: #e67e22; font-size: 1.1rem;">📍 Pozo: ${pozo.id}</strong>
            <div style="font-size: 0.85rem; color: #888; margin-top: 3px;">📅 Medición: ${pozo.fecha}</div>
            
            <div style="display: flex; justify-content: space-between; margin-top: 10px; font-size: 0.9rem; background: #111; padding: 8px; border-radius: 4px;">
                <div>Cota: <b style="color: #fff;">${pozo.cota}m</b></div>
                <div>Nivel: <b style="color: #3498db;">-${pozo.nivel}m</b></div>
                <div>Piezométrica: <b style="color: #2ecc71;">${pozo.cotaPiezometrica}m</b></div>
            </div>
        </div>
    `).join('');
}

function borrarPozo(idSecuencia) {
    if(!confirm("¿Estás seguro de eliminar este registro de suelo?")) return;
    let historial = JSON.parse(localStorage.getItem("pozosSAF")) || [];
    localStorage.setItem("pozosSAF", JSON.stringify(historial.filter(p => p.idSecuencia !== idSecuencia)));
    mostrarPozos();
}

// Sumamos mostrarPozos al arranque de la app
setTimeout(mostrarPozos, 1000);


// --- 12. CÁLCULO DE FLUJO SUBTERRÁNEO (RED MULTIPUNTO EN METROS) ---
let mapaFlujo = null;

function calcularFlujo() {
    let pozos = JSON.parse(localStorage.getItem("pozosSAF")) || [];
    
    // Filtramos pozos válidos y tomamos hasta un máximo de 10
    let pozosValidos = pozos.filter(p => p.lat !== 0 && p.lon !== 0).slice(0, 10);
    let N = pozosValidos.length;

    if (N < 3) {
        alert("⚠️ Necesitás tener al menos 3 freatímetros con coordenadas cargadas para calcular el plano.");
        return;
    }

    // Tomamos el primer pozo como origen (0,0) para pasar lat/lon a metros locales
    let lat0 = pozosValidos[0].lat;
    let lon0 = pozosValidos[0].lon;

    // Constantes de conversión aproximada para Buenos Aires (latitud ~-35°)
    // 1 grado de latitud $\approx$ 111000 metros
    // 1 grado de longitud $\approx$ 111000 * cos(lat) metros
    let mLat = 111000;
    let mLon = 111000 * Math.cos(lat0 * Math.PI / 180);

    let puntosMetros = pozosValidos.map(p => {
        return {
            id: p.id,
            x: (p.lon - lon0) * mLon, // Distancia Este-Oeste en metros
            y: (p.lat - lat0) * mLat, // Distancia Norte-Sur en metros
            z: parseFloat(p.cotaPiezometrica),
            lat: p.lat,
            lon: p.lon
        };
    });

    // 1. Calculamos el Centroide en metros
    let sumX = 0, sumY = 0, sumZ = 0;
    puntosMetros.forEach(p => {
        sumX += p.x;
        sumY += p.y;
        sumZ += p.z;
    });
    
    let cX = sumX / N;
    let cY = sumY / N;
    let cZ = sumZ / N;

    // 2. Aplicamos Regresión Espacial en coordenadas métricas locales
    let Suu = 0, Svv = 0, Suv = 0, Suw = 0, Svw = 0;

    puntosMetros.forEach(p => {
        let u = p.x - cX;
        let v = p.y - cY;
        let w = p.z - cZ;
        
        Suu += u * u;
        Svv += v * v;
        Suv += u * v;
        Suw += u * w;
        Svw += v * w;
    });

    let D = (Suu * Svv) - (Suv * Suv);

    if (Math.abs(D) < 1e-5) {
        alert("❌ Los pozos están exactamente alineados en línea recta. Seleccioná puntos distribuidos en el terreno.");
        return;
    }

    let A = ((Suw * Svv) - (Svw * Suv)) / D; 
    let B = ((Svw * Suu) - (Suw * Suv)) / D; 

    // Pendientes del flujo en metros
    let flowX = -A; 
    let flowY = -B;

    let magnitud = Math.sqrt(flowX*flowX + flowY*flowY);
    if (magnitud === 0) {
        alert("❌ Las cotas piezométricas son idénticas en todos los pozos. No hay gradiente hidráulico.");
        return;
    }

    // Escala para dibujar la flecha en metros en el mapa (aprox 30 metros de vector)
    let scaleMetros = 30; 
    let dX_m = (flowX / magnitud) * scaleMetros;
    let dY_m = (flowY / magnitud) * scaleMetros;

    // Devolvemos el desplazamiento en metros a coordenadas geográficas para el mapa
    let finalLon = lon0 + ((cX + dX_m) / mLon);
    let finalLat = lat0 + ((cY + dY_m) / mLat);
    let centroLon = lon0 + (cX / mLon);
    let centroLat = lat0 + (cY / mLat);

    // --- RENDERIZADO DEL MAPA ---
    document.getElementById("contenedor-mapa-flujo").style.display = "block";
    document.getElementById("resultado-flujo").innerText = `✓ Gradiente general calculado usando ${N} freatímetros (Modelo métrico local).`;

    if (!mapaFlujo) {
        mapaFlujo = L.map('contenedor-mapa-flujo').setView([centroLat, centroLon], 16);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap'
        }).addTo(mapaFlujo);
    } else {
        mapaFlujo.setView([centroLat, centroLon], 16);
        mapaFlujo.eachLayer((layer) => {
            if (layer instanceof L.Marker || layer instanceof L.Polygon || layer instanceof L.Polyline) {
                mapaFlujo.removeLayer(layer);
            }
        });
    }

    let latlngs = [];
    puntosMetros.forEach(pozo => {
        latlngs.push([pozo.lat, pozo.lon]);
        L.marker([pozo.lat, pozo.lon]).addTo(mapaFlujo)
         .bindPopup(`<b>${pozo.id}</b><br>Piezo: ${pozo.z}m`);
    });

    L.polygon(latlngs, {color: '#e67e22', fillOpacity: 0.1}).addTo(mapaFlujo);

    // Vector de flujo
    L.polyline([
        [centroLat, centroLon], [finalLat, finalLon]
    ], {color: '#00d2ff', weight: 4, dashArray: '5, 5'}).addTo(mapaFlujo);

    // Punta de la flecha
    L.circleMarker([finalLat, finalLon], {color: 'red', radius: 7, fillOpacity: 1}).addTo(mapaFlujo)
     .bindPopup("<b>Dirección General del Flujo Subterráneo</b>").openPopup();

    setTimeout(() => { mapaFlujo.invalidateSize(); }, 200);
}



// --- EJECUCIÓN ---
iniciarApp();
setInterval(iniciarApp, 300000);
mostrarHistorial();