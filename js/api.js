/* Utilidades compartidas por todas las páginas: llamadas a la API, avisos y etiquetas. */
(function (global) {

    const BASE = '/api/v1';

    function cookie(nombre) {
        const par = document.cookie.split('; ').find((c) => c.startsWith(nombre + '='));
        return par ? decodeURIComponent(par.slice(nombre.length + 1)) : '';
    }

    async function api(metodo, ruta, cuerpo) {
        if (metodo !== 'GET' && !cookie('XSRF-TOKEN')) await fetch(BASE + '/auth/config');
        const headers = { 'Accept': 'application/json' };
        if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
        if (metodo !== 'GET') headers['X-XSRF-TOKEN'] = cookie('XSRF-TOKEN');

        let res;
        try {
            res = await fetch(BASE + ruta, {
                method: metodo,
                headers,
                body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
            });
        } catch (e) {
            throw new Error('No hay conexión con el servidor');
        }

        const texto = await res.text();
        let datos = null;
        if (texto) {
            try { datos = JSON.parse(texto); } catch (e) { datos = null; }
        }

        if (!res.ok) {
            if (res.status === 401 && !ruta.startsWith('/auth/')) {
                global.location.href = 'index.html';
            }
            const error = new Error((datos && datos.message) || 'No se pudo completar la operación (' + res.status + ')');
            error.status = res.status;
            throw error;
        }
        return datos;
    }

    function esc(valor) {
        return String(valor == null ? '' : valor).replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    }

    function aviso(mensaje, tipo) {
        let zona = document.querySelector('.hs-toasts');
        if (!zona) {
            zona = document.createElement('div');
            zona.className = 'hs-toasts';
            zona.setAttribute('aria-live', 'polite');
            document.body.appendChild(zona);
        }
        const nodo = document.createElement('div');
        nodo.className = 'hs-toast ' + (tipo || 'ok');
        nodo.textContent = mensaje;
        zona.appendChild(nodo);
        setTimeout(() => nodo.remove(), 4500);
    }

    /* Ejecuta una acción y muestra el error si falla. Devuelve true cuando tuvo éxito. */
    async function intentar(accion, mensajeOk) {
        try {
            await accion();
            if (mensajeOk) aviso(mensajeOk);
            return true;
        } catch (e) {
            aviso(e.message, 'error');
            return false;
        }
    }

    function fecha(iso) {
        if (!iso) return '—';
        return new Date(iso).toLocaleString('es-PE', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
        });
    }

    function hace(iso) {
        if (!iso) return 'Sin eventos';
        const seg = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
        if (seg < 60) return 'Hace un momento';
        if (seg < 3600) return 'Hace ' + Math.floor(seg / 60) + ' min';
        if (seg < 86400) return 'Hace ' + Math.floor(seg / 3600) + ' h';
        return 'Hace ' + Math.floor(seg / 86400) + ' d';
    }

    const ROLES = { ADMINISTRATOR: 'Administrador', OWNER: 'Miembro', GUEST: 'Invitado' };

    const TIPOS = {
        CAMERA: { nombre: 'Cámara', icono: 'fa-video' },
        MOTION_SENSOR: { nombre: 'Movimiento', icono: 'fa-person-running' },
        DOOR_WINDOW_SENSOR: { nombre: 'Puerta / Ventana', icono: 'fa-door-closed' },
        SMOKE_SENSOR: { nombre: 'Humo', icono: 'fa-fire' },
        GLASS_BREAK_SENSOR: { nombre: 'Rotura de vidrio', icono: 'fa-house-crack' },
        WATER_LEAK_SENSOR: { nombre: 'Fuga de agua', icono: 'fa-droplet' }
    };

    const EVENTOS = {
        MOTION_DETECTED: 'Movimiento detectado',
        PERSON_DETECTED: 'Persona detectada',
        VEHICLE_DETECTED: 'Vehículo detectado',
        DOOR_OPENED: 'Puerta abierta',
        WINDOW_OPENED: 'Ventana abierta',
        SMOKE_DETECTED: 'Humo detectado',
        GLASS_BREAK_DETECTED: 'Vidrio roto',
        WATER_LEAK_DETECTED: 'Fuga de agua',
        DEVICE_DISCONNECTED: 'Desconexión'
    };

    const SEVERIDAD = {
        HIGH: { nombre: 'Alta', clase: 'alta', alerta: 'high', badge: 'badge-danger' },
        MEDIUM: { nombre: 'Media', clase: 'media', alerta: 'medium', badge: 'badge-warning' },
        LOW: { nombre: 'Baja', clase: 'baja', alerta: 'low', badge: 'badge-success' },
        INFO: { nombre: 'Info', clase: 'info', alerta: 'info', badge: 'badge-info' }
    };

    function iconoDispositivo(d) {
        if (d.type === 'DOOR_WINDOW_SENSOR') {
            if (/ventana/i.test(d.name)) return 'fa-table-cells-large';
            if (/garaje/i.test(d.name)) return 'fa-warehouse';
            return d.openIncident ? 'fa-door-open' : 'fa-door-closed';
        }
        return (TIPOS[d.type] || {}).icono || 'fa-microchip';
    }

    function iconoEvento(e) {
        const t = e.title.toLowerCase();
        if (e.category === 'ALARM') return t.includes('desactivado') ? 'fa-power-off' : 'fa-shield-halved';
        if (e.category === 'AUTOMATION') return 'fa-toggle-on';
        if (t.includes('movimiento') || t.includes('persona')) return 'fa-person-running';
        if (t.includes('veh')) return 'fa-car';
        if (t.includes('puerta')) return 'fa-door-open';
        if (t.includes('ventana')) return 'fa-table-cells-large';
        if (t.includes('humo')) return 'fa-fire';
        if (t.includes('agua')) return 'fa-droplet';
        if (t.includes('vidrio')) return 'fa-house-crack';
        if (t.includes('batería')) return 'fa-plug-circle-bolt';
        if (t.includes('desconect')) return 'fa-plug-circle-xmark';
        return 'fa-circle-info';
    }

    /* Texto de estado de un sensor, como lo pinta el panel. */
    function estadoDispositivo(d) {
        if (d.state === 'DISABLED') return 'Apagado';
        if (d.state === 'OFFLINE') return 'Sin conexión';
        if (d.openIncident) {
            return {
                DOOR_OPENED: 'Abierta', WINDOW_OPENED: 'Abierta', MOTION_DETECTED: 'Detectado',
                GLASS_BREAK_DETECTED: 'Roto', SMOKE_DETECTED: 'Humo', WATER_LEAK_DETECTED: 'Fuga'
            }[d.openIncident.type] || 'Alerta';
        }
        return { DOOR_WINDOW_SENSOR: 'Cerrada', MOTION_SENSOR: 'Sin movimiento' }[d.type] || 'Normal';
    }

    global.HS = {
        api, esc, aviso, intentar, fecha, hace, iconoDispositivo, iconoEvento, estadoDispositivo,
        ROLES, TIPOS, EVENTOS, SEVERIDAD
    };

})(window);
