/* Inicio de sesión, registro y acceso con Google. */
(function () {

    const campo = (id) => document.getElementById(id);
    const formLogin = campo('form-login');
    const formRegistro = campo('form-registro');
    const error = campo('login-error');

    const entrar = () => { location.href = 'index2.html'; };

    async function enviar(form, accion) {
        const boton = form.querySelector('button[type="submit"]');
        boton.disabled = true;
        error.textContent = '';
        try {
            await accion();
            entrar();
        } catch (e) {
            error.textContent = e.message;
            boton.disabled = false;
        }
    }

    formLogin.addEventListener('submit', (e) => {
        e.preventDefault();
        enviar(formLogin, () => HS.api('POST', '/auth/login', {
            email: formLogin.elements.email.value,
            password: formLogin.elements.password.value,
            remember: campo('recordarme').checked
        }));
    });

    formRegistro.addEventListener('submit', (e) => {
        e.preventDefault();
        const f = formRegistro.elements;
        enviar(formRegistro, () => HS.api('POST', '/auth/register', {
            firstName: f.firstName.value,
            lastName: f.lastName.value,
            email: f.email.value,
            phone: f.phone.value,
            password: f.password.value,
            sampleDevices: campo('ejemplos').checked
        }));
    });

    campo('btn-modo-registro').addEventListener('click', () => {
        const registrando = formRegistro.hidden;
        formRegistro.hidden = !registrando;
        formLogin.hidden = registrando;
        error.textContent = '';
        campo('login-titulo').textContent = registrando ? 'Crea tu cuenta' : 'Bienvenido';
        campo('login-subtitulo').textContent = registrando ? 'Registra tu hogar en un minuto' : 'Inicia sesión para continuar';
        campo('pregunta-registro').textContent = registrando ? '¿Ya tienes una cuenta?' : '¿No tienes una cuenta?';
        campo('btn-modo-registro').textContent = registrando ? 'Iniciar sesión' : 'Registrarme';
    });

    /* El botón oficial de Google solo se carga si el servidor tiene GOOGLE_CLIENT_ID. */
    async function prepararGoogle() {
        const { googleClientId } = await HS.api('GET', '/auth/config');
        if (!googleClientId) return;
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.onload = () => {
            google.accounts.id.initialize({
                client_id: googleClientId,
                callback: async (respuesta) => {
                    try {
                        await HS.api('POST', '/auth/google', { credential: respuesta.credential });
                        entrar();
                    } catch (e) {
                        error.textContent = e.message;
                    }
                }
            });
            campo('google-boton').hidden = true;
            google.accounts.id.renderButton(campo('google-slot'), { theme: 'filled_blue', size: 'large', text: 'continue_with', width: 320 });
        };
        document.head.appendChild(script);
    }

    campo('google-boton').addEventListener('click', () => {
        error.textContent = 'El acceso con Google todavía no está configurado en el servidor.';
    });

    // Si ya hay sesión, se entra directamente.
    HS.api('GET', '/auth/me').then(entrar).catch(() => prepararGoogle().catch(() => {}));

})();
