document.addEventListener('DOMContentLoaded', () => {
  if (typeof initTheme === 'function') {
    initTheme();
  }
  if (typeof ensureThemeToggle === 'function') {
    ensureThemeToggle();
  }

  // If user is already logged in, redirect to feed
  if (api.getToken()) {
    window.location.href = 'feed.html';
  }

  // Panel toggles
  const loginPanel = document.getElementById('loginPanel');
  const registerPanel = document.getElementById('registerPanel');
  const forgotPanel = document.getElementById('forgotPanel');
  
  document.getElementById('showRegister').addEventListener('click', (e) => {
    e.preventDefault();
    loginPanel.classList.add('hidden');
    registerPanel.classList.remove('hidden');
  });

  document.getElementById('showLogin').addEventListener('click', (e) => {
    e.preventDefault();
    registerPanel.classList.add('hidden');
    loginPanel.classList.remove('hidden');
  });

  document.getElementById('showForgot').addEventListener('click', (e) => {
    e.preventDefault();
    loginPanel.classList.add('hidden');
    forgotPanel.classList.remove('hidden');
  });

  document.getElementById('backToLogin').addEventListener('click', (e) => {
    e.preventDefault();
    forgotPanel.classList.add('hidden');
    loginPanel.classList.remove('hidden');
  });

  // Handle Login
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const identifier = document.getElementById('loginIdentifier').value.trim();
    const password = document.getElementById('loginPassword').value;

    try {
      const data = await api.request('/auth/login', 'POST', { identifier, password });
      api.setToken(data.token);
      api.setUser(data.user);
      window.location.href = 'feed.html';
    } catch (error) {
      alert(error.message);
    }
  });

  // Handle Register
  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('regUsername').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;

    try {
      await api.request('/auth/register', 'POST', { username, email, password });
      alert('Registration successful! Please login.');
      document.getElementById('showLogin').click();
    } catch (error) {
      alert(error.message);
    }
  });


  // Handle Forgot Password
  document.getElementById('forgotForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgotEmail').value;
    const newPassword = document.getElementById('newPassword').value;

    try {
      await api.request('/auth/forgot-password', 'POST', { email, newPassword });
      alert('Password reset successfully! Please login.');
      document.getElementById('backToLogin').click();
    } catch (error) {
      alert(error.message);
    }
  });
});

function togglePassword(inputId, icon) {
  const input = document.getElementById(inputId);
  if (input.type === 'password') {
    input.type = 'text';
    icon.textContent = 'Hide';
  } else {
    input.type = 'password';
    icon.textContent = 'Show';
  }
}
