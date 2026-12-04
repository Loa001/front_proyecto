/* Comportamiento común del panel: menú lateral, sesión, estado del sistema y ayuda. */
const boton = document.getElementById('menuToggle');
const sidebar = document.querySelector('.sidebar');
const overlay = document.getElementById('sidebarOverlay');

function abrirSidebar() {
    sidebar.classList.add('activo');
    overlay.classList.add('activo');
}

function cerrarSidebar() {
    sidebar.classList.remove('activo');
    overlay.classList.remove('activo');
}

boton.addEventListener('click', () => {
    sidebar.classList.contains('activo') ? cerrarSidebar() : abrirSidebar();
});

// Cerrar al hacer clic fuera del sidebar (en el overlay)
overlay.addEventListener('click', cerrarSidebar);

// Cerrar al elegir una sección del menú
document.querySelectorAll('.sidebar nav a').forEach((link) => {
    link.addEventListener('click', cerrarSidebar);
});

// Cerrar con la tecla Escape
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cerrarSidebar();
});

(function () {

    const selectModo = document.querySelector('.Opciones');
    const contador = document.querySelector('.notification span');
    const insignia = document.querySelector('.status-header .badge');
    let ultimaAlerta = null;

    function pintarEstado(estado) {
        if (insignia) {
            const texto = { DISARMED: 'Desactivado', ARMED: 'Activado', TRIGGERED: '¡Alarma!' }[estado.alarm];
            const clase = { DISARMED: 'badge-secondary', ARMED: 'badge-success', TRIGGERED: 'badge-danger' }[estado.alarm];
            insignia.textContent = texto;
            insignia.className = 'badge ' + clase;
        }
        if (selectModo && document.activeElement !== selectModo) selectModo.value = estado.mode;
        if (contador) {
            contador.textContent = estado.openAlerts;
            contador.hidden = estado.openAlerts === 0;
        }
    }

    /* Aviso dentro de la app (y del navegador, si hay permiso) cuando aparece una alerta nueva. */
    function avisarAlerta(estado) {
        const id = estado.latestAlertId;
        if (ultimaAlerta !== null && id && id > ultimaAlerta && estado.pushEnabled) {
            HS.aviso(estado.latestAlert, 'warn');
            if (window.Notification && Notification.permission === 'granted') {
                new Notification('HomeSecure', { body: estado.latestAlert });
            }
        }
        ultimaAlerta = Math.max(ultimaAlerta || 0, id || 0);
    }

    async function refrescarEstado() {
        const estado = await HS.api('GET', '/status');
        pintarEstado(estado);
        avisarAlerta(estado);
        return estado;
    }

    async function cambiarModo(modo) {
        const ok = await HS.intentar(() => HS.api('PATCH', '/settings', { mode: modo }), 'Modo actualizado');
        await refrescarEstado();
        document.dispatchEvent(new CustomEvent('hs:cambio'));
        return ok;
    }

    function pintarUsuario(usuario) {
        const nombre = document.querySelector('.usuario-info h4');
        const rol = document.querySelector('.usuario-info p');
        if (nombre) nombre.textContent = usuario.firstName + ' ' + usuario.lastName;
        if (rol) rol.textContent = HS.ROLES[usuario.role];
        document.body.classList.toggle('is-guest', usuario.role === 'GUEST');
        document.body.classList.toggle('no-manage-devices', usuario.role !== 'ADMINISTRATOR');

        const ocultas = [];
        if (usuario.role === 'GUEST') ocultas.push('sensores', 'eventos', 'historial', 'automatizacion', 'configuracion', 'usuarios');
        if (usuario.role === 'OWNER') ocultas.push('usuarios');
        ocultas.forEach((pagina) => {
            const enlace = document.querySelector('.sidebar nav a[href="' + pagina + '.html"]');
            if (enlace) enlace.hidden = true;
        });
        if (ocultas.some((pagina) => location.pathname.endsWith('/' + pagina + '.html'))) {
            location.replace('index2.html');
        }
        if (selectModo) selectModo.disabled = usuario.role === 'GUEST';
    }

    const salir = document.querySelector('.sidebar nav a[href="index.html"]');
    if (salir) {
        salir.addEventListener('click', async (e) => {
            e.preventDefault();
            await HS.intentar(() => HS.api('POST', '/auth/logout'));
            location.href = 'index.html';
        });
    }

    if (selectModo) selectModo.addEventListener('change', () => cambiarModo(selectModo.value));

    const campana = document.querySelector('.notification');
    if (campana) {
        campana.addEventListener('click', () => {
            if (window.Notification && Notification.permission === 'default') Notification.requestPermission();
            if (!document.body.classList.contains('is-guest')) location.href = 'eventos.html';
        });
    }

    const modal = document.getElementById('modal-contacto');
    if (modal) {
        const enviar = modal.querySelector('.modal-footer .btn-primary');
        enviar.removeAttribute('data-dismiss');
        enviar.addEventListener('click', async () => {
            const telefono = document.getElementById('recipient-name');
            const mensaje = document.getElementById('message-text');
            const ok = await HS.intentar(
                () => HS.api('POST', '/support', { phone: telefono.value, message: mensaje.value }),
                'Mensaje enviado. Te contactaremos pronto');
            if (ok) {
                telefono.value = '';
                mensaje.value = '';
                modal.querySelector('.close').click();
            }
        });
    }

    /* Las páginas esperan HS.listo antes de pedir sus datos. */
    HS.listo = (async () => {
        const usuario = await HS.api('GET', '/auth/me').catch((e) => {
            location.href = 'index.html';
            throw e;
        });
        HS.usuario = usuario;
        pintarUsuario(usuario);
        await refrescarEstado();
        setInterval(() => refrescarEstado().catch(() => {}), 10000);
        return usuario;
    })();

    /* Sin sesión ya se redirige al inicio; evita un error suelto en la consola. */
    HS.listo.catch(() => {});

    HS.refrescarEstado = refrescarEstado;
    HS.cambiarModo = cambiarModo;

    /* Ejecuta la carga de una página, la repite periódicamente y muestra los errores. */
    HS.pagina = (cargar, cadaMs) => {
        const ejecutar = () => cargar().catch((e) => HS.aviso(e.message, 'error'));
        HS.listo.then(() => {
            ejecutar();
            if (cadaMs) setInterval(() => { if (!document.hidden) ejecutar(); }, cadaMs);
            document.addEventListener('hs:cambio', ejecutar);
        }).catch(() => {});
    };

})();
