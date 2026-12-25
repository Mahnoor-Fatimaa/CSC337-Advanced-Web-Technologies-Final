const $ = s => document.querySelector(s);
let token = localStorage.getItem('cui_token');
let user = JSON.parse(localStorage.getItem('cui_user') || 'null');
let socket = null, editingId = null, authMode = 'login';

function toast(message) {
  $('#toast').textContent = message;
  $('#toast').style.display = 'block';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $('#toast').style.display = 'none', 4000);
}
async function api(url, options={}) {
  const headers = { 'Content-Type':'application/json', ...(options.headers||{}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { ...options, headers });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || data.error || 'Request failed');
    error.status = response.status; error.data = data; throw error;
  }
  return data;
}
function setSession(data) {
  token = data.token; user = data.user;
  localStorage.setItem('cui_token', token);
  localStorage.setItem('cui_user', JSON.stringify(user));
  showApp();
}
function logout() {
  token = null; user = null;
  localStorage.removeItem('cui_token'); localStorage.removeItem('cui_user');
  if (socket) socket.disconnect();
  $('#app').classList.add('hidden'); $('#session').classList.add('hidden');
  $('#loginPanel').classList.remove('hidden');
}
async function showApp() {
  $('#loginPanel').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#session').classList.remove('hidden'); $('#who').textContent = `${user.name} (${user.role})`;
  $('#welcome').textContent = `Welcome, ${user.name}`;
  $('#roleInfo').textContent = user.role === 'student' ? 'You can browse slots and manage your own appointments.' : 'You can manage clinic slots and appointments.';
  $('#addSlot').classList.toggle('hidden', user.role === 'student');
  $('#apptHeading').textContent = user.role === 'student' ? 'My appointments' : 'All appointments';
  connectSocket();
  await refresh();
}
function connectSocket() {
  if (socket) socket.disconnect();
  socket = io({ auth:{ token } });
  socket.on('availability:changed', async () => { await loadSlots(); });
  socket.on('slot:taken', data => toast(`Slot #${data.slotId} is now fully booked.`));
  socket.on('appointment:updated', async data => { toast(`Appointment #${data.appointmentId}: ${data.status}`); await loadAppointments(); });
  socket.on('connect_error', err => toast(`Live connection: ${err.message}`));
}
async function refresh(){ await loadSlots(); await loadAppointments(); }
async function loadSlots() {
  try {
    const slots = await api('/api/clinic-slots');
    $('#slots').innerHTML = slots.map(s => `
      <article class="slot"><h3>Clinic slot #${s.id}</h3>
        <div class="muted">${s.clinic_name} • ${s.slot_date} • ${s.start_time}–${s.end_time}</div>
        <div class="pill ${s.available===0?'full':''}">${s.available} / ${s.capacity} available</div>
        <div class="actions">${user.role==='student'
          ? `<button class="primary" onclick="bookSlot(${s.id})">Book appointment</button>`
          : `<button class="secondary" onclick="editSlot(${s.id})">Edit</button><button class="danger" onclick="deleteSlot(${s.id})">Delete</button>`}
        </div>
      </article>`).join('') || '<p class="muted">No active clinic slots.</p>';
  } catch(e){ toast(e.message); }
}
async function loadAppointments() {
  try {
    const rows = user.role==='student' ? await api('/api/appointments/mine') : await api('/api/appointments');
    $('#appointments').innerHTML = rows.map(a => `
      <div class="appointment"><div><b>Appointment #${a.id}</b>
        <div class="muted">${a.clinic_name} • ${a.slot_date} • ${a.start_time}–${a.end_time}${user.role==='student'?'':` • ${a.student_name}`}</div>
      </div><div><span class="status">${a.status}</span>
        ${user.role==='student' && ['pending','confirmed'].includes(a.status) ? `<button class="danger" onclick="cancelAppointment(${a.id})">Cancel</button>` : ''}
        ${user.role!=='student' && a.status==='pending' ? `<button class="primary" onclick="changeStatus(${a.id},'confirmed')">Approve</button>` : ''}
        ${user.role!=='student' && a.status==='confirmed' ? `<button class="secondary" onclick="changeStatus(${a.id},'completed')">Complete</button>` : ''}
      </div></div>`).join('') || '<p class="muted">No appointments found.</p>';
  } catch(e){ toast(e.message); }
}
async function bookSlot(slotId) {
  try { await api('/api/appointments',{method:'POST',body:JSON.stringify({slotId})}); toast('Appointment created: pending approval.'); await refresh(); }
  catch(e) { if(e.status===409) toast('409 Conflict: Slot already taken.'); else toast(e.message); }
}
async function cancelAppointment(id) {
  try { await api(`/api/appointments/${id}/cancel`,{method:'PATCH',body:'{}'}); toast('Appointment cancelled.'); await refresh(); }
  catch(e){ toast(e.message); }
}
async function changeStatus(id,status) {
  try { await api(`/api/appointments/${id}/status`,{method:'PATCH',body:JSON.stringify({status})}); toast(`Appointment ${status}.`); await refresh(); }
  catch(e){ toast(e.message); }
}
function openSlotDialog(slot=null) {
  editingId = slot ? slot.id : null;
  $('#dialogTitle').textContent = slot ? 'Edit clinic slot' : 'Add clinic slot';
  $('#clinicName').value = slot?.clinic_name || 'CUI Clinic';
  $('#date').value = slot?.slot_date || '';
  $('#startTime').value = slot?.start_time || '';
  $('#endTime').value = slot?.end_time || '';
  $('#capacity').value = slot?.capacity || 1;
  $('#slotDialog').showModal();
}
async function editSlot(id) {
  try { const slot = await api(`/api/clinic-slots/${id}`); openSlotDialog(slot); }
  catch(e){ toast(e.message); }
}
async function deleteSlot(id) {
  if (!confirm(`Remove clinic slot #${id}?`)) return;
  try { await api(`/api/clinic-slots/${id}`,{method:'DELETE'}); toast('Clinic slot removed.'); await loadSlots(); }
  catch(e){ toast(e.message); }
}
function setAuthMode(mode) {
  authMode = mode;
  const registering = mode === 'register';
  $('#authTitle').textContent = registering ? 'Create student account' : 'Sign in';
  $('#authDescription').textContent = registering ? 'Create an account to book clinic appointments.' : 'Sign in to manage your clinic appointments, or create a student account.';
  $('#nameField').classList.toggle('hidden', !registering);
  $('#name').required = registering;
  $('#password').autocomplete = registering ? 'new-password' : 'current-password';
  $('#authSubmit').textContent = registering ? 'Create account' : 'Login';
  $('#authSwitchText').textContent = registering ? 'Already have an account?' : 'New student?';
  $('#authToggle').textContent = registering ? 'Sign in' : 'Create an account';
  $('#email').value = '';
  $('#password').value = '';
  $('#name').value = '';
}
$('#authToggle').addEventListener('click', () => setAuthMode(authMode === 'login' ? 'register' : 'login'));
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const payload = { email:$('#email').value.trim(), password:$('#password').value };
  if (authMode === 'register') payload.name = $('#name').value.trim();
  try {
    const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const data = await api(endpoint,{method:'POST',body:JSON.stringify(payload)});
    setSession(data);
    toast(authMode === 'register' ? 'Your student account has been created.' : 'Signed in successfully.');
  } catch(err){ toast(err.message); }
});
$('#logout').onclick = logout;
$('#addSlot').onclick = () => openSlotDialog();
$('#closeDialog').onclick = () => $('#slotDialog').close();
$('#slotForm').addEventListener('submit', async e => {
  e.preventDefault();
  const payload = { clinicName:$('#clinicName').value, date:$('#date').value, startTime:$('#startTime').value, endTime:$('#endTime').value, capacity:Number($('#capacity').value) };
  try {
    await api(editingId ? `/api/clinic-slots/${editingId}` : '/api/clinic-slots',
      {method:editingId?'PATCH':'POST',body:JSON.stringify(payload)});
    $('#slotDialog').close(); toast('Clinic slot saved.'); await loadSlots();
  } catch(err){ toast(err.message); }
});
if (token && user) {
  api('/api/auth/me').then(() => showApp()).catch(logout);
}
