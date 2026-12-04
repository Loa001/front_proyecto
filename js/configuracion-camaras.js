/* Panel Configuración > Cámaras: lista, agrega, edita y elimina cámaras compartiendo estado con camaras.html */
(function () {

    const lista = document.getElementById('lista-camaras');
    const form = document.getElementById('form-camara');
    if (!lista || !form || !window.CamarasStore) return;

    const store = window.CamarasStore;
    const campo = (id) => document.getElementById(id);
    const idEditando = campo('cam-editando-id');
    const nombre = campo('cam-nombre');
    const ubicacion = campo('cam-ubicacion');
    const ip = campo('cam-ip');
    const tipo = campo('cam-tipo');
    const btnGuardar = campo('btn-guardar-camara');
    let camaras = [];

    async function cargar() {
        camaras = await store.obtenerCamaras();
        lista.innerHTML = camaras.map((cam) => `
            <div class="config-item" data-id="${cam.id}">
                <div class="config-item-icon purple"><i class="fa-solid fa-camera"></i></div>
                <div class="config-item-info">
                    <h4>${HS.esc(cam.name)}</h4>
                    <p>${[cam.code, cam.description, cam.streamUrl, cam.zone].filter(Boolean).map(HS.esc).join(' · ')}</p>
                </div>
                <button type="button" class="config-item-status btn-encender ${cam.enabled ? 'online' : 'offline'}" title="Encender o apagar">${cam.enabled ? (cam.state === 'OFFLINE' ? 'Sin conexión' : 'En línea') : 'Apagada'}</button>
                <div class="config-item-actions needs-devices">
                    <button type="button" class="icon-btn btn-editar-camara" title="Editar"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" class="icon-btn danger btn-eliminar-camara" title="Eliminar"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>`).join('') || '<p class="hs-empty">No hay cámaras registradas.</p>';
    }

    function limpiar() {
        idEditando.value = '';
        form.reset();
        btnGuardar.textContent = 'Guardar cámara';
    }

    campo('btn-agregar-camara').addEventListener('click', () => {
        const cerrar = form.classList.contains('open') && !idEditando.value;
        limpiar();
        form.classList.toggle('open', !cerrar);
    });

    campo('btn-cancelar-camara').addEventListener('click', () => {
        limpiar();
        form.classList.remove('open');
    });

    lista.addEventListener('click', async (e) => {
        const item = e.target.closest('.config-item');
        if (!item) return;
        const cam = camaras.find((c) => c.id === Number(item.dataset.id));
        if (!cam) return;

        if (e.target.closest('.btn-editar-camara')) {
            idEditando.value = cam.id;
            nombre.value = cam.name;
            ubicacion.value = cam.zone || '';
            ip.value = cam.streamUrl || '';
            tipo.value = cam.description === 'Exterior' ? 'Exterior' : 'Interior';
            btnGuardar.textContent = 'Guardar cambios';
            form.classList.add('open');
            nombre.focus();
        } else if (e.target.closest('.btn-eliminar-camara')) {
            if (!confirm('¿Eliminar la cámara "' + cam.name + '"?')) return;
            await HS.intentar(() => store.eliminarCamara(cam.id), 'Cámara eliminada');
            await cargar();
        } else if (e.target.closest('.btn-encender')) {
            await HS.intentar(() => store.encender(cam.id, !cam.enabled));
            await cargar();
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const datos = {
            name: nombre.value.trim(),
            zone: ubicacion.value.trim(),
            streamUrl: ip.value.trim(),
            description: tipo.value
        };
        const id = idEditando.value;
        const ok = await HS.intentar(
            () => id ? store.actualizarCamara(id, datos) : store.agregarCamara(datos), 'Cámara guardada');
        if (!ok) return;
        limpiar();
        form.classList.remove('open');
        await cargar();
    });

    HS.pagina(cargar);

})();
