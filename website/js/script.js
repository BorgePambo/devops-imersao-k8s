// ============================================
// IMERSÃO DEVOPS - JavaScript Interativo
// ============================================

const navToggle = document.getElementById('navToggle');
const navMenu = document.getElementById('navMenu');

if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
        const isOpen = navMenu.classList.toggle('open');
        navToggle.classList.toggle('is-open', isOpen);
        navToggle.setAttribute('aria-expanded', String(isOpen));
    });

    navMenu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            navMenu.classList.remove('open');
            navToggle.classList.remove('is-open');
            navToggle.setAttribute('aria-expanded', 'false');
        });
    });
}

// Smooth scroll para links internos
const internalLinks = document.querySelectorAll('a[href^="#"]');

internalLinks.forEach(link => {
    link.addEventListener('click', event => {
        const targetId = link.getAttribute('href');

        if (!targetId || targetId === '#') {
            return;
        }

        const targetElement = document.querySelector(targetId);

        if (targetElement) {
            event.preventDefault();
            targetElement.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Scroll reveal
const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
        }
    });
}, { threshold: 0.17 });

document.querySelectorAll('.reveal').forEach(el => {
    observer.observe(el);
});

// ============================================
// Formulário de cadastro — integração com API
// ============================================

const leadForm = document.getElementById('leadForm');
const formStatus = document.getElementById('formStatus');
const API_URL = '/api/cadastro';

if (leadForm) {
    leadForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        const submitBtn = leadForm.querySelector('button[type="submit"]');

        // Coleta e limpa os dados
        const formData = new FormData(leadForm);
        const nome = String(formData.get('nome') || '').trim();
        const email = String(formData.get('email') || '').trim();
        const telefone = String(formData.get('telefone') || '').trim();
        const profissao = String(formData.get('profissao') || '').trim();

        // Validação básica no cliente
        const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

        if (!nome || !email || !telefone || !profissao) {
            showFormMessage('Preencha todos os campos para continuar.', true);
            return;
        }

        if (!emailIsValid) {
            showFormMessage('Informe um e-mail válido.', true);
            return;
        }

        // Desabilita botão durante o envio
        submitBtn.disabled = true;
        submitBtn.textContent = 'ENVIANDO...';
        clearFormMessage();

        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nome, email, telefone, profissao }),
            });

            if (response.ok) {
                showFormMessage('Cadastro realizado com sucesso! Nossa equipe entrará em contato em breve.', false);
                leadForm.reset();
            } else if (response.status === 409) {
                showFormMessage('Este e-mail já está cadastrado.', true);
            } else if (response.status === 422) {
                const data = await response.json();
                const mensagem = extrairMensagemErro(data);
                showFormMessage(mensagem, true);
            } else {
                showFormMessage('Ocorreu um erro ao realizar o cadastro. Tente novamente.', true);
            }
        } catch (_err) {
            showFormMessage('Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.', true);
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'QUERO ME CADASTRAR';
        }
    });
}

/**
 * Exibe mensagem de status no formulário.
 * @param {string} message
 * @param {boolean} isError
 */
function showFormMessage(message, isError) {
    if (!formStatus) return;
    formStatus.textContent = message;
    formStatus.classList.toggle('error', Boolean(isError));
}

/** Remove a mensagem de status. */
function clearFormMessage() {
    if (!formStatus) return;
    formStatus.textContent = '';
    formStatus.classList.remove('error');
}

/**
 * Extrai a primeira mensagem de erro da resposta 422 do FastAPI/Pydantic.
 * @param {object} data
 * @returns {string}
 */
function extrairMensagemErro(data) {
    try {
        const detail = data.detail;
        if (Array.isArray(detail) && detail.length > 0) {
            return detail[0].msg || 'Dados inválidos. Verifique os campos e tente novamente.';
        }
        if (typeof detail === 'string') return detail;
    } catch (_) { /* noop */ }
    return 'Dados inválidos. Verifique os campos e tente novamente.';
}
