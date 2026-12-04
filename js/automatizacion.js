/* Automatizaciones: reglas "si esto pasa, entonces haz esto". */
(function () {

    const campo = (id) => document.getElementById(id);
    const form = campo('form-automatizacion');
    const dispositivo = campo('regla-dispositivo');
    const condicion = campo('regla-condicion');
    const accion = campo('regla-accion');
    const horario = campo('regla-horario');
    const nombre = campo('regla-nombre');
    const lista = campo('lista-reglas');
    let dispositivos = [];
    let reglas = [];
    let editando = null;

    const CONDICIONES = {
        MOTION: 'Movimiento', OPENING: 'Apertura', SMOKE: 'Humo', GLASS_BREAK: 'Rotura de vidrio',
        WATER_LEAK: 'Fuga de agua', DISCONNECTION: 'Desconexión',
        SYSTEM_ARMED: 'Se activa el sistema', SYSTEM_DISARMED: 'Se desactiva el sistema'
    };
    const POR_TIPO = {
        CAMERA: ['MOTION', 'DISCONNECTION'], MOTION_SENSOR: ['MOTION', 'DISCONNECTION'],
        DOOR_WINDOW_SENSOR: ['OPENING', 'DISCONNECTION'], SMOKE_SENSOR: ['SMOKE', 'DISCONNECTION'],
        GLASS_BREAK_SENSOR: ['GLASS_BREAK', 'DISCONNECTION'], WATER_LEAK_SENSOR: ['WATER_LEAK', 'DISCONNECTION']
    };
    const ACCIONES = {
        SOUND_ALARM: 'Sonar alarma', NOTIFY: 'Enviar notificación', LIGHTS_ON: 'Encender luces',
        LOCK_DOOR: 'Bloquear puerta', RECORD_CLIP: 'Grabar clip de 30s', STOP_RECORDING: 'Detener grabación'
    };
    const HORARIOS = { ALWAYS: 'Todo el día', NIGHT: 'Solo de noche (22:00 - 06:00)', ARMED: 'Solo con el sistema activado' };

    const opciones = (mapa, claves) => claves.map((k) => `<option value="${k}">${mapa[k]}</option>`).join('');

    function actualizarCondiciones() {
        const d = dispositivos.find((x) => String(x.id) === dispositivo.value);
        condicion.innerHTML = opciones(CONDICIONES, d ? POR_TIPO[d.type] : ['SYSTEM_ARMED', 'SYSTEM_DISARMED']);
    }

    function limpiar() {
        editando = null;
        form.reset();
        actualizarCondiciones();
        form.querySelector('.btn-save').textContent = 'Crear automatización';
    }

    function tarjeta(r) {
        const origen = r.deviceName || 'Sistema';
        return `
            <div class="rule-card" data-id="${r.id}">
                <div class="rule-flow">
                    <span class="rule-pill trigger"><i class="fa-solid fa-bolt"></i> ${HS.esc(origen)}: ${CONDICIONES[r.condition]}</span>
                    <i class="fa-solid fa-arrow-right-long rule-arrow"></i>
                    <span class="rule-pill action"><i class="fa-solid fa-bell"></i> ${ACCIONES[r.action]}</span>
                </div>
                <div class="rule-card-meta"><span>${HS.esc(r.name)} · ${HORARIOS[r.schedule]}</span></div>
                <label class="switch"><input type="checkbox" ${r.enabled ? 'checked' : ''}><span class="slider"></span></label>
                <div class="config-item-actions">
                    <button type="button" class="icon-btn btn-editar" title="Editar"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" class="icon-btn danger btn-eliminar" title="Eliminar"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>`;
    }

    async function cargarReglas() {
        reglas = await HS.api('GET', '/automations');
        lista.innerHTML = reglas.map(tarjeta).join('') || '<p class="hs-empty">Todavía no hay automatizaciones.</p>';
    }

    async function cargar() {
        dispositivos = await HS.api('GET', '/devices');
        dispositivo.innerHTML = '<option value="">Sistema de alarma</option>' +
            dispositivos.map((d) => `<option value="${d.id}">${HS.esc(d.name)}</option>`).join('');
        accion.innerHTML = opciones(ACCIONES, Object.keys(ACCIONES));
        horario.innerHTML = opciones(HORARIOS, Object.keys(HORARIOS));
        if (dispositivos.length) dispositivo.value = String(dispositivos[0].id);
        actualizarCondiciones();
        await cargarReglas();
    }

    dispositivo.addEventListener('change', actualizarCondiciones);
    form.querySelector('.btn-cancel').addEventListener('click', limpiar);

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const datos = {
            name: nombre.value.trim(),
            deviceId: dispositivo.value ? Number(dispositivo.value) : null,
            condition: condicion.value,
            action: accion.value,
            schedule: horario.value
        };
        const ok = await HS.intentar(
            () => editando ? HS.api('PUT', '/automations/' + editando, datos) : HS.api('POST', '/automations', datos),
            'Automatización guardada');
        if (!ok) return;
        limpiar();
        await cargarReglas();
    });

    lista.addEventListener('change', async (e) => {
        const card = e.target.closest('.rule-card');
        if (!card) return;
        await HS.intentar(() => HS.api('PATCH', `/automations/${card.dataset.id}/enabled`, { enabled: e.target.checked }));
        await cargarReglas();
    });

    lista.addEventListener('click', async (e) => {
        const card = e.target.closest('.rule-card');
        if (!card) return;
        const r = reglas.find((x) => x.id === Number(card.dataset.id));
        if (e.target.closest('.btn-editar')) {
            editando = r.id;
            nombre.value = r.name;
            dispositivo.value = r.deviceId ? String(r.deviceId) : '';
            actualizarCondiciones();
            condicion.value = r.condition;
            accion.value = r.action;
            horario.value = r.schedule;
            form.querySelector('.btn-save').textContent = 'Guardar cambios';
            form.scrollIntoView({ behavior: 'smooth' });
        } else if (e.target.closest('.btn-eliminar')) {
            if (!confirm('¿Eliminar la automatización "' + r.name + '"?')) return;
            await HS.intentar(() => HS.api('DELETE', '/automations/' + r.id), 'Automatización eliminada');
            if (editando === r.id) limpiar();
            await cargarReglas();
        }
    });

    HS.pagina(cargar);

})();
