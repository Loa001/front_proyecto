/* Usuarios: integrantes del hogar, roles y permisos de cámaras para invitados. */
(function () {

    const campo = (id) => document.getElementById(id);
    const form = campo('form-usuario');
    const lista = campo('lista-usuarios');
    const rol = campo('usr-rol');
    let usuarios = [];
    let camaras = [];
    let editando = null;

    const CLASE_ROL = { ADMINISTRATOR: 'admin', OWNER: 'member', GUEST: 'guest' };

    function pintarCamaras(marcadas) {
        campo('usr-camaras').innerHTML = camaras.map((c) => `
            <label><input type="checkbox" value="${c.id}" ${marcadas.includes(c.id) ? 'checked' : ''}> ${HS.esc(c.name)}</label>`).join('')
            || 'No hay cámaras registradas.';
        campo('usr-camaras-campo').hidden = rol.value !== 'GUEST';
    }

    function limpiar() {
        editando = null;
        form.reset();
        rol.disabled = false;
        campo('usr-clave').required = true;
        campo('usr-clave').placeholder = 'Mínimo 8 caracteres';
        pintarCamaras([]);
    }

    function fila(u) {
        const activo = u.status === 'ACTIVE';
        const iniciales = (u.firstName[0] + u.lastName[0]).toUpperCase();
        return `
            <div class="config-item" data-id="${u.id}">
                <div class="user-avatar ${activo ? '' : 'offline'}">${HS.esc(iniciales)}</div>
                <div class="config-item-info">
                    <h4>${HS.esc(u.firstName + ' ' + u.lastName)}</h4>
                    <p>${HS.esc(u.email)}${u.phone ? ' · ' + HS.esc(u.phone) : ''}</p>
                </div>
                <div class="role-badge ${CLASE_ROL[u.role]}">${HS.ROLES[u.role]}</div>
                <button type="button" class="config-item-status btn-estado ${activo ? 'online' : 'offline'}" ${u.founder ? 'disabled' : ''} title="Activar o desactivar">${activo ? 'Activo' : 'Inactivo'}</button>
                <div class="config-item-actions">
                    <button type="button" class="icon-btn btn-editar" title="Editar"><i class="fa-solid fa-pen"></i></button>
                    ${u.founder ? '' : '<button type="button" class="icon-btn danger btn-eliminar" title="Eliminar"><i class="fa-solid fa-trash"></i></button>'}
                </div>
            </div>`;
    }

    async function cargar() {
        const [u, d] = await Promise.all([HS.api('GET', '/users'), HS.api('GET', '/devices')]);
        usuarios = u;
        camaras = d.filter((x) => x.type === 'CAMERA');
        campo('usr-total').textContent = u.length;
        campo('usr-activos').textContent = u.filter((x) => x.status === 'ACTIVE').length;
        campo('usr-admins').textContent = u.filter((x) => x.role === 'ADMINISTRATOR').length;
        campo('usr-inactivos').textContent = u.filter((x) => x.status !== 'ACTIVE').length;
        lista.innerHTML = u.map(fila).join('');
        if (!form.classList.contains('open')) pintarCamaras([]);
    }

    campo('btn-agregar-usuario').addEventListener('click', () => {
        const cerrar = form.classList.contains('open') && !editando;
        limpiar();
        form.classList.toggle('open', !cerrar);
    });
    campo('btn-cancelar-usuario').addEventListener('click', () => { limpiar(); form.classList.remove('open'); });
    rol.addEventListener('change', () => { campo('usr-camaras-campo').hidden = rol.value !== 'GUEST'; });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const datos = {
            firstName: campo('usr-nombre').value.trim(),
            lastName: campo('usr-apellido').value.trim(),
            email: campo('usr-correo').value.trim(),
            phone: campo('usr-telefono').value.trim(),
            password: campo('usr-clave').value,
            role: rol.value
        };
        const marcadas = Array.from(campo('usr-camaras').querySelectorAll('input:checked')).map((i) => Number(i.value));
        const ok = await HS.intentar(async () => {
            const guardado = editando
                ? await HS.api('PUT', '/users/' + editando, datos)
                : await HS.api('POST', '/users', datos);
            // Desde aquí es una edición: si fallan los permisos, reintentar no duplica la cuenta.
            editando = guardado.id;
            campo('usr-clave').required = false;
            if (guardado.role === 'GUEST') await HS.api('PUT', `/users/${guardado.id}/cameras`, { cameraIds: marcadas });
        }, 'Usuario guardado');
        if (!ok) return;
        limpiar();
        form.classList.remove('open');
        await cargar();
    });

    lista.addEventListener('click', async (e) => {
        const item = e.target.closest('.config-item');
        if (!item) return;
        const u = usuarios.find((x) => x.id === Number(item.dataset.id));

        if (e.target.closest('.btn-editar')) {
            limpiar();
            editando = u.id;
            campo('usr-nombre').value = u.firstName;
            campo('usr-apellido').value = u.lastName;
            campo('usr-correo').value = u.email;
            campo('usr-telefono').value = u.phone || '';
            rol.value = u.role;
            rol.disabled = u.founder;
            campo('usr-clave').required = false;
            campo('usr-clave').placeholder = 'Dejar vacío para no cambiarla';
            pintarCamaras(u.authorizedCameraIds);
            form.classList.add('open');
        } else if (e.target.closest('.btn-estado')) {
            await HS.intentar(() => HS.api('PATCH', `/users/${u.id}/active`, { active: u.status !== 'ACTIVE' }));
            await cargar();
        } else if (e.target.closest('.btn-eliminar')) {
            if (!confirm('¿Eliminar a ' + u.firstName + ' ' + u.lastName + '?')) return;
            await HS.intentar(() => HS.api('DELETE', '/users/' + u.id), 'Usuario eliminado');
            await cargar();
        }
    });

    HS.pagina(cargar);

})();
