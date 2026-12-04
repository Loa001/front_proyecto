/* Almacén compartido de cámaras: Configuración, Cámaras y Dashboard leen y escriben en el servidor. */
(function (global) {

    const VIDEO_POOL = [
        'https://www.pexels.com/download/video/7437293/',
        'https://www.pexels.com/download/video/6995054/',
        'https://www.pexels.com/download/video/5823707/',
        'https://www.pexels.com/download/video/7578543/'
    ];

    /* Los navegadores no reproducen RTSP, así que cada cámara muestra un video de muestra estable. */
    function videoDe(camara) {
        return VIDEO_POOL[(camara.id - 1) % VIDEO_POOL.length];
    }

    async function obtenerCamaras() {
        const dispositivos = await HS.api('GET', '/devices');
        return dispositivos.filter((d) => d.type === 'CAMERA');
    }

    function guardar(id, datos) {
        const cuerpo = Object.assign({ type: 'CAMERA' }, datos);
        return id ? HS.api('PUT', '/devices/' + id, cuerpo) : HS.api('POST', '/devices', cuerpo);
    }

    global.CamarasStore = {
        obtenerCamaras,
        videoDe,
        agregarCamara: (datos) => guardar(null, datos),
        actualizarCamara: guardar,
        encender: (id, enabled) => HS.api('PATCH', '/devices/' + id + '/enabled', { enabled }),
        simular: (id, type) => HS.api('POST', '/devices/' + id + '/events', { type }),
        eliminarCamara: (id) => HS.api('DELETE', '/devices/' + id)
    };

})(window);
