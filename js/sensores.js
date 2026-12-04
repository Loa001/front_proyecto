/* Página de sensores: estado en vivo, filtros, alta y acciones. */
(function () {

    const campo = (id) => document.getElementById(id);
    const grid = campo('grid-sensores');
    const form = campo('form-nuevo-sensor');
    const filtros = {
        todos: () => true,
        puertas: (s) => s.type === 'DOOR_WINDOW_SENSOR' && !/ventana/i.test(s.name),
        ventanas: (s) => (s.type === 'DOOR_WINDOW_SENSOR' && /ventana/i.test(s.name)) || s.type === 'GLASS_BREAK_SENSOR',
        movimiento: (s) => s.type === 'MOTION_SENSOR',
        humo: (s) => s.type === 'SMOKE_SENSOR',
        agua: (s) => s.type === 'WATER_LEAK_SENSOR'
    };
    let filtro = 'todos';
    let sensores = [];

    const CLASES = { OK: 'ok', ALERT: 'alert', WARNING: 'warning', OFFLINE: 'offline', DISABLED: 'offline' };

    function bateria(nivel) {
        if (nivel == null) return '<div class="battery-row"><i class="fa-solid fa-plug"></i><span>Sin dato de batería</span></div>';
        const icono = nivel > 85 ? 'full' : nivel > 60 ? 'three-quarters' : nivel > 35 ? 'half' : 'quarter';
        const color = nivel < 20 ? 'low' : nivel < 60 ? 'mid' : '';
        return `<div class="battery-row"><i class="fa-solid fa-battery-${icono}"></i>
            <div class="battery-bar"><div class="battery-fill ${color}" style="width:${Number(nivel)}%"></div></div>
            <span>${Number(nivel)}%</span></div>`;
    }

    function tarjeta(s) {
        const principal = s.supportedEvents[0];
        const acciones = [];
        if (s.enabled && !s.openIncident) acciones.push(`<button class="hs-btn" data-evento="${principal}">Simular: ${HS.EVENTOS[principal]}</button>`);
        if (s.enabled && s.state !== 'OFFLINE') acciones.push('<button class="hs-btn" data-evento="DEVICE_DISCONNECTED">Simular desconexión</button>');
        if (s.openIncident) acciones.push(`<button class="hs-btn" data-cerrar="${s.openIncident.id}">Cerrar alerta</button>`);
        acciones.push(`<button class="hs-btn" data-encender="${!s.enabled}">${s.enabled ? 'Apagar' : 'Encender'}</button>`);
        acciones.push('<button class="hs-btn danger needs-devices" data-eliminar>Eliminar</button>');
        return `
            <div class="sensor-card ${CLASES[s.state]}" data-id="${s.id}">
                <span class="sensor-status-pill">${HS.estadoDispositivo(s)}</span>
                <div class="sensor-card-header">
                    <div class="sensor-icon"><i class="fa-solid ${HS.iconoDispositivo(s)}"></i></div>
                    <div class="sensor-card-title">
                        <h3>${HS.esc(s.name)}</h3>
                        <p>${[s.zone, HS.TIPOS[s.type].nombre].filter(Boolean).map(HS.esc).join(' · ')}</p>
                    </div>
                </div>
                <div class="sensor-card-body">
                    <div class="sensor-meta"><span>Alerta abierta</span><span>${s.lastEventAt ? HS.hace(s.lastEventAt) : 'Ninguna'}</span></div>
                    ${bateria(s.batteryLevel)}
                    <div class="hs-actions guest-hidden">${acciones.join('')}</div>
                </div>
            </div>`;
    }

    function render() {
        campo('stat-total').textContent = sensores.length;
        campo('stat-activos').textContent = sensores.filter((s) => s.state === 'OK').length;
        campo('stat-alertas').textContent = sensores.filter((s) => s.openIncident && s.state !== 'OFFLINE').length;
        campo('stat-offline').textContent = sensores.filter((s) => s.state === 'OFFLINE' || s.state === 'DISABLED').length;
        grid.innerHTML = sensores.filter(filtros[filtro]).map(tarjeta).join('') || '<p class="hs-empty">No hay sensores en esta categoría.</p>';
    }

    async function cargar() {
        sensores = (await HS.api('GET', '/devices')).filter((d) => d.type !== 'CAMERA');
        render();
    }

    document.querySelectorAll('.sensors-filters button').forEach((b) => {
        b.addEventListener('click', () => {
            filtro = b.dataset.filtro;
            document.querySelectorAll('.sensors-filters button').forEach((x) => x.classList.toggle('active', x === b));
            render();
        });
    });

    grid.addEventListener('click', async (e) => {
        const boton = e.target.closest('button');
        if (!boton) return;
        const s = sensores.find((x) => x.id === Number(boton.closest('.sensor-card').dataset.id));
        let accion;
        if (boton.dataset.evento) {
            accion = () => HS.api('POST', `/devices/${s.id}/events`, { type: boton.dataset.evento });
        } else if (boton.dataset.cerrar) {
            accion = () => HS.api('POST', `/incidents/${boton.dataset.cerrar}/close`);
        } else if (boton.dataset.encender) {
            accion = () => HS.api('PATCH', `/devices/${s.id}/enabled`, { enabled: boton.dataset.encender === 'true' });
        } else {
            if (!confirm('¿Eliminar el sensor "' + s.name + '"?')) return;
            accion = () => HS.api('DELETE', `/devices/${s.id}`);
        }
        boton.disabled = true;
        await HS.intentar(accion, 'Hecho');
        await Promise.all([cargar(), HS.refrescarEstado()]);
    });

    campo('btn-nuevo-sensor').addEventListener('click', () => form.classList.toggle('open'));
    campo('btn-cancelar-nuevo').addEventListener('click', () => { form.reset(); form.classList.remove('open'); });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const ok = await HS.intentar(() => HS.api('POST', '/devices', {
            name: campo('nuevo-nombre').value.trim(),
            type: campo('nuevo-tipo').value,
            zone: campo('nuevo-zona').value.trim(),
            code: campo('nuevo-codigo').value.trim()
        }), 'Sensor agregado');
        if (!ok) return;
        form.reset();
        form.classList.remove('open');
        await cargar();
    });

    HS.pagina(cargar, 10000);

})();
