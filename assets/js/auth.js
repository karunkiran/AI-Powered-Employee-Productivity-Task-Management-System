import { initStorage, readJSON, writeJSON, getKey } from './storage.js';
import { notify } from './ui.js';

initStorage();

const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');

const validate = (form) => {
  let valid = true;
  form.querySelectorAll('input').forEach((input) => {
    const error = input.parentElement.querySelector('.error');
    if (!input.checkValidity()) {
      valid = false;
      error.textContent = input.validationMessage;
    } else {
      error.textContent = '';
    }
  });
  return valid;
};

loginForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!validate(loginForm)) return;

  const formData = new FormData(loginForm);
  const email = String(formData.get('email')).trim().toLowerCase();
  const password = String(formData.get('password'));
  const users = readJSON(getKey('users'), []);
  const user = users.find((entry) => entry.email.toLowerCase() === email && entry.password === password);

  if (!user) {
    notify('Login failed', 'Invalid credentials. Use the demo account or register a new user.');
    return;
  }

  writeJSON(getKey('session'), { user, createdAt: Date.now() });
  notify('Welcome back', `Logged in as ${user.name}.`);
  window.location.replace('dashboard.html');
});

registerForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!validate(registerForm)) return;

  const formData = new FormData(registerForm);
  const users = readJSON(getKey('users'), []);
  const email = String(formData.get('email')).trim().toLowerCase();
  if (users.some((entry) => entry.email.toLowerCase() === email)) {
    notify('Account exists', 'This email is already registered.');
    return;
  }

  const user = {
    id: crypto.randomUUID(),
    name: String(formData.get('name')).trim(),
    email,
    password: String(formData.get('password')),
    department: String(formData.get('department')).trim(),
    title: 'Team Member',
    role: 'User',
  };

  users.push(user);
  writeJSON(getKey('users'), users);
  writeJSON(getKey('session'), { user, createdAt: Date.now() });
  notify('Account created', `Welcome, ${user.name}.`);
  window.location.replace('dashboard.html');
});

