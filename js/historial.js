/* Historial: resumen por periodo, gráfico y registro paginado. */
(function () {

    const campo = (id) => document.getElementById(id);
    const rango = campo('rango-grafico');
    const fecha = document.querySelector('.date-filter');
    const cuerpo = campo('tabla-historial');
    let severidad = '';
    let pagina = 0;
    let grafico = null;

    async function cargarResumen() {
        const r = await HS.api('GET', '/events/summary?days=' + rango.value);
        campo('hist-periodo').textContent = `Eventos totales (${rango.value} días)`;
        campo('hist-total').textContent = r.total;
        campo('hist-alta').textContent = r.high;
        campo('hist-media').textContent = r.medium;
        campo('hist-info').textContent = r.low + r.info;

        if (!window.Chart) return;
        const serie = (label, clave, color) => ({ label, data: r.days.map((d) => d[clave]), backgroundColor: color });
        if (grafico) grafico.destroy();
        grafico = new Chart(campo('grafico-eventos'), {
            type: 'bar',
            data: {
                labels: r.days.map((d) => new Date(d.date + 'T12:00:00').toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })),
                datasets: [serie('Alta', 'high', '#ff5656'), serie('Media', 'medium', '#f7b034'),
                    serie('Baja', 'low', '#d9b23f'), serie('Info', 'info', '#45d37d')]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: { stacked: true, ticks: { color: '#8ea0b5' }, grid: { color: 'rgba(255,255,255,.06)' } },
                    y: { stacked: true, beginAtZero: true, ticks: { color: '#8ea0b5', precision: 0 }, grid: { color: 'rgba(255,255,255,.06)' } }
                },
                plugins: { legend: { labels: { color: '#d5deea' } } }
            }
        });
    }

    async function cargarTabla() {
        const parametros = new URLSearchParams({ page: pagina, size: 10 });
        if (severidad) parametros.set('severity', severidad);
        if (fecha.value) parametros.set('date', fecha.value);
        const r = await HS.api('GET', '/events?' + parametros);
        cuerpo.innerHTML = r.items.map((e) => {
            const s = HS.SEVERIDAD[e.severity];
            return `<tr><td><i class="fa-solid ${HS.iconoEvento(e)}"></i> ${HS.esc(e.title)}</td><td>${HS.esc(e.source)}</td>
                <td>${HS.fecha(e.occurredAt)}</td><td><span class="badge-urgencia ${s.clase}">${s.nombre}</span></td></tr>`;
        }).join('') || '<tr><td colspan="4" class="hs-empty">No hay eventos con esos filtros.</td></tr>';
        const total = Math.max(r.totalPages, 1);
        campo('pag-texto').textContent = `Página ${r.page + 1} de ${total}`;
        campo('pag-anterior').disabled = r.page === 0;
        campo('pag-siguiente').disabled = r.page + 1 >= total;
    }

    const recargar = () => HS.intentar(cargarTabla);

    rango.addEventListener('change', () => HS.intentar(cargarResumen));
    fecha.addEventListener('change', () => { pagina = 0; recargar(); });
    campo('pag-anterior').addEventListener('click', () => { pagina--; recargar(); });
    campo('pag-siguiente').addEventListener('click', () => { pagina++; recargar(); });
    document.querySelectorAll('.sensors-filters button').forEach((b) => {
        b.addEventListener('click', () => {
            severidad = b.dataset.severidad;
            pagina = 0;
            document.querySelectorAll('.sensors-filters button').forEach((x) => x.classList.toggle('active', x === b));
            recargar();
        });
    });

    HS.pagina(async () => { await Promise.all([cargarResumen(), cargarTabla()]); });

})();
