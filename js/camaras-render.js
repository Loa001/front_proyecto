/* Genera las tarjetas de cámaras en camaras.html a partir de las cámaras registradas en Configuración.
   Pagina automáticamente: si hay más cámaras de las que caben en una pantalla, aparecen más páginas. */
(function () {

    const grid = document.getElementById('camera-grid');
    const pagContainer = document.getElementById('camera-pagination');
    if (!grid || !window.CamarasStore) return;

    const store = window.CamarasStore;
    const CAMARAS_POR_PAGINA = 4;

    let camaras = [];
    let paginaActual = 1;
    let destacada = null;
    let firma = '';
    let grabacionContinua = false;
    const grabando = new Map();

    function estaGrabando(cam) {
        return cam.enabled && (grabando.has(cam.id) ? grabando.get(cam.id) : grabacionContinua);
    }

    function tarjeta(cam) {
        const activa = cam.enabled;
        const rec = estaGrabando(cam);
        const foco = destacada === cam.id;
        const titulo = activa ? 'Cámara encendida (clic para apagar)' : 'Cámara apagada (clic para encender)';
        return `
            <article class="camera-card ${rec ? 'is-recording' : ''} ${destacada ? (foco ? 'is-featured' : 'is-minimized') : ''}" data-id="${cam.id}">
                <div class="camera-image ${activa ? '' : 'camara-apagada'}">
                    <video autoplay muted loop playsinline>
                        <source src="${store.videoDe(cam)}" type="video/mp4">
                    </video>
                    <div class="camera-number ${activa ? 'is-on' : 'is-off'}" role="button" tabindex="0" title="${titulo}">
                        <span class="status-dot"></span>
                    </div>
                    <div class="camera-info">
                        <h3>${HS.esc(cam.name)}</h3>
                        ${cam.openIncident ? `<p>${HS.esc(cam.openIncident.label)}</p>` : ''}
                    </div>
                    <div class="camera-actions">
                        <button class="btn-expandir" title="${foco ? 'Salir de pantalla completa' : 'Pantalla completa'}"><i class="fa-solid ${foco ? 'fa-compress' : 'fa-expand'}"></i></button>
                        <button class="btn-grabar guest-hidden ${rec ? 'is-active' : ''}" title="${rec ? 'Detener grabación' : 'Grabar'}"><i class="fa-solid ${rec ? 'fa-stop' : 'fa-circle'}"></i></button>
                        <button class="btn-foto" title="Tomar foto"><i class="fa-solid fa-camera"></i></button>
                        <button class="btn-simular guest-hidden" title="Simular detección de movimiento"><i class="fa-solid fa-person-running"></i></button>
                    </div>
                </div>
            </article>`;
    }

    function renderPaginacion(totalPaginas) {
        if (!pagContainer) return;
        const item = (valor, texto, clase) =>
            `<li class="page-item ${clase}"><a class="page-link" href="#" data-page="${valor}">${texto}</a></li>`;
        let html = item('prev', 'Anterior', paginaActual === 1 ? 'disabled' : '');
        for (let p = 1; p <= totalPaginas; p++) html += item(p, p, p === paginaActual ? 'active' : '');
        html += item('next', 'Siguiente', paginaActual === totalPaginas ? 'disabled' : '');
        pagContainer.innerHTML = html;
    }

    function actualizarTextoContador() {
        const texto = document.getElementById('camera-count-text');
        if (!texto) return;
        const total = camaras.length;
        const encendidas = camaras.filter((c) => c.state !== 'DISABLED' && c.state !== 'OFFLINE').length;
        texto.textContent = total === 0
            ? 'Todavía no hay cámaras. Agrégalas desde Configuración.'
            : `${encendidas} de ${total} cámara${total === 1 ? '' : 's'} en línea.`;
    }

    function render(forzar) {
        const totalPaginas = Math.max(1, Math.ceil(camaras.length / CAMARAS_POR_PAGINA));
        paginaActual = Math.min(Math.max(paginaActual, 1), totalPaginas);
        const inicio = (paginaActual - 1) * CAMARAS_POR_PAGINA;
        const visibles = camaras.slice(inicio, inicio + CAMARAS_POR_PAGINA);
        if (!visibles.some((c) => c.id === destacada)) destacada = null;

        // Solo se redibuja si algo cambió, para no reiniciar los videos en cada actualización.
        const nueva = JSON.stringify([visibles.map((c) => [c.id, c.name, c.enabled, c.openIncident && c.openIncident.id, estaGrabando(c)]), destacada, paginaActual, totalPaginas]);
        if (forzar || nueva !== firma) {
            firma = nueva;
            grid.classList.toggle('focused', destacada !== null);
            grid.innerHTML = visibles.map(tarjeta).join('') || '<p class="hs-empty">No hay cámaras para mostrar.</p>';
            renderPaginacion(totalPaginas);
        }
        actualizarTextoContador();
    }

    async function cargar() {
        const [lista, ajustes] = await Promise.all([store.obtenerCamaras(), HS.api('GET', '/settings')]);
        camaras = lista;
        grabacionContinua = ajustes.continuousRecording;
        render();
    }

    function capturarFoto(card, cam) {
        const media = card.querySelector('.camera-image video');
        const canvas = document.createElement('canvas');
        canvas.width = media.videoWidth || media.clientWidth;
        canvas.height = media.videoHeight || media.clientHeight;
        try {
            canvas.getContext('2d').drawImage(media, 0, 0, canvas.width, canvas.height);
            const sello = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
            const enlace = document.createElement('a');
            enlace.href = canvas.toDataURL('image/png');
            enlace.download = `${cam.name}-${sello}.png`;
            enlace.click();
            const flash = document.createElement('div');
            flash.className = 'camera-flash';
            card.querySelector('.camera-image').appendChild(flash);
            flash.addEventListener('animationend', () => flash.remove());
        } catch (error) {
            HS.aviso('El video de muestra viene de otro dominio y no permite capturas. Con la transmisión real de la cámara funcionará.', 'error');
        }
    }

    async function alternar(cam) {
        if (HS.usuario.role === 'GUEST') return;
        await HS.intentar(() => store.encender(cam.id, !cam.enabled));
        await cargar();
    }

    grid.addEventListener('click', async (e) => {
        const card = e.target.closest('.camera-card');
        if (!card) return;
        const cam = camaras.find((c) => c.id === Number(card.dataset.id));
        if (!cam) return;

        if (e.target.closest('.camera-number')) {
            await alternar(cam);
        } else if (e.target.closest('.btn-expandir')) {
            destacada = destacada === cam.id ? null : cam.id;
            render(true);
        } else if (e.target.closest('.btn-grabar')) {
            if (!cam.enabled) return HS.aviso('Enciende la cámara para grabar', 'error');
            grabando.set(cam.id, !estaGrabando(cam));
            HS.aviso(estaGrabando(cam) ? 'Grabación iniciada (demostración)' : 'Grabación detenida');
            render(true);
        } else if (e.target.closest('.btn-foto')) {
            capturarFoto(card, cam);
        } else if (e.target.closest('.btn-simular')) {
            await HS.intentar(() => store.simular(cam.id, 'MOTION_DETECTED'), 'Movimiento simulado en ' + cam.name);
            await Promise.all([cargar(), HS.refrescarEstado()]);
        }
    });

    grid.addEventListener('keydown', (e) => {
        const luz = e.target.closest('.camera-number');
        if (!luz || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        const cam = camaras.find((c) => c.id === Number(luz.closest('.camera-card').dataset.id));
        if (cam) alternar(cam);
    });

    pagContainer.addEventListener('click', (e) => {
        const link = e.target.closest('.page-link');
        if (!link) return;
        e.preventDefault();
        const valor = link.dataset.page;
        paginaActual = valor === 'prev' ? paginaActual - 1 : valor === 'next' ? paginaActual + 1 : Number(valor);
        render();
    });

    const refrescar = document.querySelector('.refresh');
    if (refrescar) {
        refrescar.addEventListener('click', () => HS.intentar(async () => { await cargar(); render(true); }, 'Cámaras actualizadas'));
    }

    HS.pagina(cargar, 10000);

})();
