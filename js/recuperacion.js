/* Recuperación de cuenta: datos, código de verificación y contraseña nueva. */
(function () {

    const campo = (id) => document.getElementById(id);
    const error = campo('login-error');
    const pasos = ['step1', 'step2', 'step3', 'step-ok'];
    const casillas = Array.from(document.querySelectorAll('.code-inputs input'));
    let correo = '';
    let telefono = '';
    let codigo = '';

    function ir(id) {
        error.textContent = '';
        pasos.forEach((p) => campo(p).classList.toggle('active', p === id));
    }

    async function enviar(form, accion) {
        const boton = form.querySelector('button[type="submit"]');
        boton.disabled = true;
        error.textContent = '';
        try {
            await accion();
        } catch (e) {
            error.textContent = e.message;
        } finally {
            boton.disabled = false;
        }
    }

    const pedirCodigo = () => HS.api('POST', '/auth/forgot', { email: correo, phone: telefono });

    campo('step1').addEventListener('submit', (e) => {
        e.preventDefault();
        const form = e.target;
        if (!form.reportValidity()) return;
        correo = form.elements.email.value.trim();
        telefono = form.elements.phone.value.trim();
        enviar(form, async () => {
            await pedirCodigo();
            campo('correo-destino').textContent = correo;
            ir('step2');
            casillas[0].focus();
        });
    });

    casillas.forEach((casilla, i) => {
        casilla.addEventListener('input', () => {
            casilla.value = casilla.value.replace(/\D/g, '').slice(0, 1);
            if (casilla.value && casillas[i + 1]) casillas[i + 1].focus();
        });
        casilla.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && !casilla.value && casillas[i - 1]) casillas[i - 1].focus();
        });
        casilla.addEventListener('paste', (e) => {
            e.preventDefault();
            const digitos = e.clipboardData.getData('text').replace(/\D/g, '');
            casillas.forEach((c, j) => { c.value = digitos[j] || ''; });
        });
    });

    campo('step2').addEventListener('submit', (e) => {
        e.preventDefault();
        codigo = casillas.map((c) => c.value).join('');
        if (codigo.length !== 6) { error.textContent = 'Escribe los 6 dígitos'; return; }
        enviar(e.target, async () => {
            await HS.api('POST', '/auth/verify', { email: correo, code: codigo });
            ir('step3');
        });
    });

    campo('reenviar').addEventListener('click', async (e) => {
        e.preventDefault();
        await HS.intentar(pedirCodigo, 'Si los datos son correctos, te enviamos otro código');
    });

    campo('step3').addEventListener('submit', (e) => {
        e.preventDefault();
        const form = e.target;
        if (!form.reportValidity()) return;
        const f = form.elements;
        if (f.password.value !== f.repetir.value) { error.textContent = 'Las contraseñas no coinciden'; return; }
        enviar(form, async () => {
            await HS.api('POST', '/auth/reset', { email: correo, code: codigo, password: f.password.value });
            ir('step-ok');
        });
    });

})();
