/* Configuración: pestañas, sensores y preferencias generales. */
(function () {

    const campo = (id) => document.getElementById(id);

    const tabs = document.querySelectorAll('.config-tab');
    tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            tabs.forEach((t) => t.classList.toggle('active', t === tab));
            ['camaras', 'sensores', 'general'].forEach((nombre) => {
                campo('panel-' + nombre).style.display = nombre === tab.dataset.tab ? 'block' : 'none';
            });
        });
    });

    /* ---------- Sensores ---------- */
    const lista = campo('lista-sensores');
    const form = campo('form-sensor');
    const idEditando = campo('sen-editando-id');
    let sensores = [];

    async function cargarSensores() {
        sensores = (await HS.api('GET', '/devices')).filter((d) => d.type !== 'CAMERA');
        lista.innerHTML = sensores.map((s) => `
            <div class="config-item" data-id="${s.id}">
                <div class="config-item-icon green"><i class="fa-solid ${HS.iconoDispositivo(s)}"></i></div>
                <div class="config-item-info">
                    <h4>${HS.esc(s.name)}</h4>
                    <p>${[s.code, HS.TIPOS[s.type].nombre, s.zone].filter(Boolean).map(HS.esc).join(' · ')}</p>
                </div>
                <button type="button" class="config-item-status btn-encender ${s.enabled ? 'online' : 'offline'}" title="Encender o apagar">${s.enabled ? (s.state === 'OFFLINE' ? 'Sin conexión' : 'Activo') : 'Apagado'}</button>
                <div class="config-item-actions needs-devices">
                    <button type="button" class="icon-btn btn-editar" title="Editar"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" class="icon-btn danger btn-eliminar" title="Eliminar"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>`).join('') || '<p class="hs-empty">No hay sensores registrados.</p>';
    }

    function limpiar() {
        idEditando.value = '';
        form.reset();
        campo('sen-tipo').disabled = false;
        campo('sen-id').disabled = false;
    }

    campo('btn-agregar-sensor').addEventListener('click', () => {
        const cerrar = form.classList.contains('open') && !idEditando.value;
        limpiar();
        form.classList.toggle('open', !cerrar);
    });

    campo('btn-cancelar-sensor').addEventListener('click', () => {
        limpiar();
        form.classList.remove('open');
    });

    lista.addEventListener('click', async (e) => {
        const item = e.target.closest('.config-item');
        if (!item) return;
        const s = sensores.find((x) => x.id === Number(item.dataset.id));
        if (!s) return;

        if (e.target.closest('.btn-editar')) {
            idEditando.value = s.id;
            campo('sen-nombre').value = s.name;
            campo('sen-tipo').value = s.type;
            campo('sen-tipo').disabled = true;
            campo('sen-zona').value = s.zone || '';
            campo('sen-id').value = s.code;
            campo('sen-id').disabled = true;
            form.classList.add('open');
        } else if (e.target.closest('.btn-eliminar')) {
            if (!confirm('¿Eliminar el sensor "' + s.name + '"?')) return;
            await HS.intentar(() => HS.api('DELETE', '/devices/' + s.id), 'Sensor eliminado');
            await cargarSensores();
        } else if (e.target.closest('.btn-encender')) {
            await HS.intentar(() => HS.api('PATCH', '/devices/' + s.id + '/enabled', { enabled: !s.enabled }));
            await cargarSensores();
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const datos = {
            name: campo('sen-nombre').value.trim(),
            type: campo('sen-tipo').value,
            zone: campo('sen-zona').value.trim(),
            code: campo('sen-id').value.trim()
        };
        const id = idEditando.value;
        const ok = await HS.intentar(
            () => id ? HS.api('PUT', '/devices/' + id, datos) : HS.api('POST', '/devices', datos), 'Sensor guardado');
        if (!ok) return;
        limpiar();
        form.classList.remove('open');
        await cargarSensores();
    });

    /* ---------- Preferencias generales ---------- */
    const interruptores = {
        'pref-push': 'pushNotifications',
        'pref-correo': 'emailNotifications',
        'pref-sirena': 'sirenOnHigh',
        'pref-grabacion': 'continuousRecording'
    };

    function pintarClave(clave) {
        campo('seccion-clave').hidden = !clave;
        if (!clave) return;
        campo('clave-dispositivos').textContent = clave;
        campo('ejemplo-dispositivo').textContent =
            `curl -X POST ${location.origin}/api/v1/hardware/report \\\n` +
            `  -H "Content-Type: application/json" -H "X-Device-Key: ${clave}" \\\n` +
            `  -d '{"code":"SNS-001","event":"DOOR_OPENED","batteryLevel":90}'`;
    }

    /* Si el usuario está escribiendo el chat de Telegram, una recarga no debe pisarlo. */
    let telegramEditado = false;
    campo('pref-telegram').addEventListener('input', () => { telegramEditado = true; });

    async function cargarPreferencias() {
        const ajustes = await HS.api('GET', '/settings');
        Object.entries(interruptores).forEach(([id, propiedad]) => { campo(id).checked = ajustes[propiedad]; });
        if (!telegramEditado) campo('pref-telegram').value = ajustes.telegramChatId || '';
        if (!ajustes.mailAvailable) {
            campo('nota-correo').textContent = 'Pendiente de configurar el servicio de correo en el servidor';
        }
        if (!ajustes.telegramAvailable) {
            campo('nota-telegram').textContent = 'Pendiente de configurar el bot de Telegram en el servidor';
        }
        pintarClave(ajustes.deviceKey);
    }

    async function guardarPreferencia(cambio) {
        const ok = await HS.intentar(() => HS.api('PATCH', '/settings', cambio), 'Preferencia guardada');
        if (ok && 'telegramChatId' in cambio) telegramEditado = false;
        await cargarPreferencias();
    }

    Object.entries(interruptores).forEach(([id, propiedad]) => {
        campo(id).addEventListener('change', (e) => {
            if (id === 'pref-push' && e.target.checked && window.Notification) Notification.requestPermission();
            guardarPreferencia({ [propiedad]: e.target.checked });
        });
    });

    campo('btn-telegram').addEventListener('click', () => guardarPreferencia({ telegramChatId: campo('pref-telegram').value }));

    campo('btn-nueva-clave').addEventListener('click', async () => {
        if (!confirm('Los dispositivos conectados dejarán de reportar hasta que les pongas la clave nueva. ¿Continuar?')) return;
        await HS.intentar(async () => pintarClave((await HS.api('POST', '/settings/device-key')).deviceKey), 'Clave renovada');
    });

    campo('btn-copiar-clave').addEventListener('click', () =>
        HS.intentar(() => navigator.clipboard.writeText(campo('clave-dispositivos').textContent), 'Clave copiada'));

    HS.pagina(async () => { await Promise.all([cargarSensores(), cargarPreferencias()]); });

})();
