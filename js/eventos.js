/* Página de eventos: actividad reciente, atención de incidentes y exportación. */
(function () {

    const campo = (id) => document.getElementById(id);
    const cuerpo = campo('tabla-eventos');
    let severidad = '';
    let eventos = [];

    const ESTADOS = { DETECTED: 'Pendiente', CONFIRMED: 'Confirmado', DISMISSED: 'Descartado', RESOLVED: 'Resuelto' };

    function atencion(e, principales) {
        if (!e.incidentStatus) return '';
        // Los botones van solo en el registro que abrió el incidente.
        if (!principales.has(e.id)) return '';
        if (e.incidentStatus === 'DETECTED') {
            return `<button class="hs-btn" data-accion="confirm" data-id="${e.incidentId}">Confirmar</button>
                <button class="hs-btn" data-accion="close" data-id="${e.incidentId}">Falsa alarma</button>`;
        }
        if (e.incidentStatus === 'CONFIRMED') {
            return `<button class="hs-btn" data-accion="close" data-id="${e.incidentId}">Resolver</button>`;
        }
        return ESTADOS[e.incidentStatus];
    }

    function fila(e, principales) {
        const s = HS.SEVERIDAD[e.severity];
        const momento = new Date(e.occurredAt);
        return `<tr>
            <td><i class="fa-solid ${HS.iconoEvento(e)}"></i> ${HS.esc(e.title)}</td>
            <td>${HS.esc(e.source)}</td>
            <td>${momento.toLocaleDateString('es-PE')}</td>
            <td>${momento.toLocaleTimeString('es-PE', { hour12: false })}</td>
            <td><span class="badge-urgencia ${s.clase}">${s.nombre}</span></td>
            <td>${atencion(e, principales)}</td>
        </tr>`;
    }

    function filtrados() {
        return eventos.filter((e) => !severidad || e.severity === severidad);
    }

    function render() {
        const principales = new Set();
        const vistos = new Set();
        // La lista llega de la más nueva a la más antigua: se recorre al revés para hallar el origen.
        eventos.slice().reverse().forEach((e) => {
            if (e.category === 'INCIDENT' && e.incidentId && !vistos.has(e.incidentId)) {
                vistos.add(e.incidentId);
                principales.add(e.id);
            }
        });
        cuerpo.innerHTML = filtrados().map((e) => fila(e, principales)).join('')
            || '<tr><td colspan="6" class="hs-empty">No hay eventos registrados.</td></tr>';
    }

    async function cargar() {
        eventos = (await HS.api('GET', '/events?size=200')).items;
        const desde = Date.now() - 24 * 3600 * 1000;
        const ultimas = eventos.filter((e) => new Date(e.occurredAt).getTime() >= desde);
        const contar = (s) => ultimas.filter((e) => e.severity === s).length;
        campo('ev-alta').textContent = contar('HIGH');
        campo('ev-media').textContent = contar('MEDIUM');
        campo('ev-baja').textContent = contar('LOW');
        campo('ev-total').textContent = ultimas.length;
        render();
    }

    document.querySelectorAll('.sensors-filters button').forEach((b) => {
        b.addEventListener('click', () => {
            severidad = b.dataset.severidad;
            document.querySelectorAll('.sensors-filters button').forEach((x) => x.classList.toggle('active', x === b));
            render();
        });
    });

    cuerpo.addEventListener('click', async (e) => {
        const boton = e.target.closest('button[data-accion]');
        if (!boton) return;
        boton.disabled = true;
        await HS.intentar(() => HS.api('POST', `/incidents/${boton.dataset.id}/${boton.dataset.accion}`), 'Incidente actualizado');
        await Promise.all([cargar(), HS.refrescarEstado()]);
    });

    function celdaCsv(valor) {
        let texto = String(valor);
        // Evita que una hoja de cálculo interprete el texto como fórmula.
        if (/^[=+\-@\t\r]/.test(texto)) texto = "'" + texto;
        return '"' + texto.replace(/"/g, '""') + '"';
    }

    campo('btn-exportar').addEventListener('click', () => {
        const visibles = filtrados();
        if (!visibles.length) return HS.aviso('No hay eventos para exportar', 'error');
        const filas = [['Evento', 'Origen', 'Fecha y hora', 'Urgencia']]
            .concat(visibles.map((e) => [e.title, e.source, HS.fecha(e.occurredAt), HS.SEVERIDAD[e.severity].nombre]));
        const csv = '﻿' + filas.map((f) => f.map(celdaCsv).join(';')).join('\r\n');
        const enlace = document.createElement('a');
        enlace.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        enlace.download = 'homesecure-eventos.csv';
        enlace.click();
        URL.revokeObjectURL(enlace.href);
    });

    HS.pagina(cargar, 10000);

})();
