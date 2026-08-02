// --- 1. Calcular Parámetro de Estabilidad S ---
function calcularS() {
    let Ta = parseFloat(document.getElementById('Ta_S').value); // Kelvin
    let dTa = parseFloat(document.getElementById('deltaTa').value);
    let dZ = parseFloat(document.getElementById('deltaZ').value);
    
    // Gravedad g = 9.81 m/s²
    // Fórmula aprox S = (g/Ta) * (dTa/dZ + 0.01)  (El 0.01 es el gradiente adiabático seco)
    let S = (9.81 / Ta) * ((dTa / dZ) + 0.01);
    
    document.getElementById('resultadoS').innerText = "Parámetro S: " + S.toExponential(4) + " s⁻²";
    document.getElementById('S_input').value = S.toExponential(4); // Autocompletar siguiente paso
}

// --- 2. Calcular Flotabilidad F ---
function calcularF() {
    let R = parseFloat(document.getElementById('R_chim').value);
    let Vs = parseFloat(document.getElementById('Vs_chim').value);
    let Ta = parseFloat(document.getElementById('Ta_F').value);
    let Ts = parseFloat(document.getElementById('Ts_chim').value);
    let g = 9.81;

    // F = g * Vs * R^2 * (Ts - Ta) / Ts
    let F = g * Vs * Math.pow(R, 2) * ((Ts - Ta) / Ts);

    document.getElementById('resultadoF').innerText = "Parámetro F: " + F.toFixed(4) + " m⁴/s³";
    document.getElementById('F_input').value = F.toFixed(4); // Autocompletar
}

// --- 3. Calcular Distancia Real Xf (Simplificada Briggs) ---
function calcularXf() {
    let U = parseFloat(document.getElementById('U_viento').value);
    let S = parseFloat(document.getElementById('S_input').value);
    
    // Fórmula común para condiciones estables: Xf = 2.0715 * U / sqrt(S)
    // OJO: Esta fórmula varía según la bibliografía. Usamos una estándar.
    let Xf = 0;
    if(S > 0) {
         Xf = 2.0715 * U / Math.sqrt(S);
    } else {
        alert("Para atmósferas inestables/neutras (S<=0), Xf depende de la turbulencia mecánica (aprox 49*F^(5/8)). Usando aproximación.");
        Xf = 1000; // Valor dummy si no es estable
    }

    document.getElementById('resultadoXf').innerText = "Distancia Xf: " + Xf.toFixed(2) + " m";
    document.getElementById('Xf_input').value = Xf.toFixed(2);
}

// --- 4. Calcular Elevación de Pluma (Briggs) ---
function calcularBriggs() {
    let F = parseFloat(document.getElementById('F_input').value);
    let Xf = parseFloat(document.getElementById('Xf_input').value); // Usado a veces como distancia a maximo ascenso
    let U = parseFloat(document.getElementById('U_viento').value) || 2; // Default 2 m/s si está vacío
    let S = parseFloat(document.getElementById('S_input').value);

    // Fórmula Briggs Estable: DeltaH = 2.6 * (F / (U*S))^(1/3)
    // Fórmula Briggs Neutra/Inestable: DeltaH = 1.6 * F^(1/3) * Xf^(2/3) / U  (Simplificado)
    
    let deltaH = 0;
    if (S > 0.0001) {
        // Estable
        deltaH = 2.4 * Math.pow( (F / (U*S)), 0.3333 );
    } else {
        // Inestable/Neutra (Elevación gradual)
        // Usamos la fórmula de "ascenso final" simplificada: 21.425 * F^(3/4) / U
        deltaH = (21.425 * Math.pow(F, 0.75)) / U;
    }

    document.getElementById('resultadoBriggs').innerText = "Elevación Pluma (Δh): " + deltaH.toFixed(2) + " m";
    
    // Intentar calcular H efectiva automáticamente si el usuario puso H chimenea física
    // (Esto es un extra, requiere que el usuario sepa su H fisica)
}

// --- 5. Calcular Sigmas (Pasquill-Gifford - Aprox. Briggs Open Country) ---
function calcularSigmas() {
    let x = parseFloat(document.getElementById('distancia_X').value); // Distancia en metros
    let clase = document.getElementById('atmosfera').value;
    let x_km = x / 1000; // Fórmulas suelen usar km

    let sigmaY = 0;
    let sigmaZ = 0;

    // Coeficientes aproximados para Sigmas (Forma ax(1+bx)^-c)
    // Estos son valores estándar, VERIFICAR con tu bibliografía local si difieren.
    switch(clase) {
        case 'A': 
            sigmaY = 213 * x_km * Math.pow(1 + 0.0001 * x, -0.5);
            sigmaZ = 440 * x_km; // Aprox para inestabilidad extrema
            break;
        case 'B':
            sigmaY = 156 * x_km * Math.pow(1 + 0.0001 * x, -0.5);
            sigmaZ = 106 * x_km * Math.pow(1 + 0.0001 * x, 0.5); // Aprox
            break;
        case 'C':
            sigmaY = 104 * x_km * Math.pow(1 + 0.0001 * x, -0.5);
            sigmaZ = 61 * x_km;
            break;
        case 'D':
            sigmaY = 68 * x_km * Math.pow(1 + 0.0001 * x, -0.5);
            sigmaZ = 33 * x_km * Math.pow(1 + 0.0004 * x, -0.5);
            break;
        case 'E':
            sigmaY = 50.5 * x_km * Math.pow(1 + 0.0001 * x, -0.5);
            sigmaZ = 24 * x_km * Math.pow(1 + 0.0003 * x, -1);
            break;
        case 'F':
            sigmaY = 34 * x_km * Math.pow(1 + 0.0001 * x, -0.5);
            sigmaZ = 14 * x_km * Math.pow(1 + 0.0003 * x, -1);
            break;
    }

    document.getElementById('resultadoSigmas').innerHTML = 
        "σy: " + sigmaY.toFixed(2) + " m <br> σz: " + sigmaZ.toFixed(2) + " m";
    
    // Autocompletar
    document.getElementById('sigmaY_input').value = sigmaY.toFixed(2);
    document.getElementById('sigmaZ_input').value = sigmaZ.toFixed(2);
}

