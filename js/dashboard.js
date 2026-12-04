/* Dashboard: resumen en tiempo real del hogar. */
(function () {

    const campo = (id) => document.getElementById(id);
    let grafico = null;
    let firmaCamaras = '';

    const MODOS = { HOME: 'En casa', NIGHT: 'Modo noche', VACATION: 'Casa de vacaciones', BUSINESS: 'Negocio' };

    function enLinea(d) {
        return d.state !== 'OFFLINE' && d.state !== 'DISABLED';
    }

    function pintarCamaras(camaras) {
        const visibles = camaras.slice(0, 3);
        const firma = JSON.stringify(visibles.map((c) => [c.id, c.name, c.state]));
        if (firma === firmaCamaras) return;
        firmaCamaras = firma;
        const video = (c) => enLinea(c)
            ? `<video autoplay muted loop playsinline><source src="${CamarasStore.videoDe(c)}" type="video/mp4"></video><span class="live-dot" title="En vivo"></span>`
            : '';
        const [principal, ...resto] = visibles;
        campo('dash-camaras').innerHTML = !principal ? '<p class="hs-empty">No hay cámaras disponibles.</p>' : `
            <div class="camera-main">${video(principal)}
                <div class="camera-label"><h3>${HS.esc(principal.name)}${enLinea(principal) ? '' : ' · apagada'}</h3></div>
            </div>
            <div class="camera-side">${resto.map((c) => `
                <div class="camera-small">${video(c)}<h4>${HS.esc(c.name)}${enLinea(c) ? '' : ' · apagada'}</h4></div>`).join('')}
            </div>`;
    }

    function pintarAlertas(recientes) {
        campo('dash-alertas').innerHTML = recientes.map((e) => {
            const s = HS.SEVERIDAD[e.severity];
            return `
            <div class="alert ${s.alerta}">
                <i class="fa-solid ${HS.iconoEvento(e)}"></i>
                <div><h4>${HS.esc(e.title)}</h4><p>${HS.esc(e.source)}</p><small>${HS.fecha(e.occurredAt)}</small></div>
                <span class="badge ${s.badge}">${s.nombre}</span>
            </div>`;
        }).join('') || '<p class="hs-empty">Sin alertas por ahora.</p>';
    }

    function pintarSensores(sensores) {
        const CLASE = {
            OK: ['ok', 'badge-success'], ALERT: ['alert', 'badge-danger'], WARNING: ['warning', 'badge-warning'],
            OFFLINE: ['alert', 'badge-secondary'], DISABLED: ['warning', 'badge-secondary']
        };
        campo('dash-sensores').innerHTML = sensores.map((s) => `
            <div class="sensor ${CLASE[s.state][0]}"><i class="fa-solid ${HS.iconoDispositivo(s)}"></i> ${HS.esc(s.name)}
                <span class="badge ${CLASE[s.state][1]}" style="margin-left: auto;">${HS.estadoDispositivo(s)}</span></div>`).join('')
            || '<p class="hs-empty">No hay sensores para mostrar.</p>';
    }

    function pintarGrafico(horas) {
        if (!window.Chart) return;
        if (!grafico) {
            grafico = new Chart(campo('grafico-actividad'), {
                type: 'bar',
                data: {
                    labels: horas.map((_, h) => String(h).padStart(2, '0') + 'h'),
                    datasets: [{ label: 'Eventos', data: horas, backgroundColor: '#4ea1ff' }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: { ticks: { color: '#8ea0b5' }, grid: { display: false } },
                        y: { beginAtZero: true, ticks: { color: '#8ea0b5', precision: 0 }, grid: { color: 'rgba(255,255,255,.06)' } }
                    }
                }
            });
        } else {
            grafico.data.datasets[0].data = horas;
            grafico.update('none');
        }
    }

    async function cargar() {
        const datos = await HS.api('GET', '/dashboard');
        const estado = datos.status;
        const camaras = datos.devices.filter((d) => d.type === 'CAMERA');
        const sensores = datos.devices.filter((d) => d.type !== 'CAMERA');

        campo('dash-estado').textContent = { DISARMED: 'DESACTIVADO', ARMED: 'ACTIVADO', TRIGGERED: '¡ALARMA!' }[estado.alarm];
        campo('dash-modo').textContent = MODOS[estado.mode];

        const operativos = sensores.filter(enLinea).length;
        campo('dash-sensores-num').textContent = `${operativos} / ${sensores.length}`;
        campo('dash-sensores-txt').textContent = operativos === sensores.length ? 'Todos operativos' : `${sensores.length - operativos} fuera de línea`;

        const online = camaras.filter(enLinea).length;
        campo('dash-camaras-num').textContent = `${online} / ${camaras.length}`;
        campo('dash-camaras-txt').textContent = online === camaras.length ? 'Todas en línea' : `${camaras.length - online} fuera de línea`;

        campo('dash-alertas-num').textContent = datos.alertsToday;

        pintarCamaras(camaras);
        pintarAlertas(datos.recent);
        pintarSensores(sensores);
        pintarGrafico(datos.hourly);

        campo('btn-activar').disabled = estado.alarm !== 'DISARMED';
        campo('btn-desactivar').disabled = estado.alarm === 'DISARMED';
        campo('btn-panico').disabled = estado.alarm === 'TRIGGERED';
    }

    async function accion(ruta, mensaje) {
        await HS.intentar(() => HS.api('POST', ruta), mensaje);
        await Promise.all([cargar(), HS.refrescarEstado()]);
    }

    campo('btn-activar').addEventListener('click', () => accion('/alarm/arm', 'Sistema activado'));
    campo('btn-desactivar').addEventListener('click', () => accion('/alarm/disarm', 'Sistema desactivado'));
    campo('btn-panico').addEventListener('click', () => {
        if (confirm('¿Hacer sonar la sirena ahora?')) accion('/alarm/panic', 'Sirena activada');
    });
    campo('btn-modo-casa').addEventListener('click', () => HS.cambiarModo('HOME'));
    campo('btn-modo-noche').addEventListener('click', () => HS.cambiarModo('NIGHT'));
    campo('btn-refrescar-sensores').addEventListener('click', () => HS.intentar(cargar, 'Sensores actualizados'));

    HS.pagina(cargar, 10000);

})();