// --- 6. ECUACIÓN DE GAUSS GENERAL ---
function calcularGauss() {
    let Q = parseFloat(document.getElementById('Q_input').value);
    let U = parseFloat(document.getElementById('U_gauss').value);
    let sy = parseFloat(document.getElementById('sigmaY_input').value);
    let sz = parseFloat(document.getElementById('sigmaZ_input').value);
    let y = parseFloat(document.getElementById('pos_Y').value);
    let z = parseFloat(document.getElementById('pos_Z').value);
    let H = parseFloat(document.getElementById('H_efectiva').value);

    // Validación básica anti-división por cero
    if (U <= 0 || sy <= 0 || sz <= 0) {
        alert("Por favor verifica Velocidad Viento y Sigmas (no pueden ser 0)");
        return;
    }

    const PI = 3.14159265;

    // Término 1: Q / (2 * pi * U * sy * sz)
    let termino1 = Q / (2 * PI * U * sy * sz);

    // Término 2 (Lateral): exp( -0.5 * (y/sy)^2 )
    let termino2 = Math.exp( -0.5 * Math.pow(y / sy, 2) );

    // Término 3 (Vertical): exp( -0.5 * ((z-H)/sz)^2 ) + exp( -0.5 * ((z+H)/sz)^2 )
    // (Incluye reflexión en el suelo)
    let vert1 = Math.exp( -0.5 * Math.pow((z - H) / sz, 2) );
    let vert2 = Math.exp( -0.5 * Math.pow((z + H) / sz, 2) );
    let termino3 = vert1 + vert2;

    let C = termino1 * termino2 * termino3;

    document.getElementById('resultadoGauss').innerText = "Concentración: " + C.toExponential(4) + " (unidades de Mg/m³)";
document.getElementById('resultadoGauss').innerText = "Concentración: " + C.toExponential(4) + " (unidades de Mg/m³)";

    // --- CONEXIÓN CON EL GRÁFICO ---
    // Calculamos el punto máximo para dibujar la curva
    let C_max_centro = termino1 * 1 * termino3; 
    dibujarGrafico(sy, C_max_centro);

} // <--- AQUÍ SE CIERRA LA FUNCIÓN DE CÁLCULO (IMPORTANTE)


// --- SECCIÓN DEL GRÁFICO (NUEVA) ---
let miGrafico = null;

function dibujarGrafico(sigmaY, concentracionCentro) {
    const ctx = document.getElementById('graficoGauss').getContext('2d');
    
    // 1. Generar datos
    let etiquetas = []; 
    let datos = [];     
    let rango = 3 * sigmaY;
    let paso = rango * 2 / 20; 

    for (let y = -rango; y <= rango; y += paso) {
        let C = concentracionCentro * Math.exp(-0.5 * Math.pow(y / sigmaY, 2));
        etiquetas.push(y.toFixed(1)); 
        datos.push(C);
    }

    // 2. Limpiar anterior
    if (miGrafico) {
        miGrafico.destroy();
    }

    // 3. Crear gráfico con HERRAMIENTAS INTERACTIVAS
    miGrafico = new Chart(ctx, {
        type: 'line',
        data: {
            labels: etiquetas,
            datasets: [{
                label: 'Perfil de Concentración',
                data: datos,
                borderColor: '#3991fc', 
                backgroundColor: 'rgba(57, 145, 252, 0.2)',
                borderWidth: 2,
                pointRadius: 4, // Puntos más grandes para tocar mejor
                pointHoverRadius: 7, // Se agrandan al tocarlos
                fill: true,
                tension: 0.4 
            }]
        },
        options: {
            responsive: true,
            interaction: {
                mode: 'nearest', // Busca el punto más cercano
                axis: 'x',       // Se mueve siguiendo el eje X
                intersect: false // No hace falta tocar el punto exacto
            },
            plugins: {
                legend: { labels: { color: 'white' } },
                tooltip: {
                    enabled: true,
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    bodyFont: { size: 14 },
                    displayColors: false, // Quita el cuadradito de color
                    callbacks: {
                        // Aquí formateamos el texto para que se entienda
                        title: function(context) {
                            return 'Distancia: ' + context[0].label + ' m';
                        },
                        label: function(context) {
                            let valor = context.parsed.y;
                            // Mostramos en notación científica prolija
                            return 'Conc: ' + valor.toExponential(4) + ' Mg/m³';
                        }
                    }
                }
            },
            scales: {
                x: { 
                    title: { display: true, text: 'Distancia Lateral (m)', color: '#aaa' }, 
                    ticks: { color: 'white' },
                    grid: { color: '#333' }
                },
                y: { 
                    title: { display: true, text: 'Concentración', color: '#aaa' }, 
                    beginAtZero: true, 
                    ticks: { color: 'white' },
                    grid: { color: '#333' }
                }
            }
        }
    });
}